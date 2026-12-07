// Supabase email links (sign-up confirmation, password reset, ...) sometimes land
// on the Site URL ("/") instead of the page the app asked for, e.g. when the
// email template uses {{ .SiteURL }}. The sign-in tokens arrive in the URL hash
// ("#access_token=...&type=signup"), so the page they land on doesn't matter to
// Supabase; it only matters to the user. Send them where they meant to go.
//
// This module must run before the Supabase client is created (it is the first
// import in main.tsx), so the client reads the tokens on the corrected page.

const DESTINATIONS: Record<string, string> = {
  signup: '/dashboard',
  invite: '/dashboard',
  magiclink: '/dashboard',
  email_change: '/profile?tab=security',
  recovery: '/reset-password',
};

export const authLandingPath = (pathname: string, hash: string): string | null => {
  if (pathname !== '/' || !hash.includes('access_token=')) return null;
  const type = new URLSearchParams(hash.replace(/^#/, '')).get('type');
  return (type && DESTINATIONS[type]) || null;
};

if (typeof window !== 'undefined') {
  const target = authLandingPath(window.location.pathname, window.location.hash);
  if (target) window.history.replaceState(window.history.state, '', target + window.location.hash);
}
