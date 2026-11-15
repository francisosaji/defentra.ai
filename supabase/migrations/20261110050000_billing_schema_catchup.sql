-- Billing catch-up: Stripe lookup keys, subscriptions, extra credit reasons.

ALTER TYPE public.credit_tx_reason ADD VALUE IF NOT EXISTS 'subscription_renewal';
ALTER TYPE public.credit_tx_reason ADD VALUE IF NOT EXISTS 'chargeback';

ALTER TABLE public.credit_packages
  ADD COLUMN IF NOT EXISTS price_lookup_key text,
  ADD COLUMN IF NOT EXISTS recurring_interval text;

CREATE UNIQUE INDEX IF NOT EXISTS credit_packages_lookup_key_idx
  ON public.credit_packages (price_lookup_key)
  WHERE price_lookup_key IS NOT NULL;

UPDATE public.credit_packages
   SET price_lookup_key = 'credits_starter_onetime'
 WHERE lower(name) = 'starter' AND (price_lookup_key IS NULL OR price_lookup_key = '');

UPDATE public.credit_packages
   SET price_lookup_key = 'credits_pro_onetime'
 WHERE lower(name) = 'pro' AND (price_lookup_key IS NULL OR price_lookup_key = '');

UPDATE public.credit_packages
   SET price_lookup_key = 'credits_business_onetime'
 WHERE lower(name) = 'business' AND (price_lookup_key IS NULL OR price_lookup_key = '');

UPDATE public.credit_packages
   SET price_lookup_key = 'credits_enterprise_onetime'
 WHERE lower(name) = 'enterprise' AND (price_lookup_key IS NULL OR price_lookup_key = '');

UPDATE public.credit_packages
   SET price_lookup_key = 'pro_monthly', recurring_interval = 'month'
 WHERE lower(name) IN ('pro_monthly', 'pro monthly') AND (price_lookup_key IS NULL OR price_lookup_key = '');

INSERT INTO public.credit_packages (name, description, credits, price_cents, currency, sort_order, active, price_lookup_key, recurring_interval)
SELECT * FROM (VALUES
  ('Enterprise', 'Best value — $0.05 per credit', 5000, 25000, 'USD', 40, true, 'credits_enterprise_onetime', NULL::text),
  ('Pro Monthly', '600 credits added to your balance every month', 600, 2900, 'USD', 25, true, 'pro_monthly', 'month'),
  ('Business', 'For teams running deep scans often', 2000, 12000, 'USD', 30, true, 'credits_business_onetime', NULL)
) AS v(name, description, credits, price_cents, currency, sort_order, active, price_lookup_key, recurring_interval)
WHERE NOT EXISTS (
  SELECT 1 FROM public.credit_packages p WHERE p.price_lookup_key = v.price_lookup_key
);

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

DROP POLICY IF EXISTS "Users view own subscription" ON public.subscriptions;
CREATE POLICY "Users view own subscription"
  ON public.subscriptions FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins view all subscriptions" ON public.subscriptions;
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

NOTIFY pgrst, 'reload schema';
