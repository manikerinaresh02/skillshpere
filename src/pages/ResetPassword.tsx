import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

// Landing page for the link in the password reset email. Supabase signs the
// user in with a short-lived recovery session, which lets them set a new password.
const ResetPassword = () => {
  const navigate = useNavigate();
  const { session, isInitializing, updatePassword, isLoading, error, clearError, setError } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    clearError();
  }, [clearError]);

  // Supabase reports problems with the link (e.g. expired) in the URL hash.
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const linkError = hashParams.get('error_description');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    try {
      await updatePassword(password);
      setIsDone(true);
      toast.success('Your password has been updated.');
      setTimeout(() => navigate('/dashboard', { replace: true }), 1500);
    } catch {
      // `error` is shown above the form.
    }
  };

  const renderBody = () => {
    if (isInitializing) {
      return <p className="text-center text-muted-foreground">Checking your reset link...</p>;
    }
    if (isDone) {
      return (
        <div className="text-center space-y-3" role="status">
          <CheckCircle className="w-12 h-12 text-secondary mx-auto" />
          <p className="text-foreground font-semibold">Password updated</p>
          <p className="text-muted-foreground">Taking you to your dashboard...</p>
        </div>
      );
    }
    if (!session) {
      return (
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">
            {linkError
              ? `This reset link can't be used: ${linkError}.`
              : 'This reset link is invalid or has expired.'}{' '}
            Please request a new one.
          </p>
          <Button asChild className="btn-primary">
            <Link to="/forgot-password">Request a new link</Link>
          </Button>
        </div>
      );
    }
    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              className="pl-10"
              required
              minLength={8}
              disabled={isLoading}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              className="pl-10"
              required
              disabled={isLoading}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
        </div>
        <Button type="submit" className="w-full btn-primary" disabled={isLoading}>
          {isLoading ? 'Saving...' : 'Update password'}
        </Button>
      </form>
    );
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center justify-center space-x-3 mb-4">
            <div className="w-12 h-12 bg-gradient-primary rounded-xl flex items-center justify-center">
              <span className="text-2xl font-poppins font-black text-primary-foreground">S</span>
            </div>
            <span className="text-3xl font-poppins font-black text-glow">SkillSphere</span>
          </Link>
        </div>
        <Card className="glass-card">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-poppins font-bold">Set a new password</CardTitle>
          </CardHeader>
          <CardContent>{renderBody()}</CardContent>
        </Card>
      </motion.div>
    </div>
  );
};

export default ResetPassword;
