import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';

interface Enrollment {
  factorId: string;
  qrCode: string;
  secret: string;
}

// 2-step verification with an authenticator app (TOTP), using Supabase MFA.
export const TwoFactorCard = () => {
  const [verifiedFactorId, setVerifiedFactorId] = useState<string | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const refresh = useCallback(async () => {
    const { data, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) {
      setError('Could not load your 2-step verification status.');
    } else {
      setVerifiedFactorId(data.totp.find(f => f.status === 'verified')?.id ?? null);
    }
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const startEnrollment = async () => {
    setError('');
    setIsBusy(true);
    // Remove any half-finished setup from an earlier attempt first.
    const { data: existing } = await supabase.auth.mfa.listFactors();
    for (const factor of existing?.all ?? []) {
      if (factor.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
    const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator app' });
    setIsBusy(false);
    if (enrollError || !data) {
      setError(enrollError?.message ?? 'Could not start setup.');
      return;
    }
    setEnrollment({ factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret });
  };

  const confirmEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollment) return;
    setError('');
    setIsBusy(true);
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId: enrollment.factorId, code });
    setIsBusy(false);
    if (verifyError) {
      setError('That code is not valid. Check your authenticator app and try again.');
      return;
    }
    setEnrollment(null);
    setCode('');
    toast.success('2-step verification is on.');
    refresh();
  };

  const cancelEnrollment = async () => {
    if (enrollment) await supabase.auth.mfa.unenroll({ factorId: enrollment.factorId });
    setEnrollment(null);
    setCode('');
    setError('');
  };

  const disable = async () => {
    if (!verifiedFactorId) return;
    if (!window.confirm('Turn off 2-step verification? Your account will only be protected by your password.')) return;
    setIsBusy(true);
    const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId: verifiedFactorId });
    setIsBusy(false);
    if (unenrollError) {
      setError(unenrollError.message);
      return;
    }
    toast.success('2-step verification is off.');
    refresh();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <h4 className="font-semibold text-foreground">2-step verification</h4>
        {isLoaded && (
          <Badge variant={verifiedFactorId ? 'default' : 'outline'}>{verifiedFactorId ? 'On' : 'Off'}</Badge>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        Ask for a code from an authenticator app (such as Google Authenticator or 1Password) when you sign in.
      </p>

      {enrollment ? (
        <form onSubmit={confirmEnrollment} className="space-y-3">
          <p className="text-sm">1. Scan this QR code with your authenticator app.</p>
          <img src={enrollment.qrCode} alt="QR code for your authenticator app" className="w-40 h-40 bg-white rounded-lg p-2" />
          <p className="text-xs text-muted-foreground break-all">
            Can't scan it? Enter this key instead: <code className="text-foreground">{enrollment.secret}</code>
          </p>
          <div className="space-y-1">
            <Label htmlFor="totpCode">2. Enter the 6-digit code it shows</Label>
            <Input id="totpCode" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} disabled={isBusy} className="max-w-[10rem]" />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="sm" className="btn-primary" disabled={isBusy || code.length !== 6}>Turn on</Button>
            <Button type="button" size="sm" variant="outline" className="glass-card" onClick={cancelEnrollment} disabled={isBusy}>Cancel</Button>
          </div>
        </form>
      ) : (
        <>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {verifiedFactorId ? (
            <Button variant="outline" className="glass-card text-destructive" onClick={disable} disabled={isBusy}>
              Turn off 2-step verification
            </Button>
          ) : (
            <Button variant="outline" className="glass-card" onClick={startEnrollment} disabled={isBusy || !isLoaded}>
              {isBusy ? 'Starting...' : 'Set up 2-step verification'}
            </Button>
          )}
        </>
      )}
    </div>
  );
};
