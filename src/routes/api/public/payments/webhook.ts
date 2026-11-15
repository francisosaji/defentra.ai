import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { type StripeEnv, verifyWebhook, createStripeClient } from "@/lib/stripe.server";
import { stripeWebhookEnv } from "@/lib/env";

let _supabase: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!_supabase) {
    _supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
  }
  return _supabase;
}

// Idempotent insert into credit_transactions. Trigger updates user_credits.
async function insertCreditTx(row: {
  user_id: string;
  delta: number;
  reason: string;
  payment_provider?: string;
  payment_status?: string;
  payment_reference: string;
  package_id?: string | null;
  amount_cents?: number | null;
  currency?: string | null;
  notes?: string;
}) {
  const sb = getSupabase();
  const { data: existing } = await sb
    .from("credit_transactions")
    .select("id")
    .eq("payment_reference", row.payment_reference)
    .maybeSingle();
  if (existing) return;
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const payload = { ...row };
  if (payload.package_id && !uuidRe.test(payload.package_id)) payload.package_id = null;
  const { error } = await (sb.from("credit_transactions") as any).insert(payload);
  if (error) console.error("insertCreditTx failed", error.message);
}

async function handleCheckoutCompleted(session: any) {
  const userId = session.metadata?.userId;
  const credits = Number(session.metadata?.credits || 0);
  const packageId = session.metadata?.packageId || null;
  if (!userId) return;

  // Subscription sessions: skip credit grant here (handled by invoice.payment_succeeded)
  if (session.mode === "subscription") return;
  if (!credits) return;

  await insertCreditTx({
    user_id: userId,
    delta: credits,
    reason: "purchase",
    payment_provider: "stripe",
    payment_status: "succeeded",
    payment_reference: session.payment_intent || session.id,
    package_id: packageId,
    amount_cents: session.amount_total ?? 0,
    currency: (session.currency ?? "usd").toUpperCase(),
    notes: `Stripe checkout ${session.id} — ${credits} credits`,
  });
}

async function upsertSubscription(subscription: any, env: StripeEnv) {
  const userId = subscription.metadata?.userId;
  if (!userId) {
    console.error("No userId in subscription metadata", subscription.id);
    return;
  }
  const item = subscription.items?.data?.[0];
  const priceId = item?.price?.lookup_key
    || item?.price?.metadata?.lovable_external_id
    || item?.price?.id;
  const productId = item?.price?.product;
  const periodStart = item?.current_period_start ?? subscription.current_period_start;
  const periodEnd = item?.current_period_end ?? subscription.current_period_end;

  // Look up the credits-per-period from credit_packages by price_lookup_key
  const { data: pkg } = await getSupabase()
    .from("credit_packages")
    .select("credits")
    .eq("price_lookup_key", priceId)
    .maybeSingle();

  await (getSupabase().from("subscriptions") as any).upsert(
    {
      user_id: userId,
      stripe_subscription_id: subscription.id,
      stripe_customer_id: subscription.customer,
      product_id: productId,
      price_id: priceId,
      status: subscription.status,
      current_period_start: periodStart ? new Date(periodStart * 1000).toISOString() : null,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      cancel_at_period_end: subscription.cancel_at_period_end || false,
      environment: env,
      credits_per_period: (pkg as any)?.credits ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_subscription_id" }
  );
}

async function handleSubscriptionDeleted(subscription: any, env: StripeEnv) {
  await (getSupabase().from("subscriptions") as any)
    .update({ status: "canceled", updated_at: new Date().toISOString() })
    .eq("stripe_subscription_id", subscription.id)
    .eq("environment", env);
}

// Grant credits on each successful recurring invoice (initial + renewals)
async function handleInvoicePaid(invoice: any, env: StripeEnv) {
  const subscriptionId = invoice.subscription;
  if (!subscriptionId || invoice.billing_reason === "manual") return;

  const { data: sub } = await getSupabase()
    .from("subscriptions")
    .select("user_id, credits_per_period")
    .eq("stripe_subscription_id", subscriptionId)
    .eq("environment", env)
    .maybeSingle();
  if (!(sub as any)?.user_id) {
    console.error("invoice.paid for unknown subscription", subscriptionId);
    return;
  }
  const credits = (sub as any).credits_per_period as number | null;
  if (!credits) return;

  await insertCreditTx({
    user_id: (sub as any).user_id,
    delta: credits,
    reason: "subscription_renewal",
    payment_provider: "stripe",
    payment_status: "succeeded",
    payment_reference: `inv_${invoice.id}`,
    amount_cents: invoice.amount_paid ?? 0,
    currency: (invoice.currency ?? "usd").toUpperCase(),
    notes: `Subscription ${invoice.billing_reason || "renewal"} — ${credits} credits`,
  });
}

// Reverse credits on refund. apply_credit_transaction trigger floors balance at 0.
async function handleChargeRefunded(charge: any, isDispute = false) {
  const paymentIntent = charge.payment_intent;
  if (!paymentIntent) return;

  const { data: tx } = await getSupabase()
    .from("credit_transactions")
    .select("user_id, delta, package_id, amount_cents, currency")
    .eq("payment_reference", paymentIntent)
    .maybeSingle();
  if (!tx) {
    console.error("No original tx for refund", paymentIntent);
    return;
  }

  const refundRef = isDispute
    ? `dispute_${charge.id}`
    : `refund_${charge.id}_${charge.amount_refunded}`;

  await insertCreditTx({
    user_id: (tx as any).user_id,
    delta: -Math.abs((tx as any).delta as number),
    reason: isDispute ? "chargeback" : "refund",
    payment_provider: "stripe",
    payment_status: "refunded",
    payment_reference: refundRef,
    package_id: (tx as any).package_id,
    amount_cents: -((charge.amount_refunded ?? charge.amount) ?? 0),
    currency: (charge.currency ?? "usd").toUpperCase(),
    notes: isDispute ? `Chargeback on ${charge.id}` : `Refund on ${charge.id}`,
  });
}

async function handleWebhook(req: Request, env: StripeEnv) {
  const event = await verifyWebhook(req, env);
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await handleCheckoutCompleted(event.data.object);
      break;
    case "customer.subscription.created":
    case "customer.subscription.updated":
      await upsertSubscription(event.data.object, env);
      break;
    case "customer.subscription.deleted":
      await handleSubscriptionDeleted(event.data.object, env);
      break;
    case "invoice.payment_succeeded":
    case "invoice.paid":
      await handleInvoicePaid(event.data.object, env);
      break;
    case "charge.refunded":
      await handleChargeRefunded(event.data.object, false);
      break;
    case "charge.dispute.created":
    case "charge.dispute.funds_withdrawn":
      // Dispute object has charge id, not charge object — fetch charge for payment_intent lookup
      try {
        const dispute = event.data.object;
        const stripe = createStripeClient(env);
        const charge = await stripe.charges.retrieve(dispute.charge);
        await handleChargeRefunded(charge, true);
      } catch (e) {
        console.error("Dispute handler failed:", e);
      }
      break;
    default:
      console.log("Unhandled event:", event.type);
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = stripeWebhookEnv(request.url);
        if (!rawEnv) {
          return Response.json({ received: true, ignored: "invalid env" });
        }
        try {
          await handleWebhook(request, rawEnv);
          return Response.json({ received: true });
        } catch (e) {
          console.error("Webhook error:", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
