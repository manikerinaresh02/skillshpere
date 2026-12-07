-- Study groups, live sessions and achievements, stored in Supabase with
-- Realtime turned on so changes appear for everyone without reloading.

-- ---------------------------------------------------------------------------
-- Study groups
-- ---------------------------------------------------------------------------

CREATE TABLE public.study_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 3 AND 80),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 10 AND 1000),
  category text NOT NULL CHECK (category IN (
    'Frontend Development', 'Backend Development', 'Data Science', 'Cloud Computing', 'Mobile Development', 'Other'
  )),
  max_members integer NOT NULL DEFAULT 10 CHECK (max_members BETWEEN 2 AND 50),
  tags text[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 10),
  meeting_schedule text CHECK (meeting_schedule IS NULL OR char_length(meeting_schedule) <= 120),
  next_meeting timestamptz,
  creator_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.study_group_members (
  group_id uuid NOT NULL REFERENCES public.study_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'moderator', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX study_group_members_user_idx ON public.study_group_members (user_id);

CREATE TABLE public.study_group_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.study_groups(id) ON DELETE CASCADE,
  user_id uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'file', 'system')),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  file_path text,
  file_name text CHECK (file_name IS NULL OR char_length(file_name) <= 255),
  file_type text,
  file_size integer CHECK (file_size IS NULL OR file_size BETWEEN 0 AND 10485760),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'file') = (file_path IS NOT NULL))
);
CREATE INDEX study_group_messages_group_idx ON public.study_group_messages (group_id, created_at);

-- Membership check that does not go through RLS (policies on the members
-- table would otherwise refer to themselves).
CREATE OR REPLACE FUNCTION public.is_group_member(_group_id uuid, _user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.study_group_members WHERE group_id = _group_id AND user_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.is_group_admin(_group_id uuid, _user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.study_group_members
    WHERE group_id = _group_id AND user_id = _user_id AND role IN ('admin', 'moderator')
  )
$$;

CREATE OR REPLACE FUNCTION public.member_display_name(_user_id uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT COALESCE(NULLIF(btrim(concat_ws(' ', first_name, last_name)), ''), username)
     FROM public.profiles WHERE id = _user_id),
    'A member'
  )
$$;

-- The creator becomes the group's admin, with a welcome message.
CREATE OR REPLACE FUNCTION public.handle_new_study_group()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.study_group_members (group_id, user_id, role) VALUES (NEW.id, NEW.creator_id, 'admin');
  INSERT INTO public.study_group_messages (group_id, user_id, kind, body)
  VALUES (NEW.id, NULL, 'system', 'Welcome to ' || NEW.name || '!');
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_study_group_created
  AFTER INSERT ON public.study_groups
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_study_group();

CREATE TRIGGER study_groups_updated_at
  BEFORE UPDATE ON public.study_groups
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Joining: refuse a full group (the group row is locked so two people can't
-- take the last place at once), and post a "joined" message.
CREATE OR REPLACE FUNCTION public.check_study_group_capacity()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _max integer;
  _count integer;
BEGIN
  SELECT max_members INTO _max FROM public.study_groups WHERE id = NEW.group_id FOR UPDATE;
  SELECT count(*) INTO _count FROM public.study_group_members WHERE group_id = NEW.group_id;
  IF _count >= _max THEN
    RAISE EXCEPTION 'This group is full.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER study_group_capacity
  BEFORE INSERT ON public.study_group_members
  FOR EACH ROW EXECUTE FUNCTION public.check_study_group_capacity();

CREATE OR REPLACE FUNCTION public.announce_group_membership()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.role <> 'admin' THEN
    INSERT INTO public.study_group_messages (group_id, user_id, kind, body)
    VALUES (NEW.group_id, NULL, 'system', public.member_display_name(NEW.user_id) || ' joined the group');
  ELSIF TG_OP = 'DELETE' AND EXISTS (SELECT 1 FROM public.study_groups WHERE id = OLD.group_id) THEN
    INSERT INTO public.study_group_messages (group_id, user_id, kind, body)
    VALUES (OLD.group_id, NULL, 'system', public.member_display_name(OLD.user_id) || ' left the group');
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER study_group_membership_announce
  AFTER INSERT OR DELETE ON public.study_group_members
  FOR EACH ROW EXECUTE FUNCTION public.announce_group_membership();

ALTER TABLE public.study_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_group_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users can browse study groups"
  ON public.study_groups FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can create study groups"
  ON public.study_groups FOR INSERT TO authenticated WITH CHECK (creator_id = auth.uid());
CREATE POLICY "Group admins can edit their group"
  ON public.study_groups FOR UPDATE TO authenticated
  USING (public.is_group_admin(id)) WITH CHECK (public.is_group_admin(id));
CREATE POLICY "Creators can delete their group"
  ON public.study_groups FOR DELETE TO authenticated USING (creator_id = auth.uid());

CREATE POLICY "Signed-in users can see group members"
  ON public.study_group_members FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can join groups as members"
  ON public.study_group_members FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND role = 'member');
CREATE POLICY "Members can leave, admins can remove members"
  ON public.study_group_members FOR DELETE TO authenticated
  USING (
    (user_id = auth.uid() AND NOT EXISTS (
      SELECT 1 FROM public.study_groups g WHERE g.id = group_id AND g.creator_id = auth.uid()
    ))
    OR (public.is_group_admin(group_id) AND role <> 'admin')
  );

CREATE POLICY "Members can read group messages"
  ON public.study_group_messages FOR SELECT TO authenticated USING (public.is_group_member(group_id));
CREATE POLICY "Members can post messages"
  ON public.study_group_messages FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND kind IN ('text', 'file') AND public.is_group_member(group_id)
    AND (file_path IS NULL OR file_path LIKE group_id::text || '/%')
  );
CREATE POLICY "Authors can delete their messages"
  ON public.study_group_messages FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Files shared in group chats: private bucket, readable by group members.
-- Objects are stored as <group id>/<user id>/<file name>.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('group-files', 'group-files', false, 10485760)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Group members can read group files"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'group-files' AND public.is_group_member(((storage.foldername(name))[1])::uuid));
CREATE POLICY "Group members can upload group files"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'group-files'
    AND public.is_group_member(((storage.foldername(name))[1])::uuid)
    AND (storage.foldername(name))[2] = auth.uid()::text
  );
CREATE POLICY "Uploaders can delete their group files"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'group-files' AND (storage.foldername(name))[2] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Live sessions
-- ---------------------------------------------------------------------------

CREATE TABLE public.live_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 120),
  topic text NOT NULL CHECK (char_length(btrim(topic)) BETWEEN 3 AND 1000),
  session_type text NOT NULL DEFAULT 'workshop' CHECK (session_type IN ('workshop', 'coding', 'discussion', 'review')),
  host_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  start_time timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 60 CHECK (duration_minutes BETWEEN 15 AND 180),
  max_participants integer NOT NULL DEFAULT 20 CHECK (max_participants BETWEEN 2 AND 50),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'ended', 'cancelled')),
  tags text[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 10),
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX live_sessions_start_idx ON public.live_sessions (start_time);

CREATE TABLE public.live_session_participants (
  session_id uuid NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'participant' CHECK (role IN ('host', 'participant')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, user_id)
);
CREATE INDEX live_session_participants_user_idx ON public.live_session_participants (user_id);

CREATE TABLE public.live_session_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX live_session_messages_session_idx ON public.live_session_messages (session_id, created_at);

CREATE OR REPLACE FUNCTION public.is_session_participant(_session_id uuid, _user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.live_session_participants WHERE session_id = _session_id AND user_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.handle_new_live_session()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.live_session_participants (session_id, user_id, role) VALUES (NEW.id, NEW.host_id, 'host');
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_live_session_created
  AFTER INSERT ON public.live_sessions
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_live_session();

-- Status changes stamp the time; a finished session can't be reopened.
CREATE OR REPLACE FUNCTION public.stamp_live_session_status()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status IN ('ended', 'cancelled') AND NEW.status <> OLD.status THEN
    RAISE EXCEPTION 'This session has already finished.' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.status = 'live' AND OLD.status <> 'live' THEN NEW.started_at := now(); END IF;
  IF NEW.status IN ('ended', 'cancelled') AND OLD.status NOT IN ('ended', 'cancelled') THEN NEW.ended_at := now(); END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER live_session_status
  BEFORE UPDATE ON public.live_sessions
  FOR EACH ROW EXECUTE FUNCTION public.stamp_live_session_status();

CREATE OR REPLACE FUNCTION public.check_live_session_capacity()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _max integer;
  _status text;
  _count integer;
BEGIN
  SELECT max_participants, status INTO _max, _status FROM public.live_sessions WHERE id = NEW.session_id FOR UPDATE;
  IF _status IN ('ended', 'cancelled') THEN
    RAISE EXCEPTION 'This session has already finished.' USING ERRCODE = 'check_violation';
  END IF;
  SELECT count(*) INTO _count FROM public.live_session_participants WHERE session_id = NEW.session_id;
  IF _count >= _max THEN
    RAISE EXCEPTION 'This session is full.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER live_session_capacity
  BEFORE INSERT ON public.live_session_participants
  FOR EACH ROW EXECUTE FUNCTION public.check_live_session_capacity();

ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_session_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_session_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users can browse live sessions"
  ON public.live_sessions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can host live sessions"
  ON public.live_sessions FOR INSERT TO authenticated WITH CHECK (host_id = auth.uid() AND status = 'scheduled');
CREATE POLICY "Hosts can update their sessions"
  ON public.live_sessions FOR UPDATE TO authenticated USING (host_id = auth.uid()) WITH CHECK (host_id = auth.uid());
CREATE POLICY "Hosts can delete their sessions"
  ON public.live_sessions FOR DELETE TO authenticated USING (host_id = auth.uid());

CREATE POLICY "Signed-in users can see participants"
  ON public.live_session_participants FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can register for sessions"
  ON public.live_session_participants FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND role = 'participant');
CREATE POLICY "Participants can leave sessions"
  ON public.live_session_participants FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND role = 'participant');

CREATE POLICY "Participants can read session chat"
  ON public.live_session_messages FOR SELECT TO authenticated USING (public.is_session_participant(session_id));
CREATE POLICY "Participants can chat in live sessions"
  ON public.live_session_messages FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND public.is_session_participant(session_id)
    AND EXISTS (SELECT 1 FROM public.live_sessions s WHERE s.id = session_id AND s.status = 'live')
  );

-- ---------------------------------------------------------------------------
-- Achievements: the definitions live in the app; unlocks are stored here.
-- ---------------------------------------------------------------------------

CREATE TABLE public.user_achievements (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_id text NOT NULL CHECK (achievement_id ~ '^[a-z0-9-]{1,60}$'),
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can see their achievements"
  ON public.user_achievements FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can record their achievements"
  ON public.user_achievements FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Realtime: stream changes on these tables to signed-in clients (RLS applies).
-- ---------------------------------------------------------------------------

-- Deletes carry the whole key, so clients know which group/session changed.
ALTER TABLE public.study_group_members REPLICA IDENTITY FULL;
ALTER TABLE public.live_session_participants REPLICA IDENTITY FULL;

DO $$
DECLARE
  _table text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
  FOREACH _table IN ARRAY ARRAY[
    'profiles',
    'study_groups', 'study_group_members', 'study_group_messages',
    'live_sessions', 'live_session_participants', 'live_session_messages',
    'user_learning_items', 'learning_activity', 'skill_assessment_results', 'user_achievements'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = _table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', _table);
    END IF;
  END LOOP;
END;
$$;
