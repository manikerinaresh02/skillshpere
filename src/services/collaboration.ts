import { supabase } from '@/integrations/supabase/client';

// Study groups and live sessions, stored in Supabase. Changes reach other
// people through Realtime (see hooks/use-realtime.ts).

export const GROUP_CATEGORIES = [
  'Frontend Development',
  'Backend Development',
  'Data Science',
  'Cloud Computing',
  'Mobile Development',
  'Other',
] as const;
export type GroupCategory = (typeof GROUP_CATEGORIES)[number];

export const SESSION_TYPES = ['workshop', 'coding', 'discussion', 'review'] as const;
export type SessionType = (typeof SESSION_TYPES)[number];
export type SessionStatus = 'scheduled' | 'live' | 'ended' | 'cancelled';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const GROUP_FILES_BUCKET = 'group-files';

export interface MemberProfile {
  id: string;
  name: string;
  avatar: string | null;
  jobTitle: string | null;
  skills: string[];
}

export interface GroupMember {
  userId: string;
  role: 'admin' | 'moderator' | 'member';
  joinedAt: string;
  profile: MemberProfile;
}

export interface StudyGroup {
  id: string;
  name: string;
  description: string;
  category: GroupCategory;
  maxMembers: number;
  tags: string[];
  meetingSchedule: string | null;
  nextMeeting: string | null;
  creatorId: string;
  createdAt: string;
  members: GroupMember[];
}

export interface GroupMessage {
  id: string;
  groupId: string;
  userId: string | null;
  kind: 'text' | 'file' | 'system';
  body: string;
  file: { path: string; name: string; type: string; size: number } | null;
  createdAt: string;
}

export interface SessionParticipant {
  userId: string;
  role: 'host' | 'participant';
  joinedAt: string;
  profile: MemberProfile;
}

export interface LiveSession {
  id: string;
  title: string;
  topic: string;
  sessionType: SessionType;
  hostId: string;
  startTime: string;
  durationMinutes: number;
  maxParticipants: number;
  status: SessionStatus;
  tags: string[];
  startedAt: string | null;
  endedAt: string | null;
  participants: SessionParticipant[];
}

export interface SessionMessage {
  id: string;
  sessionId: string;
  userId: string;
  body: string;
  createdAt: string;
}

// Database errors carry the trigger's own message (e.g. "This group is full.").
const fail = (action: string, error: { message?: string; code?: string } | null) => {
  if (!error) return;
  if (error.code === '23514' && error.message) throw new Error(error.message);
  if (error.code === '42501') throw new Error(`You don't have permission to ${action}.`);
  throw new Error(`Could not ${action}. Please try again.`);
};

type ProfileRow = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  username: string | null;
  avatar: string | null;
  job_title: string | null;
  interests: string | null;
};

export const profileName = (row: Pick<ProfileRow, 'first_name' | 'last_name' | 'username'> | null | undefined) => {
  const full = [row?.first_name, row?.last_name].filter(Boolean).join(' ').trim();
  return full || row?.username || 'A member';
};

const toProfile = (id: string, row: ProfileRow | undefined): MemberProfile => ({
  id,
  name: profileName(row),
  avatar: row?.avatar ?? null,
  jobTitle: row?.job_title ?? null,
  skills: (row?.interests ?? '').split(',').map(s => s.trim()).filter(Boolean),
});

export const fetchProfiles = async (ids: string[]): Promise<Map<string, MemberProfile>> => {
  const unique = [...new Set(ids)];
  const profiles = new Map<string, MemberProfile>();
  if (unique.length === 0) return profiles;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, first_name, last_name, username, avatar, job_title, interests')
    .in('id', unique);
  fail('load member profiles', error);
  const rows = new Map((data ?? []).map(row => [row.id, row as ProfileRow]));
  for (const id of unique) profiles.set(id, toProfile(id, rows.get(id)));
  return profiles;
};

// ---------------------------------------------------------------------------
// Study groups
// ---------------------------------------------------------------------------

export const fetchStudyGroups = async (): Promise<StudyGroup[]> => {
  const [groupsResult, membersResult] = await Promise.all([
    supabase.from('study_groups').select('*').order('created_at', { ascending: false }),
    supabase.from('study_group_members').select('group_id, user_id, role, joined_at'),
  ]);
  fail('load study groups', groupsResult.error);
  fail('load study group members', membersResult.error);
  const members = membersResult.data ?? [];
  const profiles = await fetchProfiles(members.map(m => m.user_id));

  return (groupsResult.data ?? []).map(group => ({
    id: group.id,
    name: group.name,
    description: group.description,
    category: group.category as GroupCategory,
    maxMembers: group.max_members,
    tags: group.tags ?? [],
    meetingSchedule: group.meeting_schedule,
    nextMeeting: group.next_meeting,
    creatorId: group.creator_id,
    createdAt: group.created_at,
    members: members
      .filter(m => m.group_id === group.id)
      .map(m => ({
        userId: m.user_id,
        role: m.role as GroupMember['role'],
        joinedAt: m.joined_at,
        profile: profiles.get(m.user_id) ?? toProfile(m.user_id, undefined),
      }))
      .sort((a, b) => roleOrder(a.role) - roleOrder(b.role) || a.joinedAt.localeCompare(b.joinedAt)),
  }));
};

const roleOrder = (role: string) => (role === 'admin' ? 0 : role === 'moderator' ? 1 : 2);

export interface NewStudyGroup {
  name: string;
  description: string;
  category: GroupCategory;
  maxMembers: number;
  tags: string[];
  meetingSchedule?: string;
  nextMeeting?: string | null;
}

export const validateStudyGroup = (group: NewStudyGroup): string | null => {
  if (group.name.trim().length < 3) return 'Give the group a name of at least 3 characters.';
  if (group.name.trim().length > 80) return 'Keep the group name under 80 characters.';
  if (group.description.trim().length < 10) return 'Describe the group in at least 10 characters.';
  if (group.description.trim().length > 1000) return 'Keep the description under 1000 characters.';
  if (!GROUP_CATEGORIES.includes(group.category)) return 'Choose a category.';
  if (!Number.isInteger(group.maxMembers) || group.maxMembers < 2 || group.maxMembers > 50) {
    return 'Groups can have between 2 and 50 members.';
  }
  if (group.tags.length > 10) return 'Use at most 10 tags.';
  if (group.nextMeeting && Number.isNaN(Date.parse(group.nextMeeting))) return 'Enter a valid meeting time.';
  return null;
};

export const parseTags = (text: string) =>
  [...new Set(text.split(',').map(t => t.trim().toLowerCase()).filter(Boolean))].slice(0, 10);

export const createStudyGroup = async (userId: string, group: NewStudyGroup): Promise<string> => {
  const problem = validateStudyGroup(group);
  if (problem) throw new Error(problem);
  const { data, error } = await supabase
    .from('study_groups')
    .insert({
      name: group.name.trim(),
      description: group.description.trim(),
      category: group.category,
      max_members: group.maxMembers,
      tags: group.tags,
      meeting_schedule: group.meetingSchedule?.trim() || null,
      next_meeting: group.nextMeeting ? new Date(group.nextMeeting).toISOString() : null,
      creator_id: userId,
    })
    .select('id')
    .single();
  fail('create the group', error);
  return data!.id;
};

export const joinStudyGroup = async (groupId: string, userId: string) => {
  const { error } = await supabase.from('study_group_members').insert({ group_id: groupId, user_id: userId });
  if (error?.code === '23505') return; // already a member
  fail('join the group', error);
};

export const leaveStudyGroup = async (groupId: string, userId: string) => {
  const { error } = await supabase.from('study_group_members').delete().eq('group_id', groupId).eq('user_id', userId);
  fail('leave the group', error);
};

export const deleteStudyGroup = async (groupId: string) => {
  // Remove the group's shared files first: once the group is gone, nobody is
  // its admin any more, so the files could no longer be deleted.
  const { data: files, error: filesError } = await supabase
    .from('study_group_messages')
    .select('file_path')
    .eq('group_id', groupId)
    .not('file_path', 'is', null);
  fail('delete the group', filesError);
  const paths = (files ?? []).map(f => f.file_path).filter((p): p is string => !!p);
  if (paths.length > 0) {
    const { error: removeError } = await supabase.storage.from(GROUP_FILES_BUCKET).remove(paths);
    // Not fatal: the group is still deleted; leftover files are unreachable.
    if (removeError) console.error('Could not remove group files:', removeError);
  }
  const { error } = await supabase.from('study_groups').delete().eq('id', groupId);
  fail('delete the group', error);
};

type MessageRow = {
  id: string;
  group_id: string;
  user_id: string | null;
  kind: string;
  body: string;
  file_path: string | null;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
};

export const toGroupMessage = (row: MessageRow): GroupMessage => ({
  id: row.id,
  groupId: row.group_id,
  userId: row.user_id,
  kind: row.kind as GroupMessage['kind'],
  body: row.body,
  file: row.file_path
    ? { path: row.file_path, name: row.file_name ?? 'file', type: row.file_type ?? '', size: row.file_size ?? 0 }
    : null,
  createdAt: row.created_at,
});

export const MESSAGE_HISTORY = 200;

export const fetchGroupMessages = async (groupId: string): Promise<GroupMessage[]> => {
  const { data, error } = await supabase
    .from('study_group_messages')
    .select('*')
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .limit(MESSAGE_HISTORY);
  fail('load messages', error);
  return (data ?? []).map(toGroupMessage).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
};

const safeFileName = (name: string) => name.replace(/[^\w.-]+/g, '_').slice(-100) || 'file';

export const sendGroupMessage = async (
  groupId: string,
  userId: string,
  text: string,
  file?: File | null,
): Promise<GroupMessage> => {
  const body = text.trim();
  if (!body && !file) throw new Error('Write a message or attach a file.');
  if (body.length > 2000) throw new Error('Messages can be up to 2000 characters.');

  let attachment: Pick<MessageRow, 'file_path' | 'file_name' | 'file_type' | 'file_size'> = {
    file_path: null, file_name: null, file_type: null, file_size: null,
  };
  if (file) {
    if (file.size > MAX_FILE_BYTES) throw new Error('Files can be up to 10 MB.');
    const path = `${groupId}/${userId}/${Date.now()}-${safeFileName(file.name)}`;
    const { error: uploadError } = await supabase.storage
      .from(GROUP_FILES_BUCKET)
      .upload(path, file, { contentType: file.type || undefined, upsert: false });
    if (uploadError) throw new Error('Could not upload the file. Please try again.');
    attachment = { file_path: path, file_name: file.name.slice(0, 255), file_type: file.type || null, file_size: file.size };
  }

  const { data, error } = await supabase
    .from('study_group_messages')
    .insert({
      group_id: groupId,
      user_id: userId,
      kind: file ? 'file' : 'text',
      body: body || `Shared ${file!.name}`.slice(0, 2000),
      ...attachment,
    })
    .select('*')
    .single();
  if (error && attachment.file_path) {
    await supabase.storage.from(GROUP_FILES_BUCKET).remove([attachment.file_path]);
  }
  fail('send the message', error);
  return toGroupMessage(data as MessageRow);
};

export const groupFileUrl = async (path: string): Promise<string> => {
  const { data, error } = await supabase.storage.from(GROUP_FILES_BUCKET).createSignedUrl(path, 60 * 60);
  if (error || !data?.signedUrl) throw new Error('Could not open the file.');
  return data.signedUrl;
};

// ---------------------------------------------------------------------------
// Live sessions
// ---------------------------------------------------------------------------

// Upcoming and live sessions, plus those that finished in the last week.
export const fetchLiveSessions = async (now = new Date()): Promise<LiveSession[]> => {
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const { data: sessions, error } = await supabase
    .from('live_sessions')
    .select('*')
    .gte('start_time', weekAgo)
    .order('start_time');
  fail('load live sessions', error);
  const ids = (sessions ?? []).map(s => s.id);
  let participants: { session_id: string; user_id: string; role: string; joined_at: string }[] = [];
  if (ids.length) {
    const result = await supabase
      .from('live_session_participants')
      .select('session_id, user_id, role, joined_at')
      .in('session_id', ids);
    fail('load participants', result.error);
    participants = result.data ?? [];
  }
  const profiles = await fetchProfiles(participants.map(p => p.user_id));
  return (sessions ?? []).map(s => ({
    id: s.id,
    title: s.title,
    topic: s.topic,
    sessionType: s.session_type as SessionType,
    hostId: s.host_id,
    startTime: s.start_time,
    durationMinutes: s.duration_minutes,
    maxParticipants: s.max_participants,
    status: s.status as SessionStatus,
    tags: s.tags ?? [],
    startedAt: s.started_at,
    endedAt: s.ended_at,
    participants: participants
      .filter(p => p.session_id === s.id)
      .map(p => ({
        userId: p.user_id,
        role: p.role as SessionParticipant['role'],
        joinedAt: p.joined_at,
        profile: profiles.get(p.user_id) ?? toProfile(p.user_id, undefined),
      }))
      .sort((a, b) => (a.role === 'host' ? -1 : b.role === 'host' ? 1 : a.joinedAt.localeCompare(b.joinedAt))),
  }));
};

export interface NewLiveSession {
  title: string;
  topic: string;
  sessionType: SessionType;
  startTime: string; // datetime-local value or ISO
  durationMinutes: number;
  maxParticipants: number;
  tags: string[];
}

export const validateLiveSession = (session: NewLiveSession, now = new Date()): string | null => {
  if (session.title.trim().length < 3) return 'Give the session a title of at least 3 characters.';
  if (session.title.trim().length > 120) return 'Keep the title under 120 characters.';
  if (session.topic.trim().length < 3) return 'Describe the topic.';
  if (!SESSION_TYPES.includes(session.sessionType)) return 'Choose a session type.';
  const start = Date.parse(session.startTime);
  if (Number.isNaN(start)) return 'Enter a valid start time.';
  if (start < now.getTime() - 5 * 60_000) return 'The start time is in the past.';
  if (!Number.isInteger(session.durationMinutes) || session.durationMinutes < 15 || session.durationMinutes > 180) {
    return 'Sessions can last between 15 and 180 minutes.';
  }
  if (!Number.isInteger(session.maxParticipants) || session.maxParticipants < 2 || session.maxParticipants > 50) {
    return 'Sessions can have between 2 and 50 participants.';
  }
  return null;
};

export const createLiveSession = async (userId: string, session: NewLiveSession): Promise<string> => {
  const problem = validateLiveSession(session);
  if (problem) throw new Error(problem);
  const { data, error } = await supabase
    .from('live_sessions')
    .insert({
      title: session.title.trim(),
      topic: session.topic.trim(),
      session_type: session.sessionType,
      start_time: new Date(session.startTime).toISOString(),
      duration_minutes: session.durationMinutes,
      max_participants: session.maxParticipants,
      tags: session.tags,
      host_id: userId,
    })
    .select('id')
    .single();
  fail('create the session', error);
  return data!.id;
};

export const registerForSession = async (sessionId: string, userId: string) => {
  const { error } = await supabase.from('live_session_participants').insert({ session_id: sessionId, user_id: userId });
  if (error?.code === '23505') return;
  fail('join the session', error);
};

export const leaveSession = async (sessionId: string, userId: string) => {
  const { error } = await supabase
    .from('live_session_participants')
    .delete()
    .eq('session_id', sessionId)
    .eq('user_id', userId);
  fail('leave the session', error);
};

export const setSessionStatus = async (sessionId: string, status: Exclude<SessionStatus, 'scheduled'>) => {
  const { error } = await supabase.from('live_sessions').update({ status }).eq('id', sessionId);
  fail(status === 'live' ? 'start the session' : status === 'ended' ? 'end the session' : 'cancel the session', error);
};

export const toSessionMessage = (row: { id: string; session_id: string; user_id: string; body: string; created_at: string }): SessionMessage => ({
  id: row.id,
  sessionId: row.session_id,
  userId: row.user_id,
  body: row.body,
  createdAt: row.created_at,
});

export const fetchSessionMessages = async (sessionId: string): Promise<SessionMessage[]> => {
  const { data, error } = await supabase
    .from('live_session_messages')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false })
    .limit(MESSAGE_HISTORY);
  fail('load the chat', error);
  return (data ?? []).map(toSessionMessage).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
};

export const sendSessionMessage = async (sessionId: string, userId: string, text: string): Promise<SessionMessage> => {
  const body = text.trim();
  if (!body) throw new Error('Write a message first.');
  if (body.length > 1000) throw new Error('Messages can be up to 1000 characters.');
  const { data, error } = await supabase
    .from('live_session_messages')
    .insert({ session_id: sessionId, user_id: userId, body })
    .select('*')
    .single();
  fail('send the message', error);
  return toSessionMessage(data!);
};

// A scheduled session past its end time, or a live one long past it, is over.
export const sessionPhase = (session: Pick<LiveSession, 'status' | 'startTime' | 'durationMinutes'>, now = new Date()) => {
  if (session.status === 'ended' || session.status === 'cancelled') return session.status;
  const start = Date.parse(session.startTime);
  const end = start + session.durationMinutes * 60_000;
  if (session.status === 'live') return now.getTime() > end + 2 * 3_600_000 ? 'ended' : 'live';
  if (now.getTime() > end) return 'missed';
  if (now.getTime() >= start - 10 * 60_000) return 'starting';
  return 'scheduled';
};

// Counts used by achievements.
export const fetchCollaborationCounts = async (userId: string) => {
  const [groups, sessions, messages] = await Promise.all([
    supabase.from('study_group_members').select('group_id, role').eq('user_id', userId),
    supabase.from('live_session_participants').select('session_id, role').eq('user_id', userId),
    supabase.from('study_group_messages').select('id').eq('user_id', userId).limit(100),
  ]);
  fail('load your groups', groups.error);
  fail('load your sessions', sessions.error);
  fail('load your messages', messages.error);
  return {
    groupsJoined: (groups.data ?? []).length,
    groupsCreated: (groups.data ?? []).filter(g => g.role === 'admin').length,
    sessionsJoined: (sessions.data ?? []).filter(s => s.role === 'participant').length,
    sessionsHosted: (sessions.data ?? []).filter(s => s.role === 'host').length,
    messagesSent: (messages.data ?? []).length,
  };
};
