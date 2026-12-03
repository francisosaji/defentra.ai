ALTER TABLE public.findings DROP CONSTRAINT IF EXISTS findings_finding_status_check;
ALTER TABLE public.findings ADD CONSTRAINT findings_finding_status_check
  CHECK (finding_status IN ('open', 'fixed', 'false_positive', 'accepted_risk'));
