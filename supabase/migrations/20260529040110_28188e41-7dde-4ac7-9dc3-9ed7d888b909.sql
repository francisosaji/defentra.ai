
-- Track which targets each user has proven ownership of before they can scan them.
CREATE TABLE public.target_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  target_type text NOT NULL CHECK (target_type IN ('domain','ip')),
  target text NOT NULL,
  token text NOT NULL DEFAULT encode(extensions.gen_random_bytes(18), 'hex'),
  method text,
  verified_at timestamptz,
  last_checked_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, target_type, target)
);

CREATE INDEX idx_target_verifications_user ON public.target_verifications(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.target_verifications TO authenticated;
GRANT ALL ON public.target_verifications TO service_role;

ALTER TABLE public.target_verifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own verifications"
  ON public.target_verifications FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own verifications"
  ON public.target_verifications FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own verifications"
  ON public.target_verifications FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users delete own verifications"
  ON public.target_verifications FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
