-- Messages submitted through the public Contact page.
CREATE TABLE public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL CHECK (char_length(first_name) BETWEEN 1 AND 100),
  last_name text NOT NULL CHECK (char_length(last_name) BETWEEN 1 AND 100),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 320),
  company text CHECK (company IS NULL OR char_length(company) <= 200),
  subject text NOT NULL DEFAULT 'general'
    CHECK (subject IN ('general', 'sales', 'support', 'partnership', 'feedback', 'meeting')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 5000),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Anyone (signed in or not) may submit a message, but a signed-in user can only
-- attach their own id. Nobody can read messages through the public API except admins.
CREATE POLICY "Anyone can submit a contact message"
  ON public.contact_messages FOR INSERT
  TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

CREATE POLICY "Admins can read contact messages"
  ON public.contact_messages FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));
