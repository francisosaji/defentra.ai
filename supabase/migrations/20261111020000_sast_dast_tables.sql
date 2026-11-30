CREATE TABLE IF NOT EXISTS public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read platform settings" ON public.platform_settings;
CREATE POLICY "Admins read platform settings" ON public.platform_settings
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.platform_settings TO authenticated;
GRANT ALL ON public.platform_settings TO service_role;

INSERT INTO public.platform_settings (key, value) VALUES
  ('dast_active_enabled', 'true'::jsonb),
  ('sast_credits', '15'::jsonb),
  ('dast_baseline_credits', '20'::jsonb),
  ('dast_active_credits', '40'::jsonb),
  ('dast_rps', '5'::jsonb),
  ('sast_dast_max_concurrent_per_user', '1'::jsonb),
  ('job_timeout_minutes', '30'::jsonb),
  ('sast_zip_max_mb', '25'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.scan_attestations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  scan_id uuid,
  kind text NOT NULL CHECK (kind IN ('sast_code_ownership', 'dast_ownership_reconfirm', 'dast_active_ack')),
  target text NOT NULL,
  statement text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_scan_attestations_user ON public.scan_attestations(user_id, created_at DESC);
ALTER TABLE public.scan_attestations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own attestations" ON public.scan_attestations
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
GRANT SELECT, INSERT ON public.scan_attestations TO authenticated;
GRANT ALL ON public.scan_attestations TO service_role;

CREATE TABLE IF NOT EXISTS public.pentest_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  scan_id uuid,
  target text NOT NULL,
  target_type text NOT NULL,
  attestation_id uuid,
  event text NOT NULL,
  findings_count integer,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pentest_audit_user ON public.pentest_audit_log(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pentest_audit_target ON public.pentest_audit_log(target, created_at DESC);
ALTER TABLE public.pentest_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view pentest audit" ON public.pentest_audit_log
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.pentest_audit_log TO authenticated;
GRANT ALL ON public.pentest_audit_log TO service_role;

CREATE TABLE IF NOT EXISTS public.sast_workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid UNIQUE,
  user_id uuid NOT NULL,
  disk_path text NOT NULL,
  source_kind text NOT NULL CHECK (source_kind IN ('zip', 'git', 'github')),
  delete_after timestamptz NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sast_workspaces ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.sast_workspaces TO service_role;

CREATE TABLE IF NOT EXISTS public.github_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  token_ciphertext text NOT NULL,
  token_nonce text NOT NULL,
  github_login text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.github_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own github connection" ON public.github_connections
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
GRANT SELECT, DELETE ON public.github_connections TO authenticated;
GRANT ALL ON public.github_connections TO service_role;

CREATE TABLE IF NOT EXISTS public.verification_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  target text NOT NULL,
  success boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_verification_attempts_target ON public.verification_attempts(target, created_at DESC);
ALTER TABLE public.verification_attempts ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.verification_attempts TO service_role;

CREATE TABLE IF NOT EXISTS public.platform_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  body text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
ALTER TABLE public.platform_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view alerts" ON public.platform_alerts
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.platform_alerts TO authenticated;
GRANT ALL ON public.platform_alerts TO service_role;

ALTER TABLE public.scans
  ADD COLUMN IF NOT EXISTS stop_requested_at timestamptz,
  ADD COLUMN IF NOT EXISTS attestation_id uuid,
  ADD COLUMN IF NOT EXISTS timeout_at timestamptz,
  ADD COLUMN IF NOT EXISTS worker_lock text;

ALTER TABLE public.findings
  ADD COLUMN IF NOT EXISTS engine_name text,
  ADD COLUMN IF NOT EXISTS rule_id text,
  ADD COLUMN IF NOT EXISTS cwe_id text,
  ADD COLUMN IF NOT EXISTS owasp_category text,
  ADD COLUMN IF NOT EXISTS cvss_vector text,
  ADD COLUMN IF NOT EXISTS cvss_score numeric,
  ADD COLUMN IF NOT EXISTS location jsonb,
  ADD COLUMN IF NOT EXISTS finding_status text NOT NULL DEFAULT 'open',
  ADD COLUMN IF NOT EXISTS fingerprint text,
  ADD COLUMN IF NOT EXISTS source_engines text[];

CREATE INDEX IF NOT EXISTS idx_findings_fingerprint ON public.findings(scan_id, fingerprint);

CREATE OR REPLACE FUNCTION public.setting_int(_key text, _default integer)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path TO public
AS $$
  SELECT COALESCE(
    NULLIF((SELECT value #>> '{}' FROM public.platform_settings WHERE key = _key), '')::integer,
    _default
  );
$$;

CREATE OR REPLACE FUNCTION public.scan_cost(_target_type target_type, _depth scan_depth)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path TO public
AS $$
  SELECT CASE _target_type
    WHEN 'network' THEN CASE _depth WHEN 'quick' THEN 5 WHEN 'standard' THEN 15 WHEN 'deep' THEN 50 END
    WHEN 'email'   THEN CASE _depth WHEN 'quick' THEN 1 WHEN 'standard' THEN 2  WHEN 'deep' THEN 5  END
    WHEN 'sast'    THEN public.setting_int('sast_credits', 15)
    WHEN 'dast'    THEN CASE _depth
      WHEN 'quick' THEN public.setting_int('dast_baseline_credits', 20)
      ELSE public.setting_int('dast_active_credits', 40)
    END
    ELSE CASE _depth WHEN 'quick' THEN 1 WHEN 'standard' THEN 3 WHEN 'deep' THEN 10 END
  END;
$$;
