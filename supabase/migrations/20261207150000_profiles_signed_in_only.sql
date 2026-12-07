-- Profiles (names, bio, company, interests, settings) were readable by anyone
-- with the public key, signed in or not. Only signed-in users need to see
-- other people's profiles (study groups, live sessions), so limit it to them.
ALTER POLICY "Users can view all profiles" ON public.profiles TO authenticated;
ALTER POLICY "Users can insert own profile" ON public.profiles TO authenticated;
ALTER POLICY "Users can update own profile" ON public.profiles TO authenticated;
