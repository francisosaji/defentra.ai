import type { CreditPackage } from "@/lib/credits";
import { DISPLAY_CREDIT_PACKS, DISPLAY_SUBSCRIPTION_PACKS } from "@/lib/billing-manual";

export const BILLING_PACK_ALIASES: Record<string, string> = {
  starter: "credits_starter_onetime",
  pro: "credits_pro_onetime",
  business: "credits_business_onetime",
  enterprise: "credits_enterprise_onetime",
  monthly: "pro_monthly",
  pro_monthly: "pro_monthly",
  credits_starter_onetime: "credits_starter_onetime",
  credits_pro_onetime: "credits_pro_onetime",
  credits_business_onetime: "credits_business_onetime",
  credits_enterprise_onetime: "credits_enterprise_onetime",
};

export function resolvePackLookup(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  return BILLING_PACK_ALIASES[raw.trim().toLowerCase()];
}

export function fallbackPackages(): CreditPackage[] {
  const subs = DISPLAY_SUBSCRIPTION_PACKS.map((p, i) => ({
    id: `fallback-${p.lookup_key}`,
    name: p.name,
    description: p.desc,
    credits: p.credits,
    price_cents: p.price_cents,
    currency: "USD",
    sort_order: i,
    price_lookup_key: p.lookup_key,
    recurring_interval: p.recurring_interval,
  }));
  const one = DISPLAY_CREDIT_PACKS.map((p, i) => ({
    id: `fallback-${p.lookup_key}`,
    name: p.name,
    description: p.desc,
    credits: p.credits,
    price_cents: p.price_cents,
    currency: "USD",
    sort_order: 10 + i,
    price_lookup_key: p.lookup_key,
    recurring_interval: null,
  }));
  return [...subs, ...one];
}

export function attachLookupKeys(rows: CreditPackage[]): CreditPackage[] {
  const catalog = new Map<string, string>();
  for (const p of DISPLAY_SUBSCRIPTION_PACKS) catalog.set(`${p.credits}:month`, p.lookup_key);
  for (const p of DISPLAY_CREDIT_PACKS) catalog.set(`${p.credits}:one`, p.lookup_key);
  return rows.map((row) => {
    if (row.price_lookup_key) return row;
    const key = `${row.credits}:${row.recurring_interval || "one"}`;
    return { ...row, price_lookup_key: catalog.get(key) ?? row.price_lookup_key };
  });
}
