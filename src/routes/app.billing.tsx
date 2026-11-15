import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import {
  useCreditBalance,
  useSubscription,
  formatPrice,
  SCAN_COST,
  type CreditPackage,
  type CreditTransaction,
} from "@/lib/credits";
import {
  Coins,
  Check,
  Sparkles,
  ArrowDownCircle,
  ArrowUpCircle,
  X,
  Repeat,
  ExternalLink,
  Copy,
  CreditCard,
  Landmark,
  Mail,
  Plus,
} from "lucide-react";
import { CyberPage, CyberCard, CyberCardHeader } from "@/components/cyber-page";
import { StripeEmbeddedCheckout } from "@/components/StripeEmbeddedCheckout";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { getStripeEnvironment, isStripeConfigured } from "@/lib/stripe";
import { createPortalSession } from "@/lib/payments.functions";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { MANUAL_BILLING, manualPaymentMailto } from "@/lib/billing-manual";
import { attachLookupKeys, fallbackPackages } from "@/lib/billing-catalog";

export const Route = createFileRoute("/app/billing")({
  head: () => ({ meta: [{ title: "Billing — Defentra" }] }),
  component: () => (
    <AuthProvider>
      <AppShell>
        <BillingPage />
      </AppShell>
    </AuthProvider>
  ),
});

type AddMode = "choose" | "card" | "manual";

async function copyValue(label: string, value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`Copied ${label}`);
  } catch {
    toast.error("Could not copy. Select the text instead.");
  }
}

function BillingPage() {
  const { user } = useAuth();
  const env = getStripeEnvironment();
  const stripeReady = isStripeConfigured();
  const { balance, refresh } = useCreditBalance(user);
  const { subscription, isActive: hasSub, refresh: refreshSub } = useSubscription(user, env);
  const [packages, setPackages] = useState<CreditPackage[]>([]);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [checkoutPkg, setCheckoutPkg] = useState<CreditPackage | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addMode, setAddMode] = useState<AddMode>("choose");
  const [manualPack, setManualPack] = useState<CreditPackage | null>(null);
  const openPortal = useServerFn(createPortalSession);
  const userEmail = user?.email ?? "";

  useEffect(() => {
    supabase
      .from("credit_packages")
      .select("*")
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .then(({ data }) => {
        const rows = (data ?? []) as CreditPackage[];
        setPackages(attachLookupKeys(rows.length ? rows : fallbackPackages()));
      });
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("credit_transactions")
      .select("id, delta, reason, payment_provider, payment_status, amount_cents, currency, notes, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data }) => setTransactions((data ?? []) as CreditTransaction[]));
  }, [user, balance]);

  useEffect(() => {
    if (checkoutPkg) return;
    const t = setInterval(() => {
      refresh();
      refreshSub();
    }, 4000);
    return () => clearInterval(t);
  }, [checkoutPkg, refresh, refreshSub]);

  const startCheckout = (pkg: CreditPackage) => {
    if (!stripeReady) {
      toast.error("Card checkout needs a Stripe publishable key. Use PayPal or bank for now.");
      setAddMode("manual");
      setManualPack(pkg);
      return;
    }
    if (!pkg.price_lookup_key) {
      toast.error("This pack is not linked to Stripe yet. Pay manually and email support.");
      setAddMode("manual");
      setManualPack(pkg);
      return;
    }
    setCheckoutPkg(pkg);
    setAddOpen(false);
  };

  const handleManageSubscription = async () => {
    try {
      const result = await openPortal({
        data: { returnUrl: window.location.href, environment: env },
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      window.open(result.url, "_blank");
    } catch {
      toast.error("Could not open billing portal");
    }
  };

  const subscriptionPackages = packages.filter((p) => p.recurring_interval);
  const onetimePackages = useMemo(
    () => packages.filter((p) => !p.recurring_interval),
    [packages],
  );

  const openAddCredits = () => {
    setAddMode("choose");
    setManualPack(onetimePackages[0] ?? null);
    setAddOpen(true);
  };

  const mailto = manualPaymentMailto({
    userEmail,
    packName: manualPack?.name,
    credits: manualPack?.credits,
  });

  return (
    <>
      <PaymentTestModeBanner />
      <CyberPage
        title="Billing & Credits"
        subtitle="add credits · card or transfer · history"
        badge="ledger · live"
        maxWidth="max-w-5xl"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div
              className="flex items-center gap-3 rounded-lg border bg-card/70 px-4 py-2.5 backdrop-blur"
              style={{
                borderColor: "color-mix(in oklab, var(--c-green) 35%, var(--border))",
                boxShadow: "0 0 25px color-mix(in oklab, var(--c-green) 12%, transparent)",
              }}
            >
              <Coins className="h-5 w-5" style={{ color: "var(--c-green)" }} />
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Balance</div>
                <div className="font-mono text-2xl font-bold" style={{ color: "var(--c-green)" }}>
                  {balance ?? "…"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={openAddCredits}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-primary-foreground"
              style={{ background: "var(--c-green)" }}
            >
              <Plus className="h-4 w-4" /> Add credits
            </button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          Credits never expire. Pay by card (Stripe) when it is connected, or send PayPal / bank and email{" "}
          <a className="font-medium underline" href={`mailto:${MANUAL_BILLING.supportEmail}`}>
            {MANUAL_BILLING.supportEmail}
          </a>{" "}
          so we can add the credits.
        </p>

        {hasSub && subscription && (
          <CyberCard className="mt-6" accent="var(--c-purple)">
            <CyberCardHeader label="// active_subscription" accent="var(--c-purple)" />
            <div className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <div className="font-mono text-xs uppercase text-muted-foreground">{subscription.price_id}</div>
                <div className="text-lg font-semibold">
                  {subscription.credits_per_period ?? "—"} credits / period
                </div>
                <div className="text-xs text-muted-foreground">
                  Status: <span className="font-mono">{subscription.status}</span>
                  {subscription.current_period_end && (
                    <>
                      {" "}
                      · {subscription.cancel_at_period_end ? "Ends" : "Renews"}{" "}
                      {new Date(subscription.current_period_end).toLocaleDateString()}
                    </>
                  )}
                </div>
              </div>
              <button
                onClick={handleManageSubscription}
                className="inline-flex min-h-11 items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"
                style={{ borderColor: "color-mix(in oklab, var(--c-purple) 35%, var(--border))" }}
              >
                Manage subscription <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          </CyberCard>
        )}

        <CyberCard className="mt-6" accent="var(--c-purple)">
          <CyberCardHeader label="// scan_cost.ref" accent="var(--c-purple)" />
          <div className="grid grid-cols-3 gap-3 p-5 text-sm">
            {(["quick", "standard", "deep"] as const).map((d) => (
              <div
                key={d}
                className="rounded-md border bg-background/60 px-3 py-2 backdrop-blur"
                style={{ borderColor: "color-mix(in oklab, var(--c-purple) 25%, var(--border))" }}
              >
                <div className="font-mono text-xs uppercase text-muted-foreground">{d}</div>
                <div className="font-mono text-lg" style={{ color: "var(--c-cyan)" }}>
                  {SCAN_COST[d]} <span className="text-xs text-muted-foreground">credits</span>
                </div>
              </div>
            ))}
          </div>
        </CyberCard>

        <div className="mt-10">
          <CyberCard accent="var(--c-green)">
            <CyberCardHeader label="// recent_activity.log" accent="var(--c-green)" />
            {transactions.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">No activity yet.</div>
            ) : (
              <>
                <div className="space-y-3 p-3 md:hidden">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="rounded-2xl border border-border bg-background p-4">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold capitalize">{tx.reason.replace(/_/g, " ")}</span>
                        <span
                          className={`font-mono text-sm ${tx.delta > 0 ? "text-primary" : tx.delta < 0 ? "text-destructive" : "text-muted-foreground"}`}
                        >
                          {tx.delta > 0 ? `+${tx.delta}` : tx.delta}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>{new Date(tx.created_at).toLocaleString()}</span>
                        <span>{tx.amount_cents != null ? formatPrice(tx.amount_cents, tx.currency ?? "USD") : "—"}</span>
                        {tx.payment_status ? <span className="uppercase">{tx.payment_status}</span> : null}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-sm">
                    <thead
                      className="border-b text-left font-mono text-xs uppercase text-muted-foreground"
                      style={{ borderColor: "color-mix(in oklab, var(--c-green) 20%, var(--border))" }}
                    >
                      <tr>
                        <th className="px-4 py-2.5">When</th>
                        <th className="px-4 py-2.5">Reason</th>
                        <th className="px-4 py-2.5">Credits</th>
                        <th className="px-4 py-2.5">Amount</th>
                        <th className="px-4 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.map((tx) => (
                        <tr
                          key={tx.id}
                          className="border-t"
                          style={{ borderColor: "color-mix(in oklab, var(--c-green) 12%, var(--border))" }}
                        >
                          <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                            {new Date(tx.created_at).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 capitalize">{tx.reason.replace(/_/g, " ")}</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`inline-flex items-center gap-1 font-mono ${tx.delta > 0 ? "text-primary" : tx.delta < 0 ? "text-destructive" : "text-muted-foreground"}`}
                            >
                              {tx.delta > 0 ? (
                                <ArrowUpCircle className="h-3.5 w-3.5" />
                              ) : tx.delta < 0 ? (
                                <ArrowDownCircle className="h-3.5 w-3.5" />
                              ) : null}
                              {tx.delta > 0 ? `+${tx.delta}` : tx.delta}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-mono">
                            {tx.amount_cents != null ? formatPrice(tx.amount_cents, tx.currency ?? "USD") : "—"}
                          </td>
                          <td className="px-4 py-2.5">
                            {tx.payment_status ? (
                              <span
                                className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                                  tx.payment_status === "succeeded"
                                    ? "bg-primary/10 text-primary"
                                    : tx.payment_status === "pending"
                                      ? "bg-yellow-500/10 text-yellow-500"
                                      : tx.payment_status === "failed"
                                        ? "bg-destructive/10 text-destructive"
                                        : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {tx.payment_status}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CyberCard>
        </div>
      </CyberPage>

      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/80 p-4 backdrop-blur">
          <div className="relative mt-8 w-full max-w-3xl rounded-lg border bg-card p-5 shadow-2xl">
            <button
              onClick={() => setAddOpen(false)}
              className="absolute right-3 top-3 min-h-11 min-w-11 rounded-md p-1.5 text-muted-foreground hover:bg-muted"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mb-4 pr-10">
              <div className="font-mono text-xs uppercase text-muted-foreground">// add_credits</div>
              <h2 className="text-xl font-semibold">Add credits</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Choose automated card checkout or a manual PayPal / bank transfer.
              </p>
            </div>

            {addMode !== "choose" && (
              <button
                type="button"
                className="mb-4 text-sm underline"
                onClick={() => setAddMode("choose")}
              >
                ← Back to payment methods
              </button>
            )}

            {addMode === "choose" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setAddMode("card")}
                  className="rounded-lg border bg-background p-5 text-left hover:bg-muted/40"
                  style={{ borderColor: "color-mix(in oklab, var(--c-cyan) 35%, var(--border))" }}
                >
                  <CreditCard className="h-6 w-6" style={{ color: "var(--c-cyan)" }} />
                  <div className="mt-3 text-lg font-semibold">Automated — card (Stripe)</div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Pay with a card. Credits land after Stripe confirms the charge.
                    {!stripeReady && " Connect a Stripe key to turn this on."}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode("manual")}
                  className="rounded-lg border bg-background p-5 text-left hover:bg-muted/40"
                  style={{ borderColor: "color-mix(in oklab, var(--c-green) 35%, var(--border))" }}
                >
                  <Landmark className="h-6 w-6" style={{ color: "var(--c-green)" }} />
                  <div className="mt-3 text-lg font-semibold">Manual — PayPal or bank</div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Copy the PayPal email or bank details, send payment, then email support so we can add credits.
                  </p>
                </button>
              </div>
            )}

            {addMode === "card" && (
              <div>
                {!stripeReady && (
                  <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    Stripe is not connected yet. Add a publishable key (`pk_test_` or `pk_live_`) as{" "}
                    <code>VITE_PAYMENTS_CLIENT_TOKEN</code> and the secret on the server. Until then, use manual payment.
                  </p>
                )}
                {subscriptionPackages.length > 0 && !hasSub && (
                  <>
                    <h3 className="font-mono text-xs uppercase text-muted-foreground">Subscriptions</h3>
                    <div className="mt-2 mb-5 grid gap-3 sm:grid-cols-2">
                      {subscriptionPackages.map((pkg) => (
                        <PackButton key={pkg.id} pkg={pkg} onPick={() => startCheckout(pkg)} label="Subscribe" recurring />
                      ))}
                    </div>
                  </>
                )}
                <h3 className="font-mono text-xs uppercase text-muted-foreground">One-time packs</h3>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  {onetimePackages.map((pkg) => (
                    <PackButton
                      key={pkg.id}
                      pkg={pkg}
                      onPick={() => startCheckout(pkg)}
                      label={stripeReady && pkg.price_lookup_key ? "Pay with card" : "Pay manually instead"}
                    />
                  ))}
                </div>
              </div>
            )}

            {addMode === "manual" && (
              <div className="space-y-5">
                <div>
                  <h3 className="font-mono text-xs uppercase text-muted-foreground">1. Pick a pack</h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {onetimePackages.map((pkg) => (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setManualPack(pkg)}
                        className="rounded-lg border p-3 text-left"
                        style={{
                          borderColor:
                            manualPack?.id === pkg.id
                              ? "var(--c-green)"
                              : "color-mix(in oklab, var(--c-green) 20%, var(--border))",
                        }}
                      >
                        <div className="font-semibold">{pkg.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {pkg.credits} credits · {formatPrice(pkg.price_cents, pkg.currency)}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <CopyRow label="PayPal email" value={MANUAL_BILLING.paypalEmail} />
                <CopyRow label="Support email" value={MANUAL_BILLING.supportEmail} />
                <CopyRow label="Account name" value={MANUAL_BILLING.bank.accountName} />
                <CopyRow label="Bank" value={MANUAL_BILLING.bank.bankName} />
                <CopyRow label="Account number" value={MANUAL_BILLING.bank.accountNumber} />
                <CopyRow label="Routing / sort code" value={MANUAL_BILLING.bank.routingOrSort} />
                <CopyRow label="SWIFT / BIC" value={MANUAL_BILLING.bank.swift} />
                <CopyRow label="Payment reference" value={userEmail || MANUAL_BILLING.bank.reference} />

                <p className="text-sm text-muted-foreground">
                  Send the exact pack amount. Use your Defentra login email as the payment reference. Then tell us so we
                  can credit your account (an admin confirms the transfer first).
                </p>
                <a
                  href={mailto}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-primary-foreground"
                  style={{ background: "var(--c-green)" }}
                >
                  <Mail className="h-4 w-4" /> Email {MANUAL_BILLING.supportEmail}
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {checkoutPkg && checkoutPkg.price_lookup_key && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/80 p-4 backdrop-blur">
          <div className="relative mt-8 w-full max-w-2xl rounded-lg border bg-card p-4 shadow-2xl">
            <button
              onClick={() => setCheckoutPkg(null)}
              className="absolute right-3 top-3 min-h-11 min-w-11 rounded-md p-1.5 text-muted-foreground hover:bg-muted"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mb-3 px-2">
              <div className="font-mono text-xs uppercase text-muted-foreground">// checkout</div>
              <div className="font-mono text-lg">
                {checkoutPkg.name} — {checkoutPkg.credits} credits
                {checkoutPkg.recurring_interval && <> / {checkoutPkg.recurring_interval}</>}
              </div>
            </div>
            <StripeEmbeddedCheckout
              priceId={checkoutPkg.price_lookup_key}
              credits={checkoutPkg.credits}
              packageId={checkoutPkg.id}
            />
          </div>
        </div>
      )}
    </>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-3 py-2">
      <div className="min-w-0">
        <div className="font-mono text-[10px] uppercase text-muted-foreground">{label}</div>
        <div className="truncate font-medium">{value}</div>
      </div>
      <button
        type="button"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border hover:bg-muted"
        onClick={() => copyValue(label, value)}
        aria-label={`Copy ${label}`}
      >
        <Copy className="h-4 w-4" />
      </button>
    </div>
  );
}

function PackButton({
  pkg,
  onPick,
  label,
  recurring,
}: {
  pkg: CreditPackage;
  onPick: () => void;
  label: string;
  recurring?: boolean;
}) {
  const isBest = pkg.name.toLowerCase() === "enterprise";
  return (
    <button
      type="button"
      onClick={onPick}
      className="group relative overflow-hidden rounded-lg border bg-card/80 p-4 text-left"
      style={{
        borderColor: "color-mix(in oklab, var(--c-cyan) 20%, var(--border))",
      }}
    >
      {isBest && (
        <span
          className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] uppercase"
          style={{
            backgroundColor: "color-mix(in oklab, var(--c-purple) 18%, transparent)",
            color: "var(--c-purple)",
          }}
        >
          <Sparkles className="h-3 w-3" /> Best value
        </span>
      )}
      {recurring && pkg.recurring_interval && (
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 font-mono text-[10px] uppercase">
          <Repeat className="h-3 w-3" /> {pkg.recurring_interval}ly
        </span>
      )}
      <div className="font-mono text-xs uppercase text-muted-foreground">{pkg.name}</div>
      <div className="mt-1 font-mono text-2xl font-bold" style={{ color: "var(--c-cyan)" }}>
        {pkg.credits}
      </div>
      <div className="text-sm font-semibold">{formatPrice(pkg.price_cents, pkg.currency)}</div>
      {pkg.description && <p className="mt-1 text-xs text-muted-foreground">{pkg.description}</p>}
      <div className="mt-2 inline-flex items-center gap-1 font-mono text-xs" style={{ color: "var(--c-cyan)" }}>
        <Check className="h-3 w-3" /> {label}
      </div>
    </button>
  );
}
