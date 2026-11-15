import fs from "fs";
import path from "path";

function loadEnv(file) {
  const text = fs.readFileSync(file, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (!process.env[key]) process.env[key] = val;
  }
}
loadEnv(path.join(process.cwd(), ".env"));

const key = process.env.STRIPE_LIVE_API_KEY;
const auth = { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" };

const prices = await fetch("https://api.stripe.com/v1/prices?lookup_keys[]=credits_starter_onetime&limit=1", {
  headers: { Authorization: `Bearer ${key}` },
}).then((r) => r.json());
const priceId = prices.data?.[0]?.id;
if (!priceId) {
  console.log("FAIL no price", prices.error?.message || "");
  process.exit(1);
}

const body = new URLSearchParams({
  "line_items[0][price]": priceId,
  "line_items[0][quantity]": "1",
  mode: "payment",
  ui_mode: "embedded_page",
  return_url: "https://defentra.ai/checkout/return?session_id={CHECKOUT_SESSION_ID}",
  "metadata[probe]": "billing",
});
const created = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: auth, body }).then(
  (r) => r.json(),
);
if (created.error) {
  console.log("FAIL create", created.error.message, created.error.code, created.error.param);
  process.exit(1);
}
console.log("session", created.status, Boolean(created.client_secret), created.ui_mode);
await fetch(`https://api.stripe.com/v1/checkout/sessions/${created.id}/expire`, { method: "POST", headers: auth });
console.log("expired");

const hooks = await fetch("https://api.stripe.com/v1/webhook_endpoints?limit=10", {
  headers: { Authorization: `Bearer ${key}` },
}).then((r) => r.json());
console.log(
  "webhooks",
  (hooks.data || []).map((h) => ({ url: h.url, status: h.status, enabled: h.enabled_events?.length })),
);
