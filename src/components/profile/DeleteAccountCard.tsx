import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { deleteMyAccount } from '@/services/account';

const CONFIRM_WORD = 'DELETE';

export const DeleteAccountCard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const confirmed = typed.trim() === CONFIRM_WORD;

  // Sign out once this page has been left (see handleDelete). Signing out while
  // still on the protected profile page would redirect to the sign-in page.
  const deleted = useRef(false);
  const logoutRef = useRef(logout);
  logoutRef.current = logout;
  useEffect(() => () => {
    if (deleted.current) logoutRef.current();
  }, []);

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !confirmed) return;
    setError('');
    setIsDeleting(true);
    try {
      await deleteMyAccount(user.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your account could not be deleted.');
      setIsDeleting(false);
      return;
    }
    // The account no longer exists: go home, and the session is cleared when
    // this page unmounts.
    deleted.current = true;
    toast.success('Your account and data have been deleted.');
    navigate('/', { replace: true });
  };

  const onOpenChange = (next: boolean) => {
    if (isDeleting) return;
    setOpen(next);
    if (!next) {
      setTyped('');
      setError('');
    }
  };

  return (
    <div className="space-y-3" data-no-tilt>
      <h4 className="font-semibold text-destructive">Delete account</h4>
      <p className="text-sm text-muted-foreground">
        Permanently deletes your account, profile, scores, learning data, achievements, uploaded files, and any
        study groups or live sessions you created. Messages you sent in other people's groups stay, without your name.
        This can't be undone.
      </p>
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogTrigger asChild>
          <Button type="button" size="sm" variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive">
            <Trash2 className="mr-2 h-4 w-4" />
            Delete my account
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <form onSubmit={handleDelete} className="space-y-4">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                Everything linked to {user?.email ?? 'your account'} will be removed for good. Type {CONFIRM_WORD} to confirm.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-1">
              <Label htmlFor="confirmDelete">Type {CONFIRM_WORD}</Label>
              <Input
                id="confirmDelete"
                autoComplete="off"
                value={typed}
                onChange={e => setTyped(e.target.value)}
                disabled={isDeleting}
              />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <AlertDialogFooter>
              <AlertDialogCancel type="button" disabled={isDeleting}>Cancel</AlertDialogCancel>
              <Button type="submit" disabled={!confirmed || isDeleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {isDeleting ? 'Deleting…' : 'Delete my account'}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
