import fs from "fs";
import Stripe from "stripe";

const env = Object.fromEntries(
  fs
    .readFileSync(".env", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      const k = l.slice(0, i).trim();
      const v = l
        .slice(i + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      return [k, v];
    }),
);

const key = env.STRIPE_LIVE_API_KEY;
if (!key?.startsWith("sk_live_")) {
  console.error("STRIPE_LIVE_API_KEY missing or not a live secret");
  process.exit(1);
}

const stripe = new Stripe(key);

const CATALOG = [
  {
    lookup_key: "credits_starter_onetime",
    name: "Defentra Starter — 100 credits",
    description: "One-time pack. 100 credits for one-off assessments.",
    unit_amount: 1000,
    credits: 100,
    recurring: null,
  },
  {
    lookup_key: "credits_pro_onetime",
    name: "Defentra Pro — 500 credits",
    description: "One-time pack. 500 credits for bigger engagements.",
    unit_amount: 4000,
    credits: 500,
    recurring: null,
  },
  {
    lookup_key: "credits_business_onetime",
    name: "Defentra Business — 2,000 credits",
    description: "One-time pack. 2,000 credits for whole-team scanning.",
    unit_amount: 12000,
    credits: 2000,
    recurring: null,
  },
  {
    lookup_key: "credits_enterprise_onetime",
    name: "Defentra Enterprise — 5,000 credits",
    description: "One-time pack. 5,000 credits — best value per credit.",
    unit_amount: 25000,
    credits: 5000,
    recurring: null,
  },
  {
    lookup_key: "pro_monthly",
    name: "Defentra Pro Monthly",
    description: "600 credits added every month. Cancel anytime.",
    unit_amount: 2900,
    credits: 600,
    recurring: { interval: "month" },
  },
];

async function ensurePrice(item) {
  const existing = await stripe.prices.list({ lookup_keys: [item.lookup_key], expand: ["data.product"], limit: 1 });
  if (existing.data.length) {
    const p = existing.data[0];
    const productName = typeof p.product === "object" && p.product && "name" in p.product ? p.product.name : p.product;
    return {
      status: "exists",
      lookup_key: item.lookup_key,
      price_id: p.id,
      product: productName,
      amount: p.unit_amount,
      recurring: p.recurring?.interval ?? null,
    };
  }

  const product = await stripe.products.create({
    name: item.name,
    description: item.description,
    metadata: { credits: String(item.credits), lookup_key: item.lookup_key },
  });

  const price = await stripe.prices.create({
    product: product.id,
    currency: "usd",
    unit_amount: item.unit_amount,
    lookup_key: item.lookup_key,
    transfer_lookup_key: true,
    nickname: item.lookup_key,
    metadata: { credits: String(item.credits), lookup_key: item.lookup_key },
    ...(item.recurring ? { recurring: item.recurring } : {}),
  });

  return {
    status: "created",
    lookup_key: item.lookup_key,
    price_id: price.id,
    product: product.name,
    amount: price.unit_amount,
    recurring: price.recurring?.interval ?? null,
  };
}

const results = [];
for (const item of CATALOG) {
  results.push(await ensurePrice(item));
}
console.log(JSON.stringify(results, null, 2));
