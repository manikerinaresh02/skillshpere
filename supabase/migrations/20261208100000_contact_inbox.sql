-- Admin inbox for contact messages: admins can mark messages as handled and
-- delete them. Everyone else still can't read, change or delete messages.

ALTER TABLE public.contact_messages
  ADD COLUMN IF NOT EXISTS handled_at timestamptz;

CREATE INDEX IF NOT EXISTS contact_messages_created_at_idx
  ON public.contact_messages (created_at DESC);

DROP POLICY IF EXISTS "Admins can update contact messages" ON public.contact_messages;
CREATE POLICY "Admins can update contact messages"
  ON public.contact_messages FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins can delete contact messages" ON public.contact_messages;
CREATE POLICY "Admins can delete contact messages"
  ON public.contact_messages FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Admins may only change the "handled" mark, never the message itself.
REVOKE UPDATE ON public.contact_messages FROM anon, authenticated;
GRANT UPDATE (handled_at) ON public.contact_messages TO authenticated;
GRANT DELETE ON public.contact_messages TO authenticated;
