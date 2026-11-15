import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { Check, Sparkles, Repeat } from "lucide-react";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/pricing")({
  head: () =>
    pageHead({
      title: "Pricing — Defentra",
      description: "Pay-as-you-scan credits, or subscribe to Pro Monthly for automatic refills. Credits never expire.",
      path: "/pricing",
    }),
  component: PricingPage,
});

// Mirrors credit_packages + free-tier signup grant. Keep in sync with DB seed.
const subscriptions = [
  {
    name: "Pro Monthly",
    price: "$29",
    suffix: "/mo",
    credits: 600,
    desc: "600 credits added to your balance every month. Cancel anytime.",
    cta: "Start Pro",
    featured: true,
  },
];

const packs = [
  { name: "Starter", price: "$10", credits: 100, perCredit: "$0.10", desc: "For one-off assessments." },
  { name: "Pro", price: "$40", credits: 500, perCredit: "$0.08", desc: "Bigger engagements." },
  { name: "Business", price: "$120", credits: 2000, perCredit: "$0.06", desc: "Whole-team scanning." },
  { name: "Enterprise", price: "$250", credits: 5000, perCredit: "$0.05", desc: "Best value per credit.", featured: true },
];

const scanCosts = [
  { depth: "Quick", cost: "1 credit" },
  { depth: "Standard", cost: "3 credits" },
  { depth: "Deep", cost: "10 credits" },
];

function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b border-border">
          <div className="mx-auto max-w-7xl px-4 py-10 text-center sm:py-20">
            <p className="text-sm font-bold text-primary">Pricing</p>
            <h1 className="mt-2 font-display text-3xl font-bold text-foreground sm:text-5xl">
              Pay-as-you-scan credits
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
              Every new account gets 100 free credits. Top up with a one-time pack, or subscribe to Pro Monthly
              to refill automatically. Credits never expire.
            </p>
          </div>
        </section>

        {/* Subscription */}
        <section>
          <div className="mx-auto max-w-3xl px-4 pt-16">
            <h2 className="font-mono text-sm uppercase text-muted-foreground">// subscription</h2>
            <div className="mt-3 grid gap-6">
              {subscriptions.map((s) => (
                <div
                  key={s.name}
                  className={`relative rounded-lg border bg-card p-8 ${s.featured ? "border-primary/60 border-glow" : "border-border"}`}
                >
                  <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] uppercase text-primary">
                    <Repeat className="h-3 w-3" /> Recurring
                  </span>
                  <h3 className="font-mono text-xl font-semibold text-foreground">{s.name}</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="font-mono text-4xl font-bold text-foreground">{s.price}</span>
                    <span className="text-muted-foreground">{s.suffix}</span>
                  </div>
                  <div className="mt-2 font-mono text-sm text-primary">{s.credits} credits / month</div>
                  <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
                  <Link
                    to="/billing"
                    search={{ pack: "monthly" }}
                    className="mt-6 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                  >
                    {s.cta}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* One-time packs */}
        <section>
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="font-mono text-sm uppercase text-muted-foreground">// one-time packs</h2>
            <div className="mt-3 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {packs.map((p) => (
                <div
                  key={p.name}
                  className={`relative rounded-lg border bg-card p-6 ${p.featured ? "border-primary/60 border-glow" : "border-border"}`}
                >
                  {p.featured && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 font-mono text-[10px] uppercase text-accent">
                      <Sparkles className="h-3 w-3" /> Best value
                    </span>
                  )}
                  <h3 className="font-mono text-lg font-semibold">{p.name}</h3>
                  <div className="mt-3 font-mono text-3xl font-bold">{p.price}</div>
                  <div className="mt-1 font-mono text-sm text-primary">{p.credits} credits</div>
                  <div className="mt-1 font-mono text-[10px] text-muted-foreground">{p.perCredit} per credit</div>
                  <p className="mt-3 text-xs text-muted-foreground">{p.desc}</p>
                  <Link
                    to="/billing"
                    search={{ pack: p.name.toLowerCase() }}
                    className="mt-5 inline-block rounded-md border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted"
                  >
                    Buy now
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Scan costs */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-3xl px-4 py-16">
            <h2 className="font-mono text-sm uppercase text-muted-foreground">// what credits buy</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-3">
              {scanCosts.map((s) => (
                <li key={s.depth} className="rounded-md border border-border bg-card px-4 py-3">
                  <div className="font-mono text-xs uppercase text-muted-foreground">{s.depth}</div>
                  <div className="mt-1 font-mono text-lg text-primary">{s.cost}</div>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted-foreground">
              Network and email targets cost more per depth. Exact pricing is shown before each scan.
            </p>
          </div>
        </section>

        <section className="border-t border-border">
          <div className="mx-auto max-w-3xl px-4 py-16">
            <h2 className="font-mono text-sm uppercase text-muted-foreground">// FAQ</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="font-semibold">Do credits expire?</dt>
                <dd className="text-muted-foreground">No. Credits stay on your balance until you use them.</dd>
              </div>
              <div>
                <dt className="font-semibold">What if I cancel my subscription?</dt>
                <dd className="text-muted-foreground">
                  You keep all credits already on your balance and continue to have Pro access until the end of the current billing period.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">What happens on a refund or chargeback?</dt>
                <dd className="text-muted-foreground">
                  The credits granted by that payment are reversed. If you've already spent them, your balance simply drops to zero — you'll never go negative.
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
