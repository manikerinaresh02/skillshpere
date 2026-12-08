import { supabase } from '@/integrations/supabase/client';

const AVATARS_BUCKET = 'avatars';
const GROUP_FILES_BUCKET = 'group-files';

const removeFiles = async (bucket: string, paths: string[]) => {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(bucket).remove(paths);
  // Not fatal: the account is still deleted; leftover files can't be reached.
  if (error) console.error(`Could not remove files from ${bucket}:`, error);
};

/**
 * Deletes the signed-in user's account and everything linked to it.
 *
 * Files are removed first through the Storage API (SQL can't delete them):
 * the user's profile pictures, files they shared in groups, and every file in
 * the groups they created, since those groups are deleted with the account.
 */
export const deleteMyAccount = async (userId: string) => {
  const { data: avatars } = await supabase.storage.from(AVATARS_BUCKET).list(userId, { limit: 1000 });
  await removeFiles(AVATARS_BUCKET, (avatars ?? []).map(file => `${userId}/${file.name}`));

  const { data: ownGroups } = await supabase.from('study_groups').select('id').eq('creator_id', userId);
  const groupIds = (ownGroups ?? []).map(group => group.id);

  const { data: ownFiles } = await supabase
    .from('study_group_messages')
    .select('file_path')
    .eq('user_id', userId)
    .not('file_path', 'is', null);
  const { data: groupFiles } = groupIds.length > 0
    ? await supabase.from('study_group_messages').select('file_path').in('group_id', groupIds).not('file_path', 'is', null)
    : { data: [] as { file_path: string | null }[] };

  const paths = new Set(
    [...(ownFiles ?? []), ...(groupFiles ?? [])].map(row => row.file_path).filter((p): p is string => !!p),
  );
  await removeFiles(GROUP_FILES_BUCKET, [...paths]);

  const { error } = await supabase.rpc('delete_my_account');
  if (error) {
    throw new Error(
      error.message.includes('delete_my_account')
        ? 'Account deletion is not set up yet. Please contact us and we will delete your account.'
        : `Your account could not be deleted: ${error.message}`,
    );
  }
};
