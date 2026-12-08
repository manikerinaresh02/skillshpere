import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { CheckCircle2, Circle, Inbox, Mail, RefreshCw, Search, ShieldAlert, Trash2 } from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useIsAdmin } from '@/hooks/use-is-admin';
import { subjectLabel } from '@/lib/contact';
import {
  deleteContactMessage, fetchContactMessages, setMessageHandled, type ContactMessage,
} from '@/services/contactInbox';

type Filter = 'new' | 'handled' | 'all';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'handled', label: 'Handled' },
  { value: 'all', label: 'All' },
];

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

const replyLink = (m: ContactMessage) => {
  const subject = encodeURIComponent(`Re: your message to SkillSphere (${subjectLabel(m.subject)})`);
  const body = encodeURIComponent(`Hi ${m.first_name},\n\n\n\n---\nYou wrote on ${formatDate(m.created_at)}:\n${m.message}`);
  return `mailto:${m.email}?subject=${subject}&body=${body}`;
};

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong.');

const Shell = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen">
    <Navigation />
    <main className="container mx-auto max-w-5xl px-4 pb-16 pt-24 sm:px-6">{children}</main>
  </div>
);

const AdminMessages = () => {
  const { isAdmin, isLoading: checkingRole } = useIsAdmin();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('new');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ContactMessage | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setMessages(await fetchContactMessages());
    } catch (err) {
      setLoadError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const newCount = messages.filter(m => !m.handled_at).length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return messages.filter(m => {
      if (filter === 'new' && m.handled_at) return false;
      if (filter === 'handled' && !m.handled_at) return false;
      if (!q) return true;
      return [m.first_name, m.last_name, m.email, m.company ?? '', m.message, subjectLabel(m.subject)]
        .some(field => field.toLowerCase().includes(q));
    });
  }, [messages, filter, query]);

  const toggleHandled = async (m: ContactMessage) => {
    setBusyId(m.id);
    try {
      const handledAt = await setMessageHandled(m.id, !m.handled_at);
      setMessages(prev => prev.map(x => (x.id === m.id ? { ...x, handled_at: handledAt } : x)));
      toast.success(handledAt ? 'Marked as handled.' : 'Marked as new.');
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    const m = toDelete;
    if (!m) return;
    setToDelete(null);
    setBusyId(m.id);
    try {
      await deleteContactMessage(m.id);
      setMessages(prev => prev.filter(x => x.id !== m.id));
      toast.success('Message deleted.');
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  if (checkingRole) {
    return (
      <Shell>
        <p className="py-20 text-center text-muted-foreground">Checking access…</p>
      </Shell>
    );
  }

  if (!isAdmin) {
    return (
      <Shell>
        <div className="mx-auto max-w-md py-20 text-center">
          <ShieldAlert className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
          <h1 className="mb-2 text-2xl font-medium">Admins only</h1>
          <p className="mb-6 text-muted-foreground">This page shows messages sent through the Contact form. Your account doesn't have access.</p>
          <Button asChild variant="outline">
            <Link to="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-medium sm:text-3xl">
            <Inbox className="h-7 w-7 text-primary" />
            Contact messages
          </h1>
          <p className="mt-1 text-muted-foreground">
            {loading ? 'Loading…' : `${newCount} new · ${messages.length} in total`}
          </p>
        </div>
        <Button variant="outline" onClick={load} disabled={loading} className="self-start bg-card/60 sm:self-auto">
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="flex rounded-xl border border-border/60 bg-card/60 p-1" role="group" aria-label="Show">
          {FILTERS.map(f => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                filter === f.value ? 'bg-primary/15 text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {f.label}
              {f.value === 'new' && newCount > 0 && <span className="ml-1.5 text-primary">{newCount}</span>}
            </button>
          ))}
        </div>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search name, email or message"
            aria-label="Search messages"
            className="pl-9"
          />
        </div>
      </div>

      {loadError ? (
        <Card className="glass-card rounded-2xl">
          <CardContent className="p-8 text-center">
            <p className="mb-4 text-destructive">Couldn't load messages: {loadError}</p>
            <Button onClick={load}>Try again</Button>
          </CardContent>
        </Card>
      ) : !loading && visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border py-16 text-center text-muted-foreground">
          {messages.length === 0
            ? 'No messages yet.'
            : query
              ? 'No messages match your search.'
              : filter === 'new'
                ? 'All caught up: no new messages.'
                : 'Nothing here.'}
        </div>
      ) : (
        <ul className="space-y-4">
          {visible.map(m => (
            <li key={m.id}>
              <Card className={`glass-card rounded-2xl ${m.handled_at ? 'opacity-75' : 'border-primary/30'}`}>
                <CardContent className="p-5 sm:p-6">
                  <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {!m.handled_at && <span className="h-2 w-2 rounded-full bg-primary" aria-label="New" />}
                        <h2 className="font-semibold">{m.first_name} {m.last_name}</h2>
                        {m.company && <span className="text-sm text-muted-foreground">· {m.company}</span>}
                        {m.user_id && <Badge variant="outline" className="text-xs">Signed-in user</Badge>}
                      </div>
                      <a href={`mailto:${m.email}`} className="break-all text-sm text-primary hover:underline">{m.email}</a>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="secondary">{subjectLabel(m.subject)}</Badge>
                      <time dateTime={m.created_at}>{formatDate(m.created_at)}</time>
                    </div>
                  </div>

                  <p className="mb-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/90">{m.message}</p>

                  {m.handled_at && (
                    <p className="mb-3 text-xs text-muted-foreground">Handled {formatDate(m.handled_at)}</p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" className="btn-primary">
                      <a href={replyLink(m)}>
                        <Mail className="mr-2 h-4 w-4" />
                        Reply by email
                      </a>
                    </Button>
                    <Button size="sm" variant="outline" className="bg-card/60" disabled={busyId === m.id} onClick={() => toggleHandled(m)}>
                      {m.handled_at
                        ? <><Circle className="mr-2 h-4 w-4" />Mark as new</>
                        : <><CheckCircle2 className="mr-2 h-4 w-4 text-secondary" />Mark as handled</>}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      disabled={busyId === m.id}
                      onClick={() => setToDelete(m)}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <AlertDialog open={!!toDelete} onOpenChange={open => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this message?</AlertDialogTitle>
            <AlertDialogDescription>
              The message from {toDelete?.first_name} {toDelete?.last_name} will be removed for good.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Shell>
  );
};

export default AdminMessages;
