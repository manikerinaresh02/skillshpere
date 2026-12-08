-- Lets a signed-in user delete their own account.
--
-- Deleting the auth user removes everything linked to it: profile, roles,
-- learning data, assessment results, achievements, group memberships, groups
-- they created and sessions they host (all ON DELETE CASCADE). Their chat
-- messages in other people's groups stay, shown without a name (SET NULL), and
-- contact messages they sent stay for the admins (SET NULL).
--
-- Uploaded files are removed by the app through the Storage API first, because
-- Supabase does not allow deleting storage objects with SQL.

CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'You need to be signed in to delete your account.' USING ERRCODE = '42501';
  END IF;

  DELETE FROM auth.users WHERE id = _uid;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
