-- Improve profile creation on sign-up:
--  * fill names and avatar from GitHub/Google metadata (full_name, name, avatar_url)
--  * never fail a sign-up because the requested username is already taken;
--    leave it empty instead so the user can pick one on their profile page
--  * treat empty strings as NULL so the unique username constraint isn't hit by ''
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  full_name text := nullif(trim(coalesce(meta->>'full_name', meta->>'name', '')), '');
  wanted_username text := nullif(trim(coalesce(meta->>'username', meta->>'user_name', meta->>'preferred_username', '')), '');
BEGIN
  IF wanted_username IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.profiles WHERE username = wanted_username) THEN
    wanted_username := NULL;
  END IF;

  INSERT INTO public.profiles (id, first_name, last_name, username, job_title, company, experience, interests, avatar)
  VALUES (
    new.id,
    coalesce(nullif(meta->>'first_name', ''), split_part(full_name, ' ', 1)),
    coalesce(nullif(meta->>'last_name', ''), nullif(substr(full_name, length(split_part(full_name, ' ', 1)) + 2), '')),
    wanted_username,
    nullif(meta->>'job_title', ''),
    nullif(meta->>'company', ''),
    nullif(meta->>'experience', ''),
    nullif(meta->>'interests', ''),
    nullif(coalesce(meta->>'avatar_url', meta->>'picture', ''), '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (new.id, 'user')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN new;
END;
$$;
