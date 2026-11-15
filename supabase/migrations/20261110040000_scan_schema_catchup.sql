-- Catch-up for live DB: scan columns, target types, credit deduction, ownership verification.
-- Run ALTER TYPE ADD VALUE in its own statement batch before this file if needed.

ALTER TABLE public.scans
  ADD COLUMN IF NOT EXISTS compliance_framework text,
  ADD COLUMN IF NOT EXISTS ip_address text,
  ADD COLUMN IF NOT EXISTS user_agent text;

CREATE OR REPLACE FUNCTION public.scan_cost(_target_type target_type, _depth scan_depth)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO public
AS $$
  SELECT CASE _target_type
    WHEN 'network' THEN CASE _depth WHEN 'quick' THEN 5 WHEN 'standard' THEN 15 WHEN 'deep' THEN 50 END
    WHEN 'email'   THEN CASE _depth WHEN 'quick' THEN 1 WHEN 'standard' THEN 2  WHEN 'deep' THEN 5  END
    ELSE                CASE _depth WHEN 'quick' THEN 1 WHEN 'standard' THEN 3  WHEN 'deep' THEN 10 END
  END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_scan_credits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
  _cost integer;
  _balance integer;
BEGIN
  _cost := public.scan_cost(NEW.target_type, NEW.depth);
  SELECT balance INTO _balance FROM public.user_credits WHERE user_id = NEW.user_id FOR UPDATE;
  IF _balance IS NULL OR _balance < _cost THEN
    RAISE EXCEPTION 'INSUFFICIENT_CREDITS: You need % credits but have %.', _cost, COALESCE(_balance, 0)
      USING ERRCODE = 'check_violation';
  END IF;
  INSERT INTO public.credit_transactions (user_id, delta, reason, scan_id, notes)
  VALUES (NEW.user_id, -_cost, 'scan_deduction', NEW.id, 'Scan ' || NEW.target_type || ' / ' || NEW.depth);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_scan_credits ON public.scans;
CREATE TRIGGER trg_enforce_scan_credits
BEFORE INSERT ON public.scans
FOR EACH ROW EXECUTE FUNCTION public.enforce_scan_credits();

CREATE TABLE IF NOT EXISTS public.target_verifications (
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

CREATE INDEX IF NOT EXISTS idx_target_verifications_user ON public.target_verifications(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.target_verifications TO authenticated;
GRANT ALL ON public.target_verifications TO service_role;
ALTER TABLE public.target_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own verifications" ON public.target_verifications;
CREATE POLICY "Users view own verifications"
  ON public.target_verifications FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users insert own verifications" ON public.target_verifications;
CREATE POLICY "Users insert own verifications"
  ON public.target_verifications FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users update own verifications" ON public.target_verifications;
CREATE POLICY "Users update own verifications"
  ON public.target_verifications FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users delete own verifications" ON public.target_verifications;
CREATE POLICY "Users delete own verifications"
  ON public.target_verifications FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';
