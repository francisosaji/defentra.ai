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
