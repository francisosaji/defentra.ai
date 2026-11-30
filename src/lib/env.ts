export const PUBLIC_APP_URL = (process.env.SITE_URL || "https://defentra.ai").replace(/\/$/, "");

export function stripeWebhookEnv(requestUrl: string): "sandbox" | "live" | null {
  const q = new URL(requestUrl).searchParams.get("env");
  if (q === "sandbox" || q === "live") return q;
  const fromEnv = (process.env.STRIPE_WEBHOOK_ENV || "sandbox").toLowerCase();
  if (fromEnv === "sandbox" || fromEnv === "live") return fromEnv;
  return null;
}

export function requiredServerEnv(): { ok: true } | { ok: false; missing: string[] } {
  const missing = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SERVICE_ROLE_KEY"].filter(
    (k) => !process.env[k],
  );
  return missing.length ? { ok: false, missing } : { ok: true };
}
