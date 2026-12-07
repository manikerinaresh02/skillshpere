import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { SessionMedia, type ChatMessage } from './SessionMedia';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertCircle, ArrowLeft, Calendar, MessageSquare, MoreHorizontal, Play, RefreshCw, Share, Square, Users, Video } from 'lucide-react';
import {
  SESSION_TYPES, createLiveSession, fetchLiveSessions, fetchSessionMessages, leaveSession, parseTags, registerForSession,
  sendSessionMessage, sessionPhase, setSessionStatus, toSessionMessage, validateLiveSession,
  type LiveSession as LiveSessionType, type MemberProfile, type SessionMessage, type SessionType,
} from '@/services/collaboration';
import { subscribeToChanges, useLiveRefresh, usePresence } from '@/hooks/use-realtime';

const TYPE_LABELS: Record<SessionType, string> = {
  workshop: 'Workshop',
  coding: 'Coding Session',
  discussion: 'Discussion',
  review: 'Code Review',
};

const typeIcon = (type: SessionType) => {
  if (type === 'discussion') return <MessageSquare className="w-4 h-4" />;
  if (type === 'review') return <Share className="w-4 h-4" />;
  if (type === 'workshop') return <Users className="w-4 h-4" />;
  return <Video className="w-4 h-4" />;
};

const initials = (name: string) => name.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();

const PersonAvatar = ({ profile, className = 'w-8 h-8' }: { profile: MemberProfile; className?: string }) => (
  <Avatar className={className}>
    {profile.avatar && <AvatarImage src={profile.avatar} alt="" />}
    <AvatarFallback className="text-xs">{initials(profile.name)}</AvatarFallback>
  </Avatar>
);

const hostOf = (session: LiveSessionType) => session.participants.find(p => p.role === 'host')?.profile.name ?? 'Unknown host';

// Calendar file (.ics) for a session, so people can add it to their calendar.
const toIcsDate = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const escapeIcs = (text: string) => text.replace(/\\/g, '\\\\').replace(/[,;]/g, m => `\\${m}`).replace(/\n/g, '\\n');
const downloadCalendarFile = (session: LiveSessionType) => {
  const start = new Date(session.startTime);
  const end = new Date(start.getTime() + session.durationMinutes * 60000);
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SkillSphere//Live Sessions//EN',
    'BEGIN:VEVENT',
    `UID:${session.id}@skillsphere`,
    `DTSTAMP:${toIcsDate(new Date())}`,
    `DTSTART:${toIcsDate(start)}`,
    `DTEND:${toIcsDate(end)}`,
    `SUMMARY:${escapeIcs(session.title)}`,
    `DESCRIPTION:${escapeIcs(`${session.topic} (hosted by ${hostOf(session)})`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${session.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'session'}.ics`;
  link.click();
  URL.revokeObjectURL(url);
};

const toLocalInput = (date: Date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

const newForm = () => ({
  title: '',
  topic: '',
  sessionType: 'workshop' as SessionType,
  durationMinutes: '60',
  maxParticipants: '20',
  startTime: toLocalInput(new Date(Date.now() + 3600000)),
  tags: '',
});

const PHASE_BADGE: Record<string, { label: string; className: string }> = {
  live: { label: 'Live now', className: 'bg-red-500/15 text-red-400 border-red-500/30' },
  starting: { label: 'Starting soon', className: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  scheduled: { label: 'Scheduled', className: 'bg-secondary/15 text-secondary border-secondary/30' },
  missed: { label: 'Not started', className: 'bg-muted text-muted-foreground' },
  ended: { label: 'Ended', className: 'bg-muted text-muted-foreground' },
  cancelled: { label: 'Cancelled', className: 'bg-muted text-muted-foreground' },
};

export const LiveSession = () => {
  const { user, isInitializing } = useAuth();
  const userId = user?.id ?? null;
  const [sessions, setSessions] = useState<LiveSessionType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState(newForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(async () => {
    try {
      setSessions(await fetchLiveSessions());
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load live sessions.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isInitializing) return;
    if (!userId) {
      setIsLoading(false);
      return;
    }
    load();
  }, [isInitializing, userId, load]);

  useLiveRefresh(userId ? 'live-sessions' : null, [{ table: 'live_sessions' }, { table: 'live_session_participants' }], load);

  // Keep "starting soon" / "live" badges current.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const room = sessions.find(s => s.id === roomId) ?? null;

  // If the host ends the session, everyone in the room is taken back to the list.
  useEffect(() => {
    if (room && (room.status === 'ended' || room.status === 'cancelled')) {
      if (room.hostId !== userId) toast.info(`The host ended "${room.title}".`);
      setRoomId(null);
    }
  }, [room, userId]);

  const upcoming = useMemo(
    () => sessions.filter(s => !['ended', 'cancelled', 'missed'].includes(sessionPhase(s, now))),
    [sessions, now],
  );
  const past = useMemo(
    () => sessions.filter(s => ['ended', 'cancelled', 'missed'].includes(sessionPhase(s, now))).reverse(),
    [sessions, now],
  );

  const run = async (key: string, action: () => Promise<void>, success?: string) => {
    setBusy(key);
    try {
      await action();
      if (success) toast.success(success);
      await load();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong.');
      return false;
    } finally {
      setBusy(null);
    }
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId) return;
    const session = {
      title: form.title,
      topic: form.topic,
      sessionType: form.sessionType,
      startTime: form.startTime,
      durationMinutes: Number(form.durationMinutes),
      maxParticipants: Number(form.maxParticipants),
      tags: parseTags(form.tags),
    };
    const problem = validateLiveSession(session);
    if (problem) {
      setFormError(problem);
      return;
    }
    setBusy('create');
    try {
      await createLiveSession(userId, session);
      toast.success(`Scheduled "${session.title.trim()}".`);
      setForm(newForm());
      setFormError(null);
      setShowCreateForm(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create the session.');
    } finally {
      setBusy(null);
    }
  };

  const isRegistered = (session: LiveSessionType) => session.participants.some(p => p.userId === userId);

  const enterRoom = async (session: LiveSessionType) => {
    if (!isRegistered(session)) {
      const ok = await run(`join-${session.id}`, () => registerForSession(session.id, userId!));
      if (!ok) return;
    }
    setRoomId(session.id);
  };

  const startSession = async (session: LiveSessionType) => {
    const ok = await run(`start-${session.id}`, () => setSessionStatus(session.id, 'live'), 'Your session is live.');
    if (ok) setRoomId(session.id);
  };

  const endSession = async (session: LiveSessionType) => {
    if (!window.confirm(`End "${session.title}" for everyone?`)) return;
    const ok = await run(`end-${session.id}`, () => setSessionStatus(session.id, 'ended'), 'Session ended.');
    if (ok) setRoomId(null);
  };

  const cancelSession = (session: LiveSessionType) => {
    if (!window.confirm(`Cancel "${session.title}"? Registered people will see it as cancelled.`)) return;
    run(`cancel-${session.id}`, () => setSessionStatus(session.id, 'cancelled'), 'Session cancelled.');
  };

  const copyDetails = async (session: LiveSessionType) => {
    const details = `${session.title}\n${session.topic}\nStarts: ${new Date(session.startTime).toLocaleString()} (${session.durationMinutes} min)\nHost: ${hostOf(session)}`;
    try {
      await navigator.clipboard.writeText(details);
      toast.success('Session details copied.');
    } catch {
      toast.error('Could not copy to the clipboard.');
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
        {[0, 1, 2].map(i => (
          <Card key={i} className="glass-card">
            <CardContent className="p-6">
              <div className="animate-pulse space-y-2">
                <div className="h-4 bg-muted rounded w-3/4" />
                <div className="h-8 bg-muted rounded w-1/2" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!userId) return <p className="text-muted-foreground">Sign in to join live sessions.</p>;

  if (room) {
    return (
      <SessionRoom
        session={room}
        userId={userId}
        onBack={() => setRoomId(null)}
        onEnd={() => endSession(room)}
        onStart={() => startSession(room)}
        busy={busy}
      />
    );
  }

  const renderCard = (session: LiveSessionType) => {
    const phase = sessionPhase(session, now);
    const badge = PHASE_BADGE[phase];
    const isHost = session.hostId === userId;
    const registered = isRegistered(session);
    const full = session.participants.length >= session.maxParticipants;
    const finished = ['ended', 'cancelled', 'missed'].includes(phase);

    let primary: JSX.Element | null = null;
    if (!finished) {
      if (isHost) {
        primary = session.status === 'live'
          ? <Button className="flex-1" onClick={() => setRoomId(session.id)}>Open Session</Button>
          : <Button className="flex-1" disabled={busy === `start-${session.id}`} onClick={() => startSession(session)}>
              <Play className="w-4 h-4 mr-1" /> Start Session
            </Button>;
      } else if (session.status === 'live') {
        primary = (
          <Button className="flex-1" disabled={(!registered && full) || busy === `join-${session.id}`} onClick={() => enterRoom(session)}>
            {!registered && full ? 'Session is full' : 'Join Live'}
          </Button>
        );
      } else if (registered) {
        primary = (
          <Button className="flex-1" variant="outline" disabled={busy === `leave-${session.id}`}
            onClick={() => run(`leave-${session.id}`, () => leaveSession(session.id, userId), 'You are no longer registered.')}>
            Registered · Cancel
          </Button>
        );
      } else {
        primary = (
          <Button className="flex-1" disabled={full || busy === `join-${session.id}`}
            onClick={() => run(`join-${session.id}`, () => registerForSession(session.id, userId), `You're registered for "${session.title}".`)}>
            {full ? 'Session is full' : 'Register'}
          </Button>
        );
      }
    }

    return (
      <Card key={session.id} className="glass-card flex flex-col" data-testid="session-card">
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <CardTitle className="text-lg">{session.title}</CardTitle>
              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{session.topic}</p>
            </div>
            <Badge variant="outline" className={badge.className}>{badge.label}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 flex-1 flex flex-col">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Host</dt><dd>{isHost ? 'You' : hostOf(session)}</dd></div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Type</dt>
              <dd className="flex items-center gap-1">{typeIcon(session.sessionType)}{TYPE_LABELS[session.sessionType]}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Starts</dt>
              <dd>{new Date(session.startTime).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</dd>
            </div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Duration</dt><dd>{session.durationMinutes} minutes</dd></div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Participants</dt>
              <dd>{session.participants.length}/{session.maxParticipants}</dd>
            </div>
          </dl>
          {session.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {session.tags.map(tag => <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>)}
            </div>
          )}
          <div className="flex -space-x-2">
            {session.participants.slice(0, 6).map(p => (
              <PersonAvatar key={p.userId} profile={p.profile} className="w-8 h-8 border-2 border-background" />
            ))}
            {session.participants.length > 6 && (
              <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center text-xs">+{session.participants.length - 6}</div>
            )}
          </div>
          <div className="flex gap-2 mt-auto">
            {primary}
            {!finished && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" aria-label={`More options for ${session.title}`}>
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => downloadCalendarFile(session)}>Add to calendar</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => copyDetails(session)}>Copy details</DropdownMenuItem>
                  {isHost && session.status === 'scheduled' && (
                    <DropdownMenuItem onSelect={() => cancelSession(session)} className="text-destructive">Cancel session</DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Video className="w-6 h-6 text-primary" />
            <span>Live Sessions</span>
          </h2>
          <p className="text-muted-foreground">Host or join real-time learning sessions</p>
        </div>
        <Button onClick={() => setShowCreateForm(open => !open)}>
          <Video className="w-4 h-4 mr-2" />
          Create Session
        </Button>
      </div>

      {loadError && (
        <div role="alert" className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0" />
          <p className="text-sm text-destructive flex-1">{loadError}</p>
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="w-4 h-4 mr-1" /> Try again</Button>
        </div>
      )}

      {showCreateForm && (
        <Card className="glass-card">
          <CardHeader><CardTitle>Create New Live Session</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4" noValidate>
              <div className="space-y-1">
                <Label htmlFor="session-title">Session title</Label>
                <Input id="session-title" value={form.title} maxLength={120} placeholder="e.g. React Hooks Deep Dive"
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="session-topic">Topic</Label>
                <Textarea id="session-topic" value={form.topic} maxLength={1000} placeholder="What will you cover?"
                  onChange={e => setForm(f => ({ ...f, topic: e.target.value }))} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="session-type">Session type</Label>
                  <Select value={form.sessionType} onValueChange={value => setForm(f => ({ ...f, sessionType: value as SessionType }))}>
                    <SelectTrigger id="session-type" aria-label="Session type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {SESSION_TYPES.map(type => <SelectItem key={type} value={type}>{TYPE_LABELS[type]}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="session-start">Start time</Label>
                  <Input id="session-start" type="datetime-local" value={form.startTime}
                    onChange={e => setForm(f => ({ ...f, startTime: e.target.value }))} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="session-duration">Duration (minutes)</Label>
                  <Input id="session-duration" type="number" min={15} max={180} value={form.durationMinutes}
                    onChange={e => setForm(f => ({ ...f, durationMinutes: e.target.value }))} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="session-max">Max participants</Label>
                  <Input id="session-max" type="number" min={2} max={50} value={form.maxParticipants}
                    onChange={e => setForm(f => ({ ...f, maxParticipants: e.target.value }))} />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="session-tags">Tags</Label>
                <Input id="session-tags" value={form.tags} placeholder="react, hooks"
                  onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} />
              </div>
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
              <div className="flex gap-2">
                <Button type="submit" className="flex-1" disabled={busy === 'create'}>
                  {busy === 'create' ? 'Creating…' : 'Create Session'}
                </Button>
                <Button type="button" variant="outline" className="flex-1" onClick={() => setShowCreateForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {upcoming.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{upcoming.map(renderCard)}</div>
      ) : (
        <div className="text-center py-12">
          <Video className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">No upcoming live sessions</h3>
          <p className="text-muted-foreground">Create the first live session to start collaborative learning.</p>
        </div>
      )}

      {past.length > 0 && (
        <section aria-label="Recent sessions" className="space-y-3">
          <h3 className="text-lg font-semibold">Recent sessions</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{past.map(renderCard)}</div>
        </section>
      )}
    </div>
  );
};

interface SessionRoomProps {
  session: LiveSessionType;
  userId: string;
  onBack: () => void;
  onEnd: () => void;
  onStart: () => void;
  busy: string | null;
}

const SessionRoom = ({ session, userId, onBack, onEnd, onStart, busy }: SessionRoomProps) => {
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const online = usePresence(`session:${session.id}`, userId);
  const isHost = session.hostId === userId;
  const isLive = session.status === 'live';
  const names = useMemo(() => new Map(session.participants.map(p => [p.userId, p.profile.name])), [session.participants]);

  useEffect(() => {
    let active = true;
    fetchSessionMessages(session.id)
      .then(list => active && setMessages(list))
      .catch(err => toast.error(err instanceof Error ? err.message : 'Could not load the chat.'));
    const unsubscribe = subscribeToChanges(
      `session-chat:${session.id}`,
      [{ table: 'live_session_messages', event: 'INSERT', filter: `session_id=eq.${session.id}` }],
      payload => {
        const message = toSessionMessage(payload.new as Parameters<typeof toSessionMessage>[0]);
        setMessages(list => (list.some(m => m.id === message.id) ? list : [...list, message]));
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [session.id]);

  const chat: ChatMessage[] = messages.map(m => ({
    id: m.id,
    author: names.get(m.userId) ?? 'Former participant',
    text: m.body,
    at: new Date(m.createdAt),
    mine: m.userId === userId,
  }));

  const send = async (text: string) => {
    try {
      const message = await sendSessionMessage(session.id, userId, text);
      setMessages(list => (list.some(m => m.id === message.id) ? list : [...list, message]));
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send the message.');
      return false;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Button variant="ghost" size="sm" onClick={onBack} className="mb-2 -ml-2">
            <ArrowLeft className="w-4 h-4 mr-1" /> All sessions
          </Button>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Video className="w-6 h-6 text-primary" />
            <span>{session.title}</span>
          </h2>
          <p className="text-muted-foreground">
            {isLive
              ? `Live since ${session.startedAt ? formatDistanceToNow(new Date(session.startedAt), { addSuffix: false }) : 'just now'}`
              : 'Waiting for the host to start'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isLive && (
            <Badge variant="destructive" className="flex items-center gap-1">
              <span className="w-2 h-2 bg-white rounded-full animate-pulse" /> LIVE
            </Badge>
          )}
          {isHost && !isLive && (
            <Button onClick={onStart} disabled={busy === `start-${session.id}`}><Play className="w-4 h-4 mr-2" /> Start Session</Button>
          )}
          {isHost && isLive && (
            <Button variant="outline" onClick={onEnd} disabled={busy === `end-${session.id}`}>
              <Square className="w-4 h-4 mr-2" /> End Session
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <SessionMedia
            messages={chat}
            onSend={send}
            chatDisabledReason={isLive ? null : 'The chat opens when the host starts the session.'}
          />
        </div>
        <div className="space-y-6">
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                <span>Participants ({session.participants.length})</span>
              </CardTitle>
              <p className="text-sm text-muted-foreground">{online.length} in the room now</p>
            </CardHeader>
            <CardContent className="space-y-3">
              {session.participants.map(p => (
                <div key={p.userId} className="flex items-center gap-3" data-testid="session-participant">
                  <PersonAvatar profile={p.profile} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {p.profile.name}{p.userId === userId ? ' (you)' : ''}
                    </p>
                    <p className="text-xs text-muted-foreground">{p.role === 'host' ? 'Host' : `Joined ${formatDistanceToNow(new Date(p.joinedAt), { addSuffix: true })}`}</p>
                  </div>
                  {online.includes(p.userId) && <span className="w-2 h-2 bg-green-500 rounded-full" aria-label="In the room" />}
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Calendar className="w-5 h-5" /><span>Session Info</span></CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Topic</dt><dd className="text-right">{session.topic}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Duration</dt><dd>{session.durationMinutes} minutes</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Type</dt><dd>{TYPE_LABELS[session.sessionType]}</dd></div>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
