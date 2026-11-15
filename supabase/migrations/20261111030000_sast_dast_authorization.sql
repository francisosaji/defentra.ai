-- Hard ownership gate: SAST/DAST cannot be inserted by the authenticated client.
-- Service role (createPentestScan) is the only insert path for those types.
DROP POLICY IF EXISTS "Users insert own scans" ON public.scans;
CREATE POLICY "Users insert own scans" ON public.scans
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND target_type <> 'sast'
    AND target_type <> 'dast'
  );

CREATE OR REPLACE FUNCTION public.scan_verify_host(_target_type target_type, _target text)
RETURNS TABLE(vtype text, vvalue text)
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  host text;
  t text := btrim(_target);
BEGIN
  IF _target_type = 'email' OR _target_type = 'sast' THEN
    RETURN;
  END IF;
  IF _target_type = 'ip' THEN
    vtype := 'ip';
    vvalue := btrim(t, '[]');
    RETURN NEXT;
    RETURN;
  END IF;
  IF _target_type = 'network' THEN
    vtype := 'ip';
    vvalue := split_part(split_part(t, '/', 1), '-', 1);
    RETURN NEXT;
    RETURN;
  END IF;
  -- domain / webapp / dast
  host := t;
  IF position('://' in t) > 0 THEN
    host := split_part(substring(t from position('://' in t) + 3), '/', 1);
  END IF;
  host := lower(split_part(host, ':', 1));
  host := btrim(host, '.');
  IF host ~ '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' OR position(':' in host) > 0 THEN
    vtype := 'ip';
    vvalue := host;
  ELSE
    vtype := 'domain';
    vvalue := host;
  END IF;
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_scan_ownership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
  rec record;
  v_at timestamptz;
BEGIN
  IF NEW.target_type = 'email' THEN
    RETURN NEW;
  END IF;

  IF NEW.target_type = 'sast' THEN
    IF NEW.attestation_id IS NULL THEN
      RAISE EXCEPTION 'SAST_ATTESTATION_REQUIRED';
    END IF;
    RETURN NEW;
  END IF;

  FOR rec IN SELECT * FROM public.scan_verify_host(NEW.target_type, NEW.target)
  LOOP
    SELECT verified_at INTO v_at
    FROM public.target_verifications
    WHERE user_id = NEW.user_id
      AND target_type = rec.vtype
      AND target = rec.vvalue
    LIMIT 1;
    IF v_at IS NULL THEN
      RAISE EXCEPTION 'TARGET_NOT_VERIFIED';
    END IF;
    IF NEW.target_type = 'dast' AND v_at < (now() - interval '90 days') THEN
      RAISE EXCEPTION 'VERIFICATION_EXPIRED';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_scan_ownership ON public.scans;
CREATE TRIGGER trg_enforce_scan_ownership
  BEFORE INSERT ON public.scans
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_scan_ownership();

ALTER TABLE public.findings
  DROP CONSTRAINT IF EXISTS findings_finding_status_check;
ALTER TABLE public.findings
  ADD CONSTRAINT findings_finding_status_check
  CHECK (finding_status IN ('open', 'false_positive', 'accepted_risk'));
