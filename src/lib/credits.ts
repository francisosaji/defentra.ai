import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";
import { SCAN_COSTS } from "@/lib/scan-costs";

export type CreditPackage = {
  id: string;
  name: string;
  description: string | null;
  credits: number;
  price_cents: number;
  currency: string;
  sort_order: number;
  price_lookup_key: string | null;
  recurring_interval: string | null;
};

export type CreditTransaction = {
  id: string;
  delta: number;
  reason: "purchase" | "scan_deduction" | "refund" | "grant" | "adjustment" | "subscription_renewal" | "chargeback";
  payment_provider: "stripe" | "paypal" | "venmo" | "manual" | null;
  payment_status: "pending" | "succeeded" | "failed" | "refunded" | null;
  amount_cents: number | null;
  currency: string | null;
  notes: string | null;
  created_at: string;
};

export type Subscription = {
  id: string;
  stripe_subscription_id: string;
  price_id: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  credits_per_period: number | null;
};

export const SIGNUP_GRANT_CREDITS = 100;

/** Default website / domain / IP prices (same as SCAN_COSTS.domain). */
export const SCAN_COST = SCAN_COSTS.domain;

export function formatPrice(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}

export function useCreditBalance(user: User | null) {
  const [balance, setBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) { setBalance(null); return; }
    setLoading(true);
    const { data } = await supabase
      .from("user_credits")
      .select("balance")
      .eq("user_id", user.id)
      .maybeSingle();
    setBalance(data?.balance ?? 0);
    setLoading(false);
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  return { balance, loading, refresh };
}

export function useSubscription(user: User | null, environment: "sandbox" | "live") {
  const [subscription, setSubscription] = useState<Subscription | null>(null);

  const refresh = useCallback(async () => {
    if (!user) { setSubscription(null); return; }
    const { data } = await supabase
      .from("subscriptions")
      .select("id, stripe_subscription_id, price_id, status, current_period_end, cancel_at_period_end, credits_per_period")
      .eq("user_id", user.id)
      .eq("environment", environment)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setSubscription((data as Subscription) ?? null);
  }, [user, environment]);

  useEffect(() => { refresh(); }, [refresh]);

  const isActive = !!subscription && (
    (["active", "trialing", "past_due"].includes(subscription.status) &&
      (!subscription.current_period_end || new Date(subscription.current_period_end) > new Date()))
    || (subscription.status === "canceled" && subscription.current_period_end &&
        new Date(subscription.current_period_end) > new Date())
  );

  return { subscription, isActive, refresh };
}
