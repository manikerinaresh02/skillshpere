import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

export type ContactMessage = Tables<'contact_messages'>;

/** Whether the user has the admin role (users can read their own roles). */
export const fetchIsAdmin = async (userId: string): Promise<boolean> => {
  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .eq('role', 'admin')
    .maybeSingle();
  if (error) throw error;
  return !!data;
};

/** Newest first. Only admins get rows back; everyone else gets an empty list. */
export const fetchContactMessages = async (): Promise<ContactMessage[]> => {
  const { data, error } = await supabase
    .from('contact_messages')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw error;
  return data ?? [];
};

export const setMessageHandled = async (id: string, handled: boolean): Promise<string | null> => {
  const handledAt = handled ? new Date().toISOString() : null;
  const { data, error } = await supabase
    .from('contact_messages')
    .update({ handled_at: handledAt })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('The message could not be updated. It may have been deleted.');
  return handledAt;
};

export const deleteContactMessage = async (id: string): Promise<void> => {
  const { data, error } = await supabase.from('contact_messages').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('The message could not be deleted.');
};
