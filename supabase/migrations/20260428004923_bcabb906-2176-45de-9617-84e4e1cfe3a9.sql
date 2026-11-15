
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
