-- ===== 20260428001808_92794ba2-79c9-4ad6-a3ec-5a55d5e53377.sql =====

-- Roles enum + table (separate from profiles for security)
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Users can view own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  company TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users insert own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- Auto-create profile + default user role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Scans
CREATE TYPE public.scan_status AS ENUM ('pending', 'running', 'completed', 'failed');
CREATE TYPE public.target_type AS ENUM ('ip', 'domain', 'webapp');
CREATE TYPE public.scan_depth AS ENUM ('quick', 'standard', 'deep');
CREATE TYPE public.severity AS ENUM ('critical', 'high', 'medium', 'low', 'info');

CREATE TABLE public.scans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target TEXT NOT NULL,
  target_type target_type NOT NULL,
  depth scan_depth NOT NULL DEFAULT 'standard',
  status scan_status NOT NULL DEFAULT 'pending',
  risk_score INTEGER,
  summary TEXT,
  notes TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

ALTER TABLE public.scans ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_scans_user_created ON public.scans(user_id, created_at DESC);

CREATE POLICY "Users view own scans" ON public.scans
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own scans" ON public.scans
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own scans" ON public.scans
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own scans" ON public.scans
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Findings
CREATE TABLE public.findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id UUID NOT NULL REFERENCES public.scans(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  severity severity NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  affected_component TEXT,
  mitigation_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_tools JSONB NOT NULL DEFAULT '[]'::jsonb,
  refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.findings ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_findings_scan ON public.findings(scan_id);

CREATE POLICY "Users view own findings" ON public.findings
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own findings" ON public.findings
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own findings" ON public.findings
  FOR DELETE TO authenticated USING (auth.uid() = user_id);


-- ===== 20260428001827_90b253a2-3e47-4a36-b664-0231b8f3a368.sql =====

REVOKE EXECUTE ON FUNCTION public.has_role(UUID, app_role) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;


-- ===== 20260428004923_bcabb906-2176-45de-9617-84e4e1cfe3a9.sql =====

-- 1. Add full_name to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name text;

-- 2. Credit packages catalog (public read)
CREATE TABLE public.credit_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  credits integer NOT NULL CHECK (credits > 0),
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  currency text NOT NULL DEFAULT 'USD',
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.credit_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Packages are viewable by everyone"
  ON public.credit_packages FOR SELECT
  USING (active = true);

-- 3. User credit balances
CREATE TABLE public.user_credits (
  user_id uuid PRIMARY KEY,
  balance integer NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.user_credits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own credits"
  ON public.user_credits FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- 4. Credit transactions ledger
CREATE TYPE public.credit_tx_reason AS ENUM ('purchase','scan_deduction','refund','grant','adjustment');
CREATE TYPE public.payment_provider AS ENUM ('stripe','paypal','venmo','manual');
CREATE TYPE public.payment_status AS ENUM ('pending','succeeded','failed','refunded');

CREATE TABLE public.credit_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  delta integer NOT NULL,
  reason public.credit_tx_reason NOT NULL,
  scan_id uuid,
  package_id uuid REFERENCES public.credit_packages(id),
  payment_provider public.payment_provider,
  payment_status public.payment_status,
  payment_reference text,
  amount_cents integer,
  currency text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_credit_tx_user ON public.credit_transactions(user_id, created_at DESC);
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own transactions"
  ON public.credit_transactions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Users insert own transactions"
  ON public.credit_transactions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- 5. Login events (audit log)
CREATE TABLE public.login_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  provider text NOT NULL DEFAULT 'email',
  ip_address text,
  user_agent text,
  email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_login_events_user ON public.login_events(user_id, created_at DESC);
ALTER TABLE public.login_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own login events"
  ON public.login_events FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Users insert own login events"
  ON public.login_events FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- 6. Update handle_new_user to capture full_name and seed credits
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name, full_name)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'display_name',
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    ),
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      NEW.raw_user_meta_data->>'display_name'
    )
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  INSERT INTO public.user_credits (user_id, balance) VALUES (NEW.id, 25);
  RETURN NEW;
END;
$function$;

-- Ensure trigger exists on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 7. Trigger to keep user_credits.balance in sync with credit_transactions
CREATE OR REPLACE FUNCTION public.apply_credit_transaction()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.user_credits (user_id, balance, updated_at)
  VALUES (NEW.user_id, GREATEST(NEW.delta, 0), now())
  ON CONFLICT (user_id) DO UPDATE
    SET balance = GREATEST(public.user_credits.balance + NEW.delta, 0),
        updated_at = now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_apply_credit_tx
  AFTER INSERT ON public.credit_transactions
  FOR EACH ROW EXECUTE FUNCTION public.apply_credit_transaction();

-- 8. Seed default packages
INSERT INTO public.credit_packages (name, description, credits, price_cents, currency, sort_order)
VALUES
  ('Starter', 'Great for occasional scans', 100, 1000, 'USD', 1),
  ('Pro', 'Best value for regular users', 500, 4000, 'USD', 2),
  ('Business', 'For teams running deep scans often', 2000, 12000, 'USD', 3);


-- ===== 20260428010340_49f0ecf1-676b-4fa9-8eed-9aa15043d73a.sql =====
-- Add 'network' to the target_type enum
ALTER TYPE public.target_type ADD VALUE IF NOT EXISTS 'network';

-- Add compliance framework column on scans (nullable)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'scans' AND column_name = 'compliance_framework'
  ) THEN
    ALTER TABLE public.scans ADD COLUMN compliance_framework text;
  END IF;
END $$;

-- ===== 20260428011148_dff71e8a-52b4-4c43-9620-890a07e62257.sql =====
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name, full_name)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'display_name',
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    ),
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      NEW.raw_user_meta_data->>'display_name'
    )
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  INSERT INTO public.user_credits (user_id, balance) VALUES (NEW.id, 5);
  RETURN NEW;
END;
$function$;

-- ===== 20260428014140_9fb96dc5-d6b4-4a00-a1f8-733b0fc6db67.sql =====
ALTER TYPE public.target_type ADD VALUE IF NOT EXISTS 'email';

-- ===== 20260428033006_6c032848-5bb4-4036-a958-5747ce5a8ff8.sql =====

-- Update default new-user grant to 10 credits
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name, full_name)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'display_name',
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    ),
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      NEW.raw_user_meta_data->>'display_name'
    )
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  INSERT INTO public.user_credits (user_id, balance) VALUES (NEW.id, 10);
  RETURN NEW;
END;
$function$;

-- Backfill existing users who still have the old default of 5 (and never spent)
UPDATE public.user_credits SET balance = 10 WHERE balance = 5;

-- Compute cost for a scan
CREATE OR REPLACE FUNCTION public.scan_cost(_target_type target_type, _depth scan_depth)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE _target_type
    WHEN 'network' THEN CASE _depth WHEN 'quick' THEN 5 WHEN 'standard' THEN 15 WHEN 'deep' THEN 50 END
    WHEN 'email'   THEN CASE _depth WHEN 'quick' THEN 1 WHEN 'standard' THEN 2  WHEN 'deep' THEN 5  END
    ELSE                CASE _depth WHEN 'quick' THEN 1 WHEN 'standard' THEN 3  WHEN 'deep' THEN 10 END
  END;
$$;

-- Enforce credit balance at scan creation and deduct atomically
CREATE OR REPLACE FUNCTION public.enforce_scan_credits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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

  -- Record deduction (trigger apply_credit_transaction will update user_credits)
  INSERT INTO public.credit_transactions (user_id, delta, reason, scan_id, notes)
  VALUES (NEW.user_id, -_cost, 'scan_deduction', NEW.id, 'Scan ' || NEW.target_type || ' / ' || NEW.depth);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_scan_credits ON public.scans;
CREATE TRIGGER trg_enforce_scan_credits
BEFORE INSERT ON public.scans
FOR EACH ROW EXECUTE FUNCTION public.enforce_scan_credits();

-- Ensure apply_credit_transaction trigger exists on credit_transactions
DROP TRIGGER IF EXISTS trg_apply_credit_transaction ON public.credit_transactions;
CREATE TRIGGER trg_apply_credit_transaction
AFTER INSERT ON public.credit_transactions
FOR EACH ROW EXECUTE FUNCTION public.apply_credit_transaction();


-- ===== 20260428034710_5931eeea-8e17-442d-8cff-4648c3c1232f.sql =====
-- Lock down SECURITY DEFINER helper functions: revoke EXECUTE from PUBLIC and authenticated.
-- These functions are used by RLS policies and triggers, which run with the function owner's
-- privileges regardless of the caller's EXECUTE grants.

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.scan_cost(target_type, scan_depth) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_scan_credits() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.apply_credit_transaction() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Re-assert search_path on every SECURITY DEFINER function defensively.
ALTER FUNCTION public.has_role(uuid, app_role) SET search_path = public;
ALTER FUNCTION public.scan_cost(target_type, scan_depth) SET search_path = public;
ALTER FUNCTION public.enforce_scan_credits() SET search_path = public;
ALTER FUNCTION public.apply_credit_transaction() SET search_path = public;
ALTER FUNCTION public.handle_new_user() SET search_path = public;

-- ===== 20260428040403_0410686e-2de6-48ac-8e7b-0fda703b378e.sql =====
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


-- ===== 20260529011829_5e10d249-f1f3-4748-878a-75e0d0fb6497.sql =====

-- 1) Grant admin role to donfrancis89@gmail.com (if user exists)
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role FROM auth.users WHERE email = 'donfrancis89@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

-- 2) Admin oversight RLS policies (additive; non-admins unaffected)
CREATE POLICY "Admins view all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update all profiles" ON public.profiles
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins view all credits" ON public.user_credits
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins view all transactions" ON public.credit_transactions
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins view all scans" ON public.scans
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete any scan" ON public.scans
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins view all roles" ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete roles" ON public.user_roles
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 3) Admin invites table
CREATE TABLE public.admin_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  invited_by uuid NOT NULL,
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  status text NOT NULL DEFAULT 'pending', -- pending | accepted | revoked
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  accepted_user_id uuid
);
CREATE UNIQUE INDEX admin_invites_email_pending_idx ON public.admin_invites (lower(email)) WHERE status = 'pending';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_invites TO authenticated;
GRANT ALL ON public.admin_invites TO service_role;

ALTER TABLE public.admin_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view invites" ON public.admin_invites
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins create invites" ON public.admin_invites
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') AND invited_by = auth.uid());
CREATE POLICY "Admins update invites" ON public.admin_invites
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete invites" ON public.admin_invites
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 4) Auto-grant admin on signup if a pending invite matches the email
CREATE OR REPLACE FUNCTION public.consume_admin_invite()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _invite_id uuid;
BEGIN
  SELECT id INTO _invite_id
    FROM public.admin_invites
   WHERE lower(email) = lower(NEW.email) AND status = 'pending'
   LIMIT 1;
  IF _invite_id IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
      ON CONFLICT (user_id, role) DO NOTHING;
    UPDATE public.admin_invites
       SET status = 'accepted', accepted_at = now(), accepted_user_id = NEW.id
     WHERE id = _invite_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_consume_invite ON auth.users;
CREATE TRIGGER on_auth_user_created_consume_invite
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.consume_admin_invite();

-- 5) Admin function to adjust credits (records a transaction; trigger updates balance)
CREATE OR REPLACE FUNCTION public.admin_adjust_credits(
  _target_user uuid,
  _delta integer,
  _reason text DEFAULT 'Admin adjustment'
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _new_balance integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = 'insufficient_privilege';
  END IF;

  INSERT INTO public.credit_transactions (user_id, delta, reason, notes)
  VALUES (_target_user, _delta, CASE WHEN _delta >= 0 THEN 'grant'::credit_tx_reason ELSE 'adjustment'::credit_tx_reason END, _reason);

  SELECT balance INTO _new_balance FROM public.user_credits WHERE user_id = _target_user;
  RETURN COALESCE(_new_balance, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) TO authenticated;


-- ===== 20260529020404_9cac2c53-94e4-4a76-8bbf-a7ed60debbde.sql =====

ALTER TYPE public.credit_tx_reason ADD VALUE IF NOT EXISTS 'subscription_renewal';
ALTER TYPE public.credit_tx_reason ADD VALUE IF NOT EXISTS 'chargeback';

ALTER TABLE public.credit_packages
  ADD COLUMN IF NOT EXISTS price_lookup_key text,
  ADD COLUMN IF NOT EXISTS recurring_interval text;

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  stripe_subscription_id text NOT NULL UNIQUE,
  stripe_customer_id text NOT NULL,
  product_id text NOT NULL,
  price_id text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean DEFAULT false,
  environment text NOT NULL DEFAULT 'sandbox',
  credits_per_period integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON public.subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_id ON public.subscriptions(stripe_subscription_id);

GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own subscription"
  ON public.subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins view all subscriptions"
  ON public.subscriptions FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.has_active_subscription(_user_id uuid, _env text DEFAULT 'sandbox')
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.subscriptions
    WHERE user_id = _user_id
      AND environment = _env
      AND (
        (status IN ('active','trialing') AND (current_period_end IS NULL OR current_period_end > now()))
        OR (status = 'canceled' AND current_period_end > now())
      )
  );
$$;

INSERT INTO public.credit_packages (name, description, credits, price_cents, currency, sort_order, active, price_lookup_key, recurring_interval)
VALUES
  ('enterprise', 'Best value — $0.05 per credit', 5000, 25000, 'USD', 40, true, 'credits_enterprise_onetime', NULL),
  ('pro_monthly', '600 credits added to your balance every month', 600, 2900, 'USD', 25, true, 'pro_monthly', 'month')
ON CONFLICT DO NOTHING;

UPDATE public.credit_packages SET price_lookup_key = 'credits_starter_onetime' WHERE name = 'starter' AND price_lookup_key IS NULL;
UPDATE public.credit_packages SET price_lookup_key = 'credits_pro_onetime' WHERE name = 'pro' AND price_lookup_key IS NULL;
UPDATE public.credit_packages SET price_lookup_key = 'credits_business_onetime' WHERE name = 'business' AND price_lookup_key IS NULL;


-- ===== 20260529020424_9a4bf0fb-e996-41d2-9c03-b0941255485c.sql =====
REVOKE EXECUTE ON FUNCTION public.has_active_subscription(uuid, text) FROM anon, authenticated, public;
GRANT EXECUTE ON FUNCTION public.has_active_subscription(uuid, text) TO service_role;

-- ===== 20260529025539_5e95f18e-6f8f-4efe-a754-6cc15f10724c.sql =====
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;

-- ===== 20260529025807_3a2a5dbf-57f8-4932-8e00-1af70afa2696.sql =====
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;

REVOKE EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.consume_admin_invite() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.consume_admin_invite() FROM anon;
REVOKE EXECUTE ON FUNCTION public.consume_admin_invite() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.consume_admin_invite() TO service_role;

-- ===== 20260529030037_4d463e7b-9edf-4ba1-b4cd-19c67f90b6fd.sql =====
DROP POLICY IF EXISTS "Admins view abuse reports" ON public.abuse_reports;
CREATE POLICY "Admins view abuse reports"
  ON public.abuse_reports FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins update abuse reports" ON public.abuse_reports;
CREATE POLICY "Admins update abuse reports"
  ON public.abuse_reports FOR UPDATE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins delete abuse reports" ON public.abuse_reports;
CREATE POLICY "Admins delete abuse reports"
  ON public.abuse_reports FOR DELETE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Anyone can submit abuse reports" ON public.abuse_reports;
CREATE POLICY "Anyone can submit abuse reports"
  ON public.abuse_reports FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    reporter_name IS NOT NULL
    AND length(btrim(reporter_name)) BETWEEN 1 AND 150
    AND reporter_email IS NOT NULL
    AND reporter_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
    AND length(reporter_email) <= 255
    AND target_affected IS NOT NULL
    AND length(btrim(target_affected)) BETWEEN 1 AND 500
    AND description IS NOT NULL
    AND length(btrim(description)) BETWEEN 20 AND 5000
    AND jsonb_typeof(evidence_urls) = 'array'
    AND jsonb_array_length(evidence_urls) <= 10
  );

DROP POLICY IF EXISTS "Admins update all profiles" ON public.profiles;
CREATE POLICY "Admins update all profiles"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins view all profiles" ON public.profiles;
CREATE POLICY "Admins view all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins view all scans" ON public.scans;
CREATE POLICY "Admins view all scans"
  ON public.scans FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins delete any scan" ON public.scans;
CREATE POLICY "Admins delete any scan"
  ON public.scans FOR DELETE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins view all credits" ON public.user_credits;
CREATE POLICY "Admins view all credits"
  ON public.user_credits FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins view all transactions" ON public.credit_transactions;
CREATE POLICY "Admins view all transactions"
  ON public.credit_transactions FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins view all subscriptions" ON public.subscriptions;
CREATE POLICY "Admins view all subscriptions"
  ON public.subscriptions FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins view all roles" ON public.user_roles;
CREATE POLICY "Admins view all roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
CREATE POLICY "Admins manage roles"
  ON public.user_roles FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins delete roles" ON public.user_roles;
CREATE POLICY "Admins delete roles"
  ON public.user_roles FOR DELETE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins view invites" ON public.admin_invites;
CREATE POLICY "Admins view invites"
  ON public.admin_invites FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins create invites" ON public.admin_invites;
CREATE POLICY "Admins create invites"
  ON public.admin_invites FOR INSERT
  TO authenticated
  WITH CHECK (invited_by = auth.uid() AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins update invites" ON public.admin_invites;
CREATE POLICY "Admins update invites"
  ON public.admin_invites FOR UPDATE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

DROP POLICY IF EXISTS "Admins delete invites" ON public.admin_invites;
CREATE POLICY "Admins delete invites"
  ON public.admin_invites FOR DELETE
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'::public.app_role));

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;

REVOKE EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_credits(uuid, integer, text) TO service_role;

-- ===== 20260529030110_946a8972-0a35-4a7a-ab09-ba593aa979e0.sql =====
DROP POLICY IF EXISTS "Admins view abuse reports" ON public.abuse_reports;
CREATE POLICY "Admins view abuse reports"
  ON public.abuse_reports FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins update abuse reports" ON public.abuse_reports;
CREATE POLICY "Admins update abuse reports"
  ON public.abuse_reports FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins delete abuse reports" ON public.abuse_reports;
CREATE POLICY "Admins delete abuse reports"
  ON public.abuse_reports FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins update all profiles" ON public.profiles;
CREATE POLICY "Admins update all profiles"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins view all profiles" ON public.profiles;
CREATE POLICY "Admins view all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins view all scans" ON public.scans;
CREATE POLICY "Admins view all scans"
  ON public.scans FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins delete any scan" ON public.scans;
CREATE POLICY "Admins delete any scan"
  ON public.scans FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins view all credits" ON public.user_credits;
CREATE POLICY "Admins view all credits"
  ON public.user_credits FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins view all transactions" ON public.credit_transactions;
CREATE POLICY "Admins view all transactions"
  ON public.credit_transactions FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins view all subscriptions" ON public.subscriptions;
CREATE POLICY "Admins view all subscriptions"
  ON public.subscriptions FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins view all roles" ON public.user_roles;
CREATE POLICY "Admins view all roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
CREATE POLICY "Admins manage roles"
  ON public.user_roles FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins delete roles" ON public.user_roles;
CREATE POLICY "Admins delete roles"
  ON public.user_roles FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins view invites" ON public.admin_invites;
CREATE POLICY "Admins view invites"
  ON public.admin_invites FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins create invites" ON public.admin_invites;
CREATE POLICY "Admins create invites"
  ON public.admin_invites FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND invited_by = auth.uid());

DROP POLICY IF EXISTS "Admins update invites" ON public.admin_invites;
CREATE POLICY "Admins update invites"
  ON public.admin_invites FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admins delete invites" ON public.admin_invites;
CREATE POLICY "Admins delete invites"
  ON public.admin_invites FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;

-- ===== 20260529030151_386d683e-045a-4d13-b32f-dfb835a38cc4.sql =====
DROP POLICY IF EXISTS "Admins view abuse reports" ON public.abuse_reports;
DROP POLICY IF EXISTS "Admins update abuse reports" ON public.abuse_reports;
DROP POLICY IF EXISTS "Admins delete abuse reports" ON public.abuse_reports;

DROP POLICY IF EXISTS "Admins update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins view all profiles" ON public.profiles;

DROP POLICY IF EXISTS "Admins view all scans" ON public.scans;
DROP POLICY IF EXISTS "Admins delete any scan" ON public.scans;

DROP POLICY IF EXISTS "Admins view all credits" ON public.user_credits;
DROP POLICY IF EXISTS "Admins view all transactions" ON public.credit_transactions;
DROP POLICY IF EXISTS "Admins view all subscriptions" ON public.subscriptions;

DROP POLICY IF EXISTS "Admins view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins delete roles" ON public.user_roles;

DROP POLICY IF EXISTS "Admins view invites" ON public.admin_invites;
DROP POLICY IF EXISTS "Admins create invites" ON public.admin_invites;
DROP POLICY IF EXISTS "Admins update invites" ON public.admin_invites;
DROP POLICY IF EXISTS "Admins delete invites" ON public.admin_invites;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;

-- ===== 20260529030235_417e3b07-9ca0-4510-96cc-2ab583661bde.sql =====
CREATE POLICY "No direct admin invite access"
  ON public.admin_invites FOR SELECT
  TO authenticated
  USING (false);

-- ===== 20260529040110_28188e41-7dde-4ac7-9dc3-9ed7d888b909.sql =====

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


-- ===== 20260529192606_41828afb-c09d-488b-aba7-65f905d6786f.sql =====
CREATE OR REPLACE FUNCTION public.touch_support_tickets_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TYPE public.support_ticket_status AS ENUM ('open', 'in_progress', 'resolved', 'closed');

CREATE TABLE public.support_tickets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT,
  message TEXT NOT NULL,
  transcript JSONB NOT NULL DEFAULT '[]'::jsonb,
  status public.support_ticket_status NOT NULL DEFAULT 'open',
  user_id UUID,
  page_url TEXT,
  admin_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT INSERT ON public.support_tickets TO anon;
GRANT INSERT, SELECT, UPDATE ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can create a support ticket"
  ON public.support_tickets FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admins can view all tickets"
  ON public.support_tickets FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update tickets"
  ON public.support_tickets FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_support_tickets_updated_at
  BEFORE UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.touch_support_tickets_updated_at();

CREATE INDEX idx_support_tickets_status ON public.support_tickets(status);
CREATE INDEX idx_support_tickets_created_at ON public.support_tickets(created_at DESC);

-- ===== 20260529192625_c954fadc-304b-4f8e-9391-b056525c44c7.sql =====
DROP POLICY "Anyone can create a support ticket" ON public.support_tickets;

CREATE POLICY "Anyone can create a support ticket"
  ON public.support_tickets FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    length(trim(name)) BETWEEN 1 AND 120
    AND length(trim(email)) BETWEEN 3 AND 255
    AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    AND length(trim(message)) BETWEEN 1 AND 5000
    AND (subject IS NULL OR length(subject) <= 200)
    AND (page_url IS NULL OR length(page_url) <= 500)
  );

-- ===== 20261109200000_signup_grant_100_credits.sql =====
-- Default signup grant is 100 free credits (was 10).
-- Balance is seeded on user_credits only. Do not also insert a credit_transactions
-- row here: apply_credit_transaction would add the grant a second time.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name, full_name)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'display_name',
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    ),
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      NEW.raw_user_meta_data->>'display_name'
    )
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  INSERT INTO public.user_credits (user_id, balance)
  VALUES (NEW.id, 100)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$function$;


-- ===== 20261110004500_backfill_credits_and_stripe_packs.sql =====
-- Backfill missing credit rows (100 signup grant). Does not overwrite existing balances.
INSERT INTO public.user_credits (user_id, balance)
SELECT u.id, 100
FROM auth.users u
WHERE lower(coalesce(u.email, '')) <> 'rockpayofficial@gmail.com'
  AND NOT EXISTS (SELECT 1 FROM public.user_credits c WHERE c.user_id = u.id);

-- Existing account: 100 if no row, otherwise +100.
INSERT INTO public.user_credits (user_id, balance)
SELECT u.id, 100
FROM auth.users u
WHERE lower(u.email) = 'rockpayofficial@gmail.com'
ON CONFLICT (user_id) DO UPDATE
SET balance = public.user_credits.balance + 100, updated_at = now();

-- Ensure Stripe lookup keys exist on catalog rows (no-op if already present).
INSERT INTO public.credit_packages (name, description, credits, price_cents, currency, sort_order, active, price_lookup_key, recurring_interval)
SELECT * FROM (VALUES
  ('starter', 'Great for occasional scans', 100, 1000, 'USD', 10, true, 'credits_starter_onetime', NULL::text),
  ('pro', 'Best value for regular users', 500, 4000, 'USD', 20, true, 'credits_pro_onetime', NULL),
  ('business', 'For teams running deep scans often', 2000, 12000, 'USD', 30, true, 'credits_business_onetime', NULL),
  ('enterprise', 'Best value — $0.05 per credit', 5000, 25000, 'USD', 40, true, 'credits_enterprise_onetime', NULL),
  ('pro_monthly', '600 credits added to your balance every month', 600, 2900, 'USD', 25, true, 'pro_monthly', 'month')
) AS v(name, description, credits, price_cents, currency, sort_order, active, price_lookup_key, recurring_interval)
WHERE NOT EXISTS (
  SELECT 1 FROM public.credit_packages p WHERE p.price_lookup_key = v.price_lookup_key
);


-- ===== 20261110020000_platform_owner_donfrancis89.sql =====
-- Platform owners: always admin, seeded credit grant, protected identity.
-- Keeps existing app_role ('admin'|'user') so current RLS and /admin console stay intact.

CREATE TABLE IF NOT EXISTS public.platform_owners (
  email text PRIMARY KEY,
  credit_grant integer NOT NULL DEFAULT 100000 CHECK (credit_grant >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_owners ENABLE ROW LEVEL SECURITY;

INSERT INTO public.platform_owners (email, credit_grant)
VALUES ('donfrancis89@gmail.com', 100000)
ON CONFLICT (email) DO UPDATE SET credit_grant = EXCLUDED.credit_grant;

CREATE OR REPLACE FUNCTION public.apply_platform_owner(_user_id uuid, _email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
  _grant integer;
  _balance integer;
  _delta integer;
BEGIN
  IF _email IS NULL OR _user_id IS NULL THEN
    RETURN;
  END IF;

  SELECT credit_grant INTO _grant
  FROM public.platform_owners
  WHERE lower(email) = lower(_email);

  IF _grant IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.user_credits (user_id, balance)
  VALUES (_user_id, _grant)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT balance INTO _balance FROM public.user_credits WHERE user_id = _user_id;
  _delta := _grant - COALESCE(_balance, 0);
  IF _delta > 0 THEN
    INSERT INTO public.credit_transactions (user_id, delta, reason, notes)
    VALUES (_user_id, _delta, 'grant', 'Platform owner seed');
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $function$
BEGIN
  INSERT INTO public.profiles (id, display_name, full_name)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'display_name',
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    ),
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      NEW.raw_user_meta_data->>'display_name'
    )
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  INSERT INTO public.user_credits (user_id, balance)
  VALUES (NEW.id, 100)
  ON CONFLICT (user_id) DO NOTHING;
  PERFORM public.apply_platform_owner(NEW.id, NEW.email);
  RETURN NEW;
END;
$function$;

SELECT public.apply_platform_owner(u.id, u.email)
FROM auth.users u
WHERE lower(u.email) IN (SELECT lower(email) FROM public.platform_owners);
