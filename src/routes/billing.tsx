import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice, type CreditPackage } from "@/lib/credits";
import { StripeEmbeddedCheckout } from "@/components/StripeEmbeddedCheckout";
import { isStripeConfigured } from "@/lib/stripe";
import { MANUAL_BILLING, manualPaymentMailto } from "@/lib/billing-manual";
import { attachLookupKeys, fallbackPackages, resolvePackLookup } from "@/lib/billing-catalog";
import { Check, Copy, CreditCard, Landmark, Mail, Repeat, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { lovable } from "@/integrations/lovable";
import { pageHead } from "@/lib/site-meta";

type BillingSearch = { pack?: string };

export const Route = createFileRoute("/billing")({
  head: () =>
    pageHead({
      title: "Billing — Defentra",
      description: "Buy Defentra credits by card, PayPal, or bank. Sign in only when you pay by card.",
      path: "/billing",
    }),
  validateSearch: (search: Record<string, unknown>): BillingSearch => ({
    pack: typeof search.pack === "string" ? search.pack : undefined,
  }),
  component: () => (
    <AuthProvider>
      <PublicBillingPage />
    </AuthProvider>
  ),
});

function PublicBillingPage() {
  const { user, loading, signIn, signUp } = useAuth();
  const { pack: packParam } = Route.useSearch();
  const stripeReady = isStripeConfigured();
  const [packages, setPackages] = useState<CreditPackage[]>(fallbackPackages());
  const [checkoutPkg, setCheckoutPkg] = useState<CreditPackage | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signup");
  const [pendingPkg, setPendingPkg] = useState<CreditPackage | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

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

  const wanted = resolvePackLookup(packParam);
  const subscriptionPackages = packages.filter((p) => p.recurring_interval);
  const onetimePackages = useMemo(() => packages.filter((p) => !p.recurring_interval), [packages]);

  useEffect(() => {
    if (!wanted || !packages.length) return;
    const match = packages.find((p) => p.price_lookup_key === wanted);
    if (!match) return;
    if (user) setCheckoutPkg(match);
    else setPendingPkg(match);
  }, [wanted, packages, user]);

  useEffect(() => {
    if (user && pendingPkg) {
      setCheckoutPkg(pendingPkg);
      setPendingPkg(null);
    }
  }, [user, pendingPkg]);

  const startCard = (pkg: CreditPackage) => {
    if (!stripeReady) {
      toast.error("Card checkout is not connected yet. Use PayPal or bank instead.");
      setManualOpen(true);
      return;
    }
    if (!pkg.price_lookup_key) {
      toast.error("This pack is not linked to Stripe yet. Use PayPal or bank.");
      setManualOpen(true);
      return;
    }
    if (!user) {
      setPendingPkg(pkg);
      return;
    }
    setCheckoutPkg(pkg);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b border-border">
          <div className="mx-auto max-w-5xl px-4 py-10 sm:py-16">
            <p className="text-sm font-bold text-primary">Billing</p>
            <h1 className="mt-2 font-display text-3xl font-bold text-foreground sm:text-5xl">Add credits</h1>
            <p className="mt-4 max-w-2xl text-muted-foreground">
              You can review packs and send a PayPal or bank transfer without signing in. Paying by card needs an
              account so the credits land on the right balance.
            </p>
            {user && (
              <p className="mt-3 text-sm">
                Signed in as <strong>{user.email}</strong>.{" "}
                <Link to="/app/billing" className="text-primary underline">
                  Open your ledger
                </Link>
              </p>
            )}
          </div>
        </section>

        {subscriptionPackages.length > 0 && (
          <section className="mx-auto max-w-5xl px-4 pt-12">
            <h2 className="font-mono text-sm uppercase text-muted-foreground">// subscription</h2>
            <div className="mt-3 grid gap-4">
              {subscriptionPackages.map((pkg) => (
                <PackCard key={pkg.id} pkg={pkg} recurring onCard={() => startCard(pkg)} />
              ))}
            </div>
          </section>
        )}

        <section className="mx-auto max-w-5xl px-4 py-12">
          <h2 className="font-mono text-sm uppercase text-muted-foreground">// one-time packs</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {(onetimePackages.length ? onetimePackages : fallbackPackages().filter((p) => !p.recurring_interval)).map(
              (pkg) => (
                <PackCard key={pkg.id} pkg={pkg} onCard={() => startCard(pkg)} />
              ),
            )}
          </div>
        </section>

        <section className="border-t border-border bg-card/40">
          <div className="mx-auto max-w-5xl px-4 py-12">
            <h2 className="font-mono text-sm uppercase text-muted-foreground">// paypal or bank</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Send the pack amount, use your email as the payment reference, then email{" "}
              {MANUAL_BILLING.supportEmail} so we can add the credits. No login required to copy these details.
            </p>
            <button
              type="button"
              onClick={() => setManualOpen(true)}
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              <Landmark className="h-4 w-4" /> Show PayPal and bank details
            </button>
          </div>
        </section>
      </main>
      <SiteFooter />

      {pendingPkg && !user && !loading && (
        <Modal onClose={() => setPendingPkg(null)} title="Create an account to pay by card">
          <p className="mb-4 text-sm text-muted-foreground">
            {pendingPkg.name} — {pendingPkg.credits} credits ({formatPrice(pendingPkg.price_cents, pendingPkg.currency)}
            ). After you sign in, Stripe checkout opens on this page.
          </p>
          <div className="mb-4 flex gap-2">
            <button
              type="button"
              className={`min-h-11 flex-1 rounded-md border px-3 py-2 text-sm ${authMode === "signup" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              onClick={() => setAuthMode("signup")}
            >
              Create account
            </button>
            <button
              type="button"
              className={`min-h-11 flex-1 rounded-md border px-3 py-2 text-sm ${authMode === "signin" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              onClick={() => setAuthMode("signin")}
            >
              Sign in
            </button>
          </div>
          <InlineAuth mode={authMode} signIn={signIn} signUp={signUp} />
        </Modal>
      )}

      {checkoutPkg && checkoutPkg.price_lookup_key && user && (
        <Modal onClose={() => setCheckoutPkg(null)} title={`${checkoutPkg.name} — ${checkoutPkg.credits} credits`}>
          <StripeEmbeddedCheckout
            priceId={checkoutPkg.price_lookup_key}
            credits={checkoutPkg.credits}
            packageId={checkoutPkg.id}
          />
        </Modal>
      )}

      {manualOpen && (
        <Modal onClose={() => setManualOpen(false)} title="PayPal or bank transfer">
          <ManualDetails userEmail={user?.email ?? ""} packs={onetimePackages.length ? onetimePackages : fallbackPackages().filter((p) => !p.recurring_interval)} />
        </Modal>
      )}
    </div>
  );
}

function PackCard({
  pkg,
  onCard,
  recurring,
}: {
  pkg: CreditPackage;
  onCard: () => void;
  recurring?: boolean;
}) {
  const isBest = pkg.name.toLowerCase().includes("enterprise");
  return (
    <div className="relative rounded-lg border bg-card p-5">
      {isBest && (
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] uppercase text-primary">
          <Sparkles className="h-3 w-3" /> Best value
        </span>
      )}
      {recurring && pkg.recurring_interval && (
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 font-mono text-[10px] uppercase text-muted-foreground">
          <Repeat className="h-3 w-3" /> {pkg.recurring_interval}ly
        </span>
      )}
      <div className="font-mono text-xs uppercase text-muted-foreground">{pkg.name}</div>
      <div className="mt-1 font-mono text-3xl font-bold">{formatPrice(pkg.price_cents, pkg.currency)}</div>
      <div className="mt-1 font-mono text-sm text-primary">{pkg.credits} credits</div>
      {pkg.description && <p className="mt-2 text-sm text-muted-foreground">{pkg.description}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onCard}
          className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          <CreditCard className="h-4 w-4" /> Pay with card
        </button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        <Check className="mr-1 inline h-3 w-3" />
        Card checkout asks you to sign in or create an account first.
      </p>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-background/80 p-4 backdrop-blur">
      <div className="relative mt-8 w-full max-w-xl rounded-lg border bg-card p-5 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 min-h-11 min-w-11 rounded-md p-1.5 text-muted-foreground hover:bg-muted"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
        <h2 className="mb-4 pr-10 text-lg font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function InlineAuth({
  mode,
  signIn,
  signUp,
}: {
  mode: "signin" | "signup";
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: string | null }>;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState<string | null>(null);

  if (checkEmail) {
    return (
      <p className="text-sm text-muted-foreground">
        Account created for <strong className="text-foreground">{checkEmail}</strong>. Confirm the email, then sign in
        here to finish checkout.
      </p>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (mode === "signin") {
      const { error } = await signIn(email, password);
      setBusy(false);
      if (error) toast.error(error);
      return;
    }
    if (!accepted) {
      setBusy(false);
      toast.error("Please accept the Terms to continue.");
      return;
    }
    const { error } = await signUp(email, password, name);
    setBusy(false);
    if (error) {
      toast.error(error);
      return;
    }
    setCheckEmail(email);
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {mode === "signup" && (
        <label className="block text-sm">
          Display name
          <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-11 w-full rounded-md border bg-background px-3" />
        </label>
      )}
      <label className="block text-sm">
        Email
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 min-h-11 w-full rounded-md border bg-background px-3" />
      </label>
      <label className="block text-sm">
        Password
        <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 min-h-11 w-full rounded-md border bg-background px-3" />
      </label>
      {mode === "signup" && (
        <label className="flex items-start gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 h-5 w-5" />
          <span>
            I agree to the <Link to="/terms" target="_blank" className="text-primary">Terms</Link>,{" "}
            <Link to="/privacy" target="_blank" className="text-primary">Privacy</Link> and{" "}
            <Link to="/acceptable-use" target="_blank" className="text-primary">Acceptable Use Policy</Link>.
          </span>
        </label>
      )}
      <button type="submit" disabled={busy} className="min-h-11 w-full rounded-md bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50">
        {busy ? "Please wait…" : mode === "signin" ? "Sign in and continue" : "Create account and continue"}
      </button>
      <button
        type="button"
        className="min-h-11 w-full rounded-md border text-sm"
        onClick={async () => {
          const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/billing" });
          if (result.error) toast.error(result.error.message ?? "Google sign-in failed");
        }}
      >
        Continue with Google
      </button>
    </form>
  );
}

function ManualDetails({ userEmail, packs }: { userEmail: string; packs: CreditPackage[] }) {
  const [pack, setPack] = useState<CreditPackage | null>(packs[0] ?? null);
  const mailto = manualPaymentMailto({
    userEmail,
    packName: pack?.name,
    credits: pack?.credits,
  });

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`Copied ${label}`);
    } catch {
      toast.error("Could not copy");
    }
  };

  const rows = [
    ["PayPal email", MANUAL_BILLING.paypalEmail],
    ["Support email", MANUAL_BILLING.supportEmail],
    ["Account name", MANUAL_BILLING.bank.accountName],
    ["Bank", MANUAL_BILLING.bank.bankName],
    ["Account number", MANUAL_BILLING.bank.accountNumber],
    ["Routing / sort code", MANUAL_BILLING.bank.routingOrSort],
    ["SWIFT / BIC", MANUAL_BILLING.bank.swift],
    ["Payment reference", userEmail || MANUAL_BILLING.bank.reference],
  ] as const;

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2">
        {packs.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPack(p)}
            className="rounded-md border p-3 text-left text-sm"
            style={{ borderColor: pack?.id === p.id ? "var(--c-green)" : undefined }}
          >
            <div className="font-semibold">{p.name}</div>
            <div className="text-muted-foreground">
              {p.credits} credits · {formatPrice(p.price_cents, p.currency)}
            </div>
          </button>
        ))}
      </div>
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between gap-2 rounded-md border bg-background px-3 py-2">
          <div className="min-w-0">
            <div className="font-mono text-[10px] uppercase text-muted-foreground">{label}</div>
            <div className="truncate font-medium">{value}</div>
          </div>
          <button type="button" className="min-h-11 min-w-11 rounded-md border" onClick={() => copy(label, value)} aria-label={`Copy ${label}`}>
            <Copy className="mx-auto h-4 w-4" />
          </button>
        </div>
      ))}
      <a href={mailto} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
        <Mail className="h-4 w-4" /> Email {MANUAL_BILLING.supportEmail}
      </a>
    </div>
  );
}
