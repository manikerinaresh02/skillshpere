import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export const EmailCard = () => {
  const { session } = useAuth();
  const currentEmail = session?.user.email ?? '';
  const pendingEmail = session?.user.new_email;
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const nextEmail = email.trim();
    if (nextEmail.toLowerCase() === currentEmail.toLowerCase()) {
      setError('That is already your email address.');
      return;
    }
    setIsSaving(true);
    const { error: updateError } = await supabase.auth.updateUser(
      { email: nextEmail },
      { emailRedirectTo: `${window.location.origin}/profile?tab=security` }
    );
    setIsSaving(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setEmail('');
    setMessage(`We sent a confirmation link to ${nextEmail}. Your email changes once you open it.`);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3" aria-labelledby="email-heading">
      <h4 id="email-heading" className="font-semibold text-foreground">Email address</h4>
      <p className="text-sm text-muted-foreground">
        Current: <span className="text-foreground">{currentEmail}</span>
        {pendingEmail && <> · waiting for confirmation of <span className="text-foreground">{pendingEmail}</span></>}
      </p>
      <div className="space-y-1">
        <Label htmlFor="newEmail">New email</Label>
        <Input id="newEmail" type="email" required autoComplete="email" value={email}
          onChange={(e) => setEmail(e.target.value)} disabled={isSaving} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {message && <p role="status" className="text-sm text-secondary">{message}</p>}
      <Button type="submit" size="sm" variant="outline" className="glass-card" disabled={isSaving}>
        {isSaving ? 'Sending...' : 'Change email'}
      </Button>
    </form>
  );
};
