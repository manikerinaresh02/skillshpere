-- Hardening flagged by Supabase's security advisor.

-- Functions without a fixed search_path.
ALTER FUNCTION public.update_updated_at() SET search_path = public;
ALTER FUNCTION public.stamp_live_session_status() SET search_path = public;

-- Admin-only policies don't need to run for signed-out visitors (admins are
-- always signed in). This lets has_role be closed to the anon role below.
ALTER POLICY "Admins can read contact messages" ON public.contact_messages TO authenticated;
ALTER POLICY "Admins can manage all roles" ON public.user_roles TO authenticated;

-- Trigger functions and trigger-only helpers: never callable through the API.
-- (Triggers still fire: Postgres doesn't check EXECUTE when firing them.)
REVOKE EXECUTE ON FUNCTION
  public.handle_new_user(),
  public.handle_new_study_group(),
  public.handle_new_live_session(),
  public.check_study_group_capacity(),
  public.check_live_session_capacity(),
  public.announce_group_membership(),
  public.stamp_live_session_status(),
  public.update_updated_at(),
  public.touch_learning_item(),
  public.member_display_name(uuid)
FROM PUBLIC, anon, authenticated;

-- Helpers used inside row-level security policies, which run as the signed-in
-- user: keep them for authenticated users only.
REVOKE EXECUTE ON FUNCTION
  public.has_role(uuid, public.app_role),
  public.is_group_member(uuid, uuid),
  public.is_group_admin(uuid, uuid),
  public.is_session_participant(uuid, uuid)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.has_role(uuid, public.app_role),
  public.is_group_member(uuid, uuid),
  public.is_group_admin(uuid, uuid),
  public.is_session_participant(uuid, uuid)
TO authenticated;
