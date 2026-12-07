import { useEffect, useState } from 'react';
import { Chrome, Github } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fetchEnabledProviders } from '@/integrations/supabase/client';
import type { OAuthProvider } from '@/contexts/AuthContext';

const PROVIDERS: { id: OAuthProvider; label: string; icon: JSX.Element }[] = [
  { id: 'github', label: 'GitHub', icon: <Github className="w-4 h-4 mr-2" /> },
  { id: 'google', label: 'Google', icon: <Chrome className="w-4 h-4 mr-2" /> },
];

// Asked once per page load; the dashboard setting rarely changes.
let cached: Promise<Record<string, boolean>> | null = null;
export const resetProviderCache = () => {
  cached = null;
};

interface SocialSignInProps {
  disabled?: boolean;
  onSelect: (provider: OAuthProvider) => void;
  className?: string;
}

// "Or continue with" buttons, shown only for sign-in methods that are switched
// on in Supabase, so nobody lands on a "provider is not enabled" error page.
export const SocialSignIn = ({ disabled, onSelect, className = '' }: SocialSignInProps) => {
  const [enabled, setEnabled] = useState<OAuthProvider[]>([]);

  useEffect(() => {
    let active = true;
    cached ??= fetchEnabledProviders().catch(() => {
      cached = null;
      return {};
    });
    cached.then(settings => {
      if (active) setEnabled(PROVIDERS.filter(p => settings[p.id]).map(p => p.id));
    });
    return () => {
      active = false;
    };
  }, []);

  const shown = PROVIDERS.filter(p => enabled.includes(p.id));
  if (shown.length === 0) return null;

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-glass-border/20" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">Or continue with</span>
        </div>
      </div>
      <div className={`grid gap-4 ${shown.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {shown.map(p => (
          <Button key={p.id} type="button" variant="outline" className="glass-card" disabled={disabled} onClick={() => onSelect(p.id)}>
            {p.icon}
            {p.label}
          </Button>
        ))}
      </div>
    </div>
  );
};
