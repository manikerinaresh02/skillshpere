-- Deleting a study group removes its messages (cascade) but storage files are
-- separate, and only each uploader could delete their own. Let the group's
-- admins delete any of its files, so the app can clean them up first.
CREATE POLICY "Group admins can delete group files"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'group-files' AND public.is_group_admin(((storage.foldername(name))[1])::uuid));
