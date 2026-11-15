-- 1. Add IP/user-agent tracking to scans
ALTER TABLE public.scans
  ADD COLUMN IF NOT EXISTS ip_address text,
  ADD COLUMN IF NOT EXISTS user_agent text;

-- 2. Abuse reports table
CREATE TABLE IF NOT EXISTS public.abuse_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  reporter_name text NOT NULL,
  reporter_email text NOT NULL,
  reporter_organization text,
  suspected_ip text,
  target_affected text NOT NULL,
  incident_date timestamptz,
  description text NOT NULL,
  evidence_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  ip_address text,
  user_agent text,
  status text NOT NULL DEFAULT 'new',
  admin_notes text
);

ALTER TABLE public.abuse_reports ENABLE ROW LEVEL SECURITY;

-- Anyone can submit a report (including anonymous visitors)
DROP POLICY IF EXISTS "Anyone can submit abuse reports" ON public.abuse_reports;
CREATE POLICY "Anyone can submit abuse reports"
  ON public.abuse_reports FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Only admins can view
DROP POLICY IF EXISTS "Admins view abuse reports" ON public.abuse_reports;
CREATE POLICY "Admins view abuse reports"
  ON public.abuse_reports FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Only admins can update / delete
DROP POLICY IF EXISTS "Admins update abuse reports" ON public.abuse_reports;
CREATE POLICY "Admins update abuse reports"
  ON public.abuse_reports FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins delete abuse reports" ON public.abuse_reports;
CREATE POLICY "Admins delete abuse reports"
  ON public.abuse_reports FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_abuse_reports_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS trg_abuse_reports_updated_at ON public.abuse_reports;
CREATE TRIGGER trg_abuse_reports_updated_at
  BEFORE UPDATE ON public.abuse_reports
  FOR EACH ROW EXECUTE FUNCTION public.touch_abuse_reports_updated_at();

CREATE INDEX IF NOT EXISTS idx_abuse_reports_created ON public.abuse_reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_abuse_reports_status ON public.abuse_reports(status);
CREATE INDEX IF NOT EXISTS idx_scans_ip ON public.scans(ip_address);
