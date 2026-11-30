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

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const headers = { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" };

async function probe(name, pathAndQuery) {
  const r = await fetch(`${url}/rest/v1/${pathAndQuery}`, { headers });
  const body = await r.text();
  console.log(`TABLE ${name} ${r.status} ${body.slice(0, 500)}`);
}

await probe("credit_packages", "credit_packages?select=id,name,credits,price_cents,price_lookup_key,recurring_interval,active&order=sort_order");
await probe("subscriptions", "subscriptions?select=id&limit=1");
await probe("user_credits", "user_credits?select=user_id,balance&limit=3");

const stripeKey = process.env.STRIPE_LIVE_API_KEY;
if (!stripeKey) {
  console.log("STRIPE key missing");
  process.exit(0);
}
const keys = [
  "credits_starter_onetime",
  "credits_pro_onetime",
  "credits_business_onetime",
  "credits_enterprise_onetime",
  "pro_monthly",
];
const qs = new URLSearchParams();
for (const k of keys) qs.append("lookup_keys[]", k);
qs.set("limit", "20");
const sr = await fetch(`https://api.stripe.com/v1/prices?${qs}`, {
  headers: { Authorization: `Bearer ${stripeKey}` },
});
const sj = await sr.json();
if (sj.error) {
  console.log("STRIPE prices error", sj.error.type, sj.error.code, sj.error.message);
} else {
  const rows = (sj.data || []).map((p) => ({
    id: p.id,
    lookup: p.lookup_key,
    active: p.active,
    unit: p.unit_amount,
    type: p.type,
    currency: p.currency,
  }));
  console.log("STRIPE prices", sr.status, JSON.stringify(rows));
}

const pr = await fetch("https://api.stripe.com/v1/products?limit=20&active=true", {
  headers: { Authorization: `Bearer ${stripeKey}` },
});
const pj = await pr.json();
if (pj.error) {
  console.log("STRIPE products error", pj.error.message);
} else {
  console.log(
    "STRIPE products",
    (pj.data || []).map((p) => ({ id: p.id, name: p.name, active: p.active })),
  );
}
