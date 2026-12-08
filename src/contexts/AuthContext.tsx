import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { subscribeToChanges } from '@/hooks/use-realtime';
import { setMonitoringUser } from '@/lib/monitoring';
import type { Session, User as SupabaseUser } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { User, LoginCredentials, RegisterData, ProfileUpdate, UserPreferences, DEFAULT_PREFERENCES } from '@/types';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type OAuthProvider = 'github' | 'google';

// "Remember me" off: the session should not outlive the browser session.
// localStorage keeps the Supabase session, so we mark it as session-only and
// sign out on the next visit if this browser session's marker is gone.
const SESSION_ONLY_KEY = 'skillsphere_session_only';
const SESSION_MARKER_KEY = 'skillsphere_session_active';

const splitList = (value: string | null | undefined) =>
  value ? value.split(',').map(item => item.trim()).filter(Boolean) : undefined;

// Build the app's User from the profiles row, falling back to the auth user's
// metadata (e.g. name and avatar from GitHub/Google) for anything missing.
const buildUser = (authUser: SupabaseUser, profile: ProfileRow | null): User => {
  const meta = (authUser.user_metadata ?? {}) as Record<string, string | undefined>;
  const metaFullName = meta.full_name || meta.name || '';
  const [metaFirst = '', ...metaRest] = metaFullName.split(' ');

  const firstName = profile?.first_name || meta.first_name || metaFirst || '';
  const lastName = profile?.last_name || meta.last_name || metaRest.join(' ') || '';
  const name = [firstName, lastName].filter(Boolean).join(' ') || profile?.username || authUser.email?.split('@')[0] || 'User';

  return {
    id: authUser.id,
    name,
    email: authUser.email ?? '',
    role: profile?.job_title || meta.job_title || 'User',
    firstName: firstName || undefined,
    lastName: lastName || undefined,
    username: profile?.username || meta.username || undefined,
    company: profile?.company || meta.company || undefined,
    experience: profile?.experience || meta.experience || undefined,
    interests: splitList(profile?.interests ?? meta.interests),
    avatar: profile?.avatar || meta.avatar_url || meta.picture || undefined,
    bio: profile?.bio || undefined,
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...((profile?.preferences && typeof profile.preferences === 'object' && !Array.isArray(profile.preferences))
        ? (profile.preferences as Partial<UserPreferences>)
        : {}),
    },
    createdAt: profile?.created_at || authUser.created_at,
    updatedAt: profile?.updated_at || authUser.updated_at || authUser.created_at,
  };
};

// Turn Supabase's error messages into something a user can act on.
export const friendlyAuthError = (message: string): string => {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Incorrect email or password.';
  if (m.includes('email not confirmed')) return 'Please confirm your email address first. Check your inbox for the confirmation link.';
  if (m.includes('user already registered')) return 'An account with this email already exists. Try signing in instead.';
  if (m.includes('database error saving new user') || m.includes('profiles_username_key')) {
    return 'That username is already taken. Please choose another one.';
  }
  if (m.includes('password should be at least')) return message;
  if (m.includes('aal2')) return 'Enter the 6-digit code from your authenticator app to continue.';
  if (m.includes('should be different from the old password')) return 'Choose a password different from your current one.';
  if (m.includes('rate limit') || m.includes('too many requests')) return 'Too many attempts. Please wait a minute and try again.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'Could not reach the server. Check your connection and try again.';
  return message;
};

interface RegisterResult {
  // False when Supabase requires the user to confirm their email before signing in.
  signedIn: boolean;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAuthenticated: boolean;
  // True when the user has 2-step verification on and still needs to enter a code.
  mfaRequired: boolean;
  verifyMfa: (code: string) => Promise<void>;
  // True only while the initial session and profile are being restored.
  isInitializing: boolean;
  // True while a sign-in, sign-up or password request is running.
  isLoading: boolean;
  error: string | null;
  login: (credentials: LoginCredentials) => Promise<void>;
  loginWithProvider: (provider: OAuthProvider) => Promise<void>;
  register: (userData: RegisterData) => Promise<RegisterResult>;
  logout: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  updateProfile: (changes: ProfileUpdate) => Promise<void>;
  clearError: () => void;
  setError: (error: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setErrorState] = useState<string | null>(null);
  const [mfaRequired, setMfaRequired] = useState(false);

  // Error reports carry the user's id (never their email) so issues can be traced.
  const userId = session?.user?.id ?? null;
  useEffect(() => setMonitoringUser(userId), [userId]);
  const loadId = useRef(0);

  const loadUser = useCallback(async (authUser: SupabaseUser) => {
    const id = ++loadId.current;
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();
    if (profileError) console.error('Error loading profile:', profileError);
    // If the account has a verified authenticator, a password-only session isn't enough.
    let aal: { currentLevel: string | null; nextLevel: string | null } | null = null;
    try {
      const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      aal = data;
    } catch (aalError) {
      console.error('Could not check 2-step verification status:', aalError);
    }
    // Ignore results from an older request if the session changed meanwhile.
    if (id !== loadId.current) return;
    setMfaRequired(!!aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2');
    setUser(buildUser(authUser, profile));
  }, []);

  useEffect(() => {
    // End a "don't remember me" session if the browser was closed since sign-in.
    if (localStorage.getItem(SESSION_ONLY_KEY) && !sessionStorage.getItem(SESSION_MARKER_KEY)) {
      localStorage.removeItem(SESSION_ONLY_KEY);
      supabase.auth.signOut({ scope: 'local' });
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);
      // A refreshed token doesn't change the profile, so don't refetch it.
      if (event === 'TOKEN_REFRESHED') return;
      if (currentSession?.user) {
        // Supabase advises against awaiting its own calls inside this callback,
        // so load the profile on the next tick.
        const authUser = currentSession.user;
        setTimeout(() => {
          loadUser(authUser).finally(() => setIsInitializing(false));
        }, 0);
      } else {
        loadId.current++;
        setUser(null);
        setMfaRequired(false);
        setIsInitializing(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [loadUser]);

  const clearError = useCallback(() => setErrorState(null), []);
  const setError = useCallback((message: string) => setErrorState(message), []);

  const fail = useCallback((err: unknown, fallback: string): never => {
    const message = err instanceof Error ? friendlyAuthError(err.message) : fallback;
    setErrorState(message);
    throw err instanceof Error ? new Error(message) : new Error(fallback);
  }, []);

  const login = useCallback(async ({ email, password, rememberMe = true }: LoginCredentials) => {
    setIsSubmitting(true);
    setErrorState(null);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      if (rememberMe) {
        localStorage.removeItem(SESSION_ONLY_KEY);
      } else {
        localStorage.setItem(SESSION_ONLY_KEY, '1');
        sessionStorage.setItem(SESSION_MARKER_KEY, '1');
      }
    } catch (err) {
      fail(err, 'Login failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [fail]);

  const loginWithProvider = useCallback(async (provider: OAuthProvider) => {
    setErrorState(null);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/dashboard` },
      });
      if (oauthError) throw oauthError;
      // The browser now redirects to the provider.
    } catch (err) {
      fail(err, `Could not sign in with ${provider === 'github' ? 'GitHub' : 'Google'}.`);
    }
  }, [fail]);

  const register = useCallback(async (userData: RegisterData): Promise<RegisterResult> => {
    setIsSubmitting(true);
    setErrorState(null);
    try {
      if (userData.confirmPassword !== undefined && userData.password !== userData.confirmPassword) {
        throw new Error('Passwords do not match');
      }
      const [firstName = '', ...rest] = userData.name.trim().split(/\s+/);
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: userData.email,
        password: userData.password,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
          data: {
            first_name: firstName,
            last_name: rest.join(' '),
            username: userData.username?.trim() || null,
            phone: userData.phone?.trim() || null,
            job_title: userData.role || null,
            company: userData.company || null,
            experience: userData.experience || null,
            interests: userData.interests?.length ? userData.interests.join(',') : null,
          },
        },
      });
      if (signUpError) throw signUpError;
      return { signedIn: !!data.session };
    } catch (err) {
      return fail(err, 'Registration failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [fail]);

  const verifyMfa = useCallback(async (code: string) => {
    setIsSubmitting(true);
    setErrorState(null);
    try {
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) throw factorsError;
      const factor = factors.totp.find(f => f.status === 'verified');
      if (!factor) throw new Error('No authenticator app is set up for this account.');
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() });
      if (verifyError) throw new Error('That code is not valid. Check your authenticator app and try again.');
      setMfaRequired(false);
    } catch (err) {
      fail(err, 'Could not verify the code. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [fail]);

  const logout = useCallback(async () => {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      // Still clear the local session so the user is signed out on this device.
      console.error('Error signing out:', signOutError);
      await supabase.auth.signOut({ scope: 'local' });
    }
    localStorage.removeItem(SESSION_ONLY_KEY);
    sessionStorage.removeItem(SESSION_MARKER_KEY);
    setUser(null);
    setSession(null);
    setMfaRequired(false);
    setErrorState(null);
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    setIsSubmitting(true);
    setErrorState(null);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) throw resetError;
    } catch (err) {
      fail(err, 'Could not send the reset email. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [fail]);

  const updatePassword = useCallback(async (password: string) => {
    setIsSubmitting(true);
    setErrorState(null);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
    } catch (err) {
      fail(err, 'Could not update your password. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [fail]);

  // Profile edits made in another tab or on another device appear here too.
  const sessionUser = session?.user ?? null;
  useEffect(() => {
    if (!sessionUser) return;
    return subscribeToChanges(
      `profile:${sessionUser.id}`,
      [{ table: 'profiles', event: 'UPDATE', filter: `id=eq.${sessionUser.id}` }],
      payload => {
        const profile = payload.new as Database['public']['Tables']['profiles']['Row'];
        setUser(current => (current && current.id === profile.id ? buildUser(sessionUser, profile) : current));
      },
    );
  }, [sessionUser]);

  const updateProfile = useCallback(async (changes: ProfileUpdate) => {
    if (!session?.user) throw new Error('You need to be signed in to update your profile.');
    const authUser = session.user;
    const row: Database['public']['Tables']['profiles']['Insert'] = { id: authUser.id };
    if (changes.firstName !== undefined) row.first_name = changes.firstName.trim() || null;
    if (changes.lastName !== undefined) row.last_name = changes.lastName.trim() || null;
    if (changes.username !== undefined) row.username = changes.username.trim() || null;
    if (changes.jobTitle !== undefined) row.job_title = changes.jobTitle.trim() || null;
    if (changes.company !== undefined) row.company = changes.company.trim() || null;
    if (changes.experience !== undefined) row.experience = changes.experience || null;
    if (changes.interests !== undefined) row.interests = changes.interests.length ? changes.interests.join(',') : null;
    if (changes.avatar !== undefined) row.avatar = changes.avatar;
    if (changes.bio !== undefined) row.bio = changes.bio.trim() || null;
    if (changes.preferences !== undefined) row.preferences = { ...changes.preferences };

    // upsert so accounts created before the profile trigger existed still work.
    const { data: profile, error: updateError } = await supabase
      .from('profiles')
      .upsert(row)
      .select()
      .single();
    if (updateError) {
      const message = updateError.code === '23505'
        ? 'That username is already taken. Please choose another one.'
        : 'Could not save your profile. Please try again.';
      throw new Error(message);
    }
    setUser(buildUser(authUser, profile));
  }, [session]);

  const isAuthenticated = !!user && !!session && !mfaRequired;

  const value = useMemo<AuthContextType>(() => ({
    user,
    session,
    isAuthenticated,
    mfaRequired,
    verifyMfa,
    isInitializing,
    isLoading: isSubmitting,
    error,
    login,
    loginWithProvider,
    register,
    logout,
    requestPasswordReset,
    updatePassword,
    updateProfile,
    clearError,
    setError,
  }), [user, session, isAuthenticated, mfaRequired, verifyMfa, isInitializing, isSubmitting, error, login, loginWithProvider,
    register, logout, requestPasswordReset, updatePassword, updateProfile, clearError, setError]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
