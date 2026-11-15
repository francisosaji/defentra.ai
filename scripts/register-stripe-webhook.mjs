import fs from "fs";
import Stripe from "stripe";

const env = Object.fromEntries(
  fs
    .readFileSync(".env", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [
        l.slice(0, i).trim(),
        l
          .slice(i + 1)
          .trim()
          .replace(/^["']|["']$/g, ""),
      ];
    }),
);

const key = env.STRIPE_LIVE_API_KEY;
if (!key?.startsWith("sk_live_")) {
  console.error("missing STRIPE_LIVE_API_KEY");
  process.exit(1);
}

const stripe = new Stripe(key);
const url = "https://defentra.ai/api/public/payments/webhook?env=live";
const enabled_events = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_succeeded",
  "charge.refunded",
  "charge.dispute.created",
  "charge.dispute.funds_withdrawn",
];

const existing = await stripe.webhookEndpoints.list({ limit: 100 });
const found = existing.data.find((e) => e.url === url || e.url.startsWith("https://defentra.ai/api/public/payments/webhook"));

let endpoint;
if (found) {
  endpoint = await stripe.webhookEndpoints.update(found.id, { url, enabled_events, disabled: false });
  console.log(JSON.stringify({ status: "updated", id: endpoint.id, url: endpoint.url, secret: null }, null, 2));
  console.log("Signing secret is only shown on create. Keep PAYMENTS_LIVE_WEBHOOK_SECRET if it was already saved.");
} else {
  endpoint = await stripe.webhookEndpoints.create({
    url,
    enabled_events,
    api_version: "2026-03-25.dahlia",
    description: "Defentra live credits",
  });
  console.log(
    JSON.stringify(
      { status: "created", id: endpoint.id, url: endpoint.url, secret: endpoint.secret },
      null,
      2,
    ),
  );
}
