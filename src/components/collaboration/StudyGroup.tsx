import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertCircle, Calendar, Clock, File as FileIcon, Image as ImageIcon, LogOut, MessageSquare, Paperclip, Plus,
  RefreshCw, Search, Send, Trash2, Users, Video as VideoIcon, X,
} from 'lucide-react';
import {
  GROUP_CATEGORIES, MAX_FILE_BYTES, createStudyGroup, deleteStudyGroup, fetchGroupMessages, fetchStudyGroups,
  groupFileUrl, joinStudyGroup, leaveStudyGroup, parseTags, sendGroupMessage, toGroupMessage, validateStudyGroup,
  type GroupCategory, type GroupMessage, type MemberProfile, type StudyGroup as StudyGroupType,
} from '@/services/collaboration';
import { useLiveRefresh, usePresence, subscribeToChanges } from '@/hooks/use-realtime';

const initials = (name: string) => name.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const fileIcon = (type: string) => {
  if (type.startsWith('image/')) return <ImageIcon className="w-4 h-4" />;
  if (type.startsWith('video/')) return <VideoIcon className="w-4 h-4" />;
  return <FileIcon className="w-4 h-4" />;
};

const MemberAvatar = ({ profile, className = 'w-8 h-8' }: { profile: MemberProfile; className?: string }) => (
  <Avatar className={className}>
    {profile.avatar && <AvatarImage src={profile.avatar} alt="" />}
    <AvatarFallback className="text-xs">{initials(profile.name)}</AvatarFallback>
  </Avatar>
);

const emptyForm = {
  name: '',
  description: '',
  category: '' as GroupCategory | '',
  maxMembers: '10',
  tags: '',
  meetingSchedule: '',
  nextMeeting: '',
};

export const StudyGroup = () => {
  const { user, isInitializing } = useAuth();
  const userId = user?.id ?? null;
  const [groups, setGroups] = useState<StudyGroupType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<'all' | GroupCategory>('all');
  const [onlyMine, setOnlyMine] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setGroups(await fetchStudyGroups());
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load study groups.');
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

  // Groups and memberships changed by anyone show up here right away.
  useLiveRefresh(userId ? 'study-groups' : null, [{ table: 'study_groups' }, { table: 'study_group_members' }], load);

  const isMember = (group: StudyGroupType) => group.members.some(m => m.userId === userId);

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return groups.filter(group => {
      if (category !== 'all' && group.category !== category) return false;
      if (onlyMine && !group.members.some(m => m.userId === userId)) return false;
      if (!term) return true;
      return [group.name, group.description, ...group.tags].some(text => text.toLowerCase().includes(term));
    });
  }, [groups, searchTerm, category, onlyMine, userId]);

  const openGroup = groups.find(g => g.id === openGroupId) ?? null;

  // Close the chat if the group is deleted or the user is no longer in it.
  useEffect(() => {
    if (openGroupId && !isLoading && (!openGroup || !openGroup.members.some(m => m.userId === userId))) {
      setOpenGroupId(null);
    }
  }, [openGroupId, openGroup, isLoading, userId]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!userId) return;
    const group = {
      name: form.name,
      description: form.description,
      category: form.category as GroupCategory,
      maxMembers: Number(form.maxMembers),
      tags: parseTags(form.tags),
      meetingSchedule: form.meetingSchedule,
      nextMeeting: form.nextMeeting || null,
    };
    const problem = validateStudyGroup(group);
    if (problem) {
      setFormError(problem);
      return;
    }
    setBusy('create');
    try {
      const id = await createStudyGroup(userId, group);
      toast.success(`Created "${group.name.trim()}". You're its admin.`);
      setForm(emptyForm);
      setFormError(null);
      setShowCreateForm(false);
      await load();
      setOpenGroupId(id);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create the group.');
    } finally {
      setBusy(null);
    }
  };

  // Runs an action, then reloads the list; resolves to whether it worked.
  const run = async (key: string, action: () => Promise<void>, success: string) => {
    setBusy(key);
    try {
      await action();
      toast.success(success);
      await load();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong.');
      return false;
    } finally {
      setBusy(null);
    }
  };

  const handleJoin = async (group: StudyGroupType) => {
    const joined = await run(`join-${group.id}`, () => joinStudyGroup(group.id, userId!), `You joined ${group.name}.`);
    // Open the chat only once the reloaded list shows the new membership;
    // opening it earlier lets the "no longer a member" check close it again.
    if (joined) setOpenGroupId(group.id);
  };

  const handleLeave = (group: StudyGroupType) => {
    if (!window.confirm(`Leave ${group.name}?`)) return;
    run(`leave-${group.id}`, () => leaveStudyGroup(group.id, userId!), `You left ${group.name}.`);
  };

  const handleDelete = (group: StudyGroupType) => {
    if (!window.confirm(`Delete ${group.name}? Its messages and files are deleted for everyone.`)) return;
    run(`delete-${group.id}`, () => deleteStudyGroup(group.id), `Deleted ${group.name}.`);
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

  if (!userId) {
    return <p className="text-muted-foreground">Sign in to join study groups.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Study Groups</h2>
          <p className="text-muted-foreground">Join groups to collaborate and learn together. Messages arrive live.</p>
        </div>
        <Button onClick={() => setShowCreateForm(open => !open)} className="btn-primary">
          <Plus className="w-4 h-4 mr-2" />
          Create Group
        </Button>
      </div>

      {loadError && (
        <div role="alert" className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0" />
          <p className="text-sm text-destructive flex-1">{loadError}</p>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="w-4 h-4 mr-1" /> Try again
          </Button>
        </div>
      )}

      {showCreateForm && (
        <Card className="glass-card">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Create New Study Group</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setShowCreateForm(false)} aria-label="Close form">
              <X className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4" noValidate>
              <div className="space-y-1">
                <Label htmlFor="group-name">Group name *</Label>
                <Input id="group-name" value={form.name} maxLength={80} placeholder="e.g. React Study Group"
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="group-description">Description *</Label>
                <Textarea id="group-description" value={form.description} maxLength={1000}
                  placeholder="What will the group learn, and how?"
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="group-category">Category *</Label>
                  <Select value={form.category} onValueChange={value => setForm(f => ({ ...f, category: value as GroupCategory }))}>
                    <SelectTrigger id="group-category" aria-label="Category">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {GROUP_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="group-max">Max members</Label>
                  <Input id="group-max" type="number" min={2} max={50} value={form.maxMembers}
                    onChange={e => setForm(f => ({ ...f, maxMembers: e.target.value }))} />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="group-tags">Tags</Label>
                <Input id="group-tags" value={form.tags} placeholder="react, hooks, frontend"
                  onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="group-schedule">Meeting schedule</Label>
                  <Input id="group-schedule" value={form.meetingSchedule} maxLength={120} placeholder="Tuesdays at 7 PM"
                    onChange={e => setForm(f => ({ ...f, meetingSchedule: e.target.value }))} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="group-next">Next meeting</Label>
                  <Input id="group-next" type="datetime-local" value={form.nextMeeting}
                    onChange={e => setForm(f => ({ ...f, nextMeeting: e.target.value }))} />
                </div>
              </div>
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
              <div className="flex gap-2">
                <Button type="submit" disabled={busy === 'create'}>
                  {busy === 'create' ? 'Creating…' : 'Create Group'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowCreateForm(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col sm:flex-row gap-4 sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search groups..." aria-label="Search groups" value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)} className="pl-10" />
        </div>
        <Select value={category} onValueChange={value => setCategory(value as typeof category)}>
          <SelectTrigger className="w-full sm:w-52" aria-label="Filter by category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {GROUP_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-sm whitespace-nowrap">
          <Switch checked={onlyMine} onCheckedChange={setOnlyMine} aria-label="Only my groups" />
          Only my groups
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12">
          <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">
            {groups.length === 0 ? 'No study groups yet' : 'No groups match your filters'}
          </h3>
          <p className="text-muted-foreground">
            {groups.length === 0 ? 'Create the first one and invite others to join.' : 'Try a different search or category.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map(group => {
            const member = isMember(group);
            const isCreator = group.creatorId === userId;
            const full = group.members.length >= group.maxMembers;
            return (
              <Card key={group.id} className="glass-card flex flex-col" data-testid="group-card">
                <CardHeader className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg">{group.name}</CardTitle>
                    <Badge variant="secondary" className="whitespace-nowrap">{group.category}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-3">{group.description}</p>
                </CardHeader>
                <CardContent className="space-y-4 flex-1 flex flex-col">
                  {group.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {group.tags.map(tag => <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>)}
                    </div>
                  )}
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center">
                      {group.members.slice(0, 4).map(m => (
                        <MemberAvatar key={m.userId} profile={m.profile} className="w-7 h-7 -ml-2 first:ml-0 border-2 border-background" />
                      ))}
                    </div>
                    <span className="text-muted-foreground">
                      {group.members.length}/{group.maxMembers} members
                    </span>
                  </div>
                  {(group.meetingSchedule || group.nextMeeting) && (
                    <div className="space-y-1 text-sm text-muted-foreground">
                      {group.meetingSchedule && (
                        <p className="flex items-center gap-2"><Clock className="w-4 h-4" />{group.meetingSchedule}</p>
                      )}
                      {group.nextMeeting && (
                        <p className="flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          Next: {new Date(group.nextMeeting).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                        </p>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 mt-auto pt-2">
                    {member ? (
                      <>
                        <Button size="sm" onClick={() => setOpenGroupId(group.id)}>
                          <MessageSquare className="w-4 h-4 mr-1" /> Open Chat
                        </Button>
                        {isCreator ? (
                          <Button size="sm" variant="outline" disabled={busy === `delete-${group.id}`}
                            onClick={() => handleDelete(group)} aria-label={`Delete ${group.name}`}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" disabled={busy === `leave-${group.id}`} onClick={() => handleLeave(group)}>
                            <LogOut className="w-4 h-4 mr-1" /> Leave
                          </Button>
                        )}
                      </>
                    ) : (
                      <Button size="sm" disabled={full || busy === `join-${group.id}`} onClick={() => handleJoin(group)}>
                        {full ? 'Group is full' : busy === `join-${group.id}` ? 'Joining…' : 'Join Group'}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={!!openGroup} onOpenChange={open => !open && setOpenGroupId(null)}>
        {openGroup && userId && <GroupRoom group={openGroup} userId={userId} />}
      </Dialog>
    </div>
  );
};

const GroupRoom = ({ group, userId }: { group: StudyGroupType; userId: string }) => {
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isSending, setIsSending] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const online = usePresence(`group:${group.id}`, userId);
  const names = useMemo(() => new Map(group.members.map(m => [m.userId, m.profile.name])), [group.members]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    fetchGroupMessages(group.id)
      .then(list => active && setMessages(list))
      .catch(err => toast.error(err instanceof Error ? err.message : 'Could not load messages.'))
      .finally(() => active && setIsLoading(false));

    const unsubscribe = subscribeToChanges(
      `group-messages:${group.id}`,
      [{ table: 'study_group_messages', filter: `group_id=eq.${group.id}` }],
      payload => {
        if (payload.eventType === 'INSERT') {
          const message = toGroupMessage(payload.new as Parameters<typeof toGroupMessage>[0]);
          setMessages(list => (list.some(m => m.id === message.id) ? list : [...list, message]));
        } else if (payload.eventType === 'DELETE') {
          const id = (payload.old as { id?: string }).id;
          setMessages(list => list.filter(m => m.id !== id));
        }
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [group.id]);

  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: 'end' });
  }, [messages.length]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim() && !file) return;
    setIsSending(true);
    try {
      const message = await sendGroupMessage(group.id, userId, draft, file);
      setMessages(list => (list.some(m => m.id === message.id) ? list : [...list, message]));
      setDraft('');
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send the message.');
    } finally {
      setIsSending(false);
    }
  };

  const pickFile = (picked: File | undefined) => {
    if (!picked) return;
    if (picked.size > MAX_FILE_BYTES) {
      toast.error('Files can be up to 10 MB.');
      if (fileInput.current) fileInput.current.value = '';
      return;
    }
    setFile(picked);
  };

  const openFile = async (path: string) => {
    // Open the tab first so pop-up blockers allow it, then point it at the file.
    const tab = window.open('', '_blank');
    try {
      const url = await groupFileUrl(path);
      if (tab) tab.location.href = url;
      else window.location.assign(url);
    } catch (err) {
      tab?.close();
      toast.error(err instanceof Error ? err.message : 'Could not open the file.');
    }
  };

  return (
    <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
      <DialogHeader>
        <DialogTitle>{group.name}</DialogTitle>
        <DialogDescription>
          {group.members.length} members · {online.length} online now
        </DialogDescription>
      </DialogHeader>
      <Tabs defaultValue="messages" className="flex-1 flex flex-col min-h-0">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="messages">Messages</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
          <TabsTrigger value="info">Info</TabsTrigger>
        </TabsList>

        <TabsContent value="messages" className="flex flex-col gap-3">
          <div className="h-[45vh] overflow-y-auto space-y-2 p-3 bg-muted/20 rounded-lg" aria-live="polite" aria-label="Messages">
            {isLoading && <p className="text-sm text-muted-foreground">Loading messages…</p>}
            {!isLoading && messages.length === 0 && <p className="text-sm text-muted-foreground">No messages yet. Say hello!</p>}
            {messages.map(message => {
              if (message.kind === 'system') {
                return (
                  <p key={message.id} className="text-center text-xs text-muted-foreground py-1" data-testid="group-message">
                    {message.body}
                  </p>
                );
              }
              const mine = message.userId === userId;
              return (
                <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`} data-testid="group-message">
                  <div className={`max-w-[75%] p-3 rounded-lg ${mine ? 'bg-primary text-primary-foreground' : 'bg-card border'}`}>
                    <div className="text-xs opacity-75 mb-1">
                      {mine ? 'You' : names.get(message.userId ?? '') ?? 'Former member'} ·{' '}
                      {formatDistanceToNow(new Date(message.createdAt), { addSuffix: true })}
                    </div>
                    {message.file ? (
                      <button type="button" onClick={() => openFile(message.file!.path)}
                        className="flex items-center gap-2 underline-offset-2 hover:underline text-left">
                        {fileIcon(message.file.type)}
                        <span className="text-sm">{message.file.name}</span>
                        <span className="text-xs opacity-75">({formatFileSize(message.file.size)})</span>
                      </button>
                    ) : null}
                    {(!message.file || message.body !== `Shared ${message.file.name}`) && (
                      <p className="text-sm whitespace-pre-wrap break-words">{message.body}</p>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={bottom} />
          </div>
          {file && (
            <div className="flex items-center gap-2 p-2 bg-muted/20 rounded-lg text-sm">
              <Paperclip className="w-4 h-4" />
              <span className="flex-1 truncate">{file.name} ({formatFileSize(file.size)})</span>
              <Button variant="ghost" size="sm" aria-label="Remove attachment" onClick={() => {
                setFile(null);
                if (fileInput.current) fileInput.current.value = '';
              }}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          )}
          <form onSubmit={send} className="flex gap-2">
            <input ref={fileInput} type="file" className="hidden" aria-label="Attach a file"
              onChange={e => pickFile(e.target.files?.[0])} />
            <Button type="button" variant="outline" size="icon" aria-label="Attach file" onClick={() => fileInput.current?.click()}>
              <Paperclip className="w-4 h-4" />
            </Button>
            <Input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Type a message..."
              aria-label="Message" maxLength={2000} />
            <Button type="submit" disabled={isSending || (!draft.trim() && !file)} aria-label="Send message">
              <Send className="w-4 h-4" />
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="members" className="max-h-[55vh] overflow-y-auto space-y-3">
          {group.members.map(member => (
            <div key={member.userId} className="flex items-center gap-3 p-2 rounded-lg bg-muted/10" data-testid="group-member">
              <div className="relative">
                <MemberAvatar profile={member.profile} className="w-10 h-10" />
                {online.includes(member.userId) && (
                  <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-500 ring-2 ring-background" aria-label="Online" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">
                  {member.profile.name}{member.userId === userId ? ' (you)' : ''}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {member.profile.jobTitle ? `${member.profile.jobTitle} · ` : ''}
                  Joined {formatDistanceToNow(new Date(member.joinedAt), { addSuffix: true })}
                </p>
                {member.profile.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {member.profile.skills.slice(0, 5).map(skill => (
                      <Badge key={skill} variant="outline" className="text-[10px]">{skill}</Badge>
                    ))}
                  </div>
                )}
              </div>
              {member.role !== 'member' && <Badge variant="secondary" className="capitalize">{member.role}</Badge>}
            </div>
          ))}
        </TabsContent>

        <TabsContent value="info" className="space-y-3 text-sm">
          <p className="text-muted-foreground">{group.description}</p>
          <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-2">
            <dt className="text-muted-foreground">Category</dt><dd>{group.category}</dd>
            <dt className="text-muted-foreground">Members</dt><dd>{group.members.length} of {group.maxMembers}</dd>
            <dt className="text-muted-foreground">Created</dt><dd>{new Date(group.createdAt).toLocaleDateString()}</dd>
            {group.meetingSchedule && <><dt className="text-muted-foreground">Meets</dt><dd>{group.meetingSchedule}</dd></>}
            {group.nextMeeting && (
              <><dt className="text-muted-foreground">Next meeting</dt>
                <dd>{new Date(group.nextMeeting).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</dd></>
            )}
          </dl>
          {group.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {group.tags.map(tag => <Badge key={tag} variant="outline">{tag}</Badge>)}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </DialogContent>
  );
};
