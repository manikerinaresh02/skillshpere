import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

// Checks a password without touching the signed-in session: a throwaway client
// that keeps nothing in storage signs in, then signs itself out locally.
const isPasswordCorrect = async (email: string, password: string) => {
  const checker = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'skillsphere-password-check' },
  });
  const { error } = await checker.auth.signInWithPassword({ email, password });
  if (!error) await checker.auth.signOut({ scope: 'local' });
  return !error;
};
import { useAuth } from '@/contexts/AuthContext';

export const PasswordCard = () => {
  const { session } = useAuth();
  const email = session?.user.email ?? '';
  // Accounts created through GitHub/Google may have no password yet.
  const hasPassword = session?.user.identities?.some(identity => identity.provider === 'email') ?? true;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (next.length < 8) return setError('New password must be at least 8 characters.');
    if (next !== confirm) return setError('New passwords do not match.');
    if (hasPassword && next === current) return setError('Choose a password different from your current one.');

    setIsSaving(true);
    try {
      if (hasPassword) {
        // Re-check the current password before allowing a change.
        if (!(await isPasswordCorrect(email, current))) throw new Error('Your current password is incorrect.');
      }
      const { error: updateError } = await supabase.auth.updateUser({ password: next });
      if (updateError) throw new Error(updateError.message);
      setCurrent('');
      setNext('');
      setConfirm('');
      toast.success('Password updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your password.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3" aria-labelledby="password-heading">
      <h4 id="password-heading" className="font-semibold text-foreground">
        {hasPassword ? 'Change password' : 'Set a password'}
      </h4>
      {!hasPassword && (
        <p className="text-sm text-muted-foreground">
          You signed up with GitHub or Google. Set a password to also sign in with your email.
        </p>
      )}
      {hasPassword && (
        <div className="space-y-1">
          <Label htmlFor="currentPassword">Current password</Label>
          <Input id="currentPassword" type="password" autoComplete="current-password" required
            value={current} onChange={(e) => setCurrent(e.target.value)} disabled={isSaving} />
        </div>
      )}
      <div className="space-y-1">
        <Label htmlFor="newPassword">New password</Label>
        <Input id="newPassword" type="password" autoComplete="new-password" required minLength={8}
          placeholder="At least 8 characters" value={next} onChange={(e) => setNext(e.target.value)} disabled={isSaving} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="confirmNewPassword">Confirm new password</Label>
        <Input id="confirmNewPassword" type="password" autoComplete="new-password" required
          value={confirm} onChange={(e) => setConfirm(e.target.value)} disabled={isSaving} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="sm" className="btn-primary" disabled={isSaving}>
        {isSaving ? 'Updating...' : 'Update password'}
      </Button>
    </form>
  );
};
