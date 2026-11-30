import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { ShieldCheck, AlertTriangle } from "lucide-react";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/acceptable-use")({
  head: () =>
    pageHead({
      title: "Acceptable Use Policy — Defentra",
      description: "Defentra acceptable use policy: scan only what you own or are explicitly authorized to test.",
      path: "/acceptable-use",
    }),
  component: AupPage,
});

function AupPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-border">
          <div className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-[var(--c-purple)]/15 blur-3xl" />
          <div className="pointer-events-none absolute top-10 right-0 h-96 w-96 rounded-full bg-[var(--c-mint)]/15 blur-3xl" />
          <div className="relative mx-auto max-w-4xl px-4 py-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--c-purple)]/40 bg-[var(--c-purple)]/10 px-3 py-1 font-mono text-xs text-[var(--c-purple)]">
              <ShieldCheck className="h-3.5 w-3.5" /> LEGAL · ACCEPTABLE USE
            </div>
            <h1 className="mt-4 font-mono text-4xl font-bold tracking-tight">Acceptable Use Policy</h1>
            <p className="mt-3 text-sm text-muted-foreground">Last updated: April 28, 2026</p>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-12">
          <div
            className="mb-10 rounded-lg border-2 p-6"
            style={{
              borderColor: "color-mix(in oklab, var(--c-amber) 50%, transparent)",
              backgroundColor: "color-mix(in oklab, var(--c-amber) 8%, transparent)",
            }}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 flex-shrink-0" style={{ color: "var(--c-amber)" }} />
              <div>
                <h2 className="font-mono text-lg font-bold" style={{ color: "var(--c-amber)" }}>
                  Golden rule: scan only what you own or are explicitly authorized to test.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-foreground">
                  Defentra is a defensive security tool. It is your responsibility — not ours — to confirm you have
                  written authorization for every target before you submit it. Unauthorized scanning is illegal in
                  most jurisdictions and will result in immediate account termination and potential referral to law
                  enforcement.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-8">
            <Section title="1. Permitted use">
              <p>You may use Defentra to:</p>
              <ul>
                <li>Scan systems, networks, web applications, and email addresses you personally own.</li>
                <li>Scan assets belonging to your employer where you are explicitly authorized in writing (e.g. as part of an internal security team).</li>
                <li>Conduct authorized engagements under a signed Statement of Work, Master Services Agreement, Pentest Rules of Engagement, or equivalent.</li>
                <li>Run security education exercises on intentionally vulnerable lab targets you control (e.g. DVWA, Juice Shop, your own CTF infrastructure).</li>
                <li>Check the breach exposure of email addresses you personally own or have explicit consent to assess.</li>
              </ul>
            </Section>

            <Section title="2. Prohibited use">
              <p>You may NOT use Defentra to:</p>
              <ul>
                <li>Scan, probe, audit, or attack any target without prior written authorization from the legal owner.</li>
                <li>Test third-party SaaS, cloud, or hosting providers without going through their published responsible-disclosure or bug-bounty programs and respecting their scope.</li>
                <li>Conduct DoS/DDoS, brute-force, credential-stuffing, password-spraying, or volumetric attacks.</li>
                <li>Harvest personal data, scrape protected content, or violate any platform's Terms of Service.</li>
                <li>Use the Service to plan, develop, distribute, or deploy malware, ransomware, or offensive payloads against unauthorized targets.</li>
                <li>Stalk, harass, dox, or check the breach exposure of someone else's email address without their explicit consent.</li>
                <li>Bypass our rate limits, billing, or abuse-prevention controls.</li>
                <li>Resell or redistribute Defentra-generated reports as your own original work product without disclosure.</li>
              </ul>
            </Section>

            <Section title="3. You are the operator of record">
              <p>
                Every scan run from your account is attributed to you. By initiating a scan you affirm — under your
                own name and account — that:
              </p>
              <ul>
                <li>You have explicit authorization from the target's owner.</li>
                <li>The scan is lawful in your jurisdiction and the target's jurisdiction.</li>
                <li>You will act on findings ethically and responsibly.</li>
                <li>You accept full legal and financial responsibility for the consequences of the scan.</li>
              </ul>
            </Section>

            <Section title="4. Reporting abuse">
              <p>
                If you believe a Defentra user has scanned your systems without authorization, please{" "}
                <Link to="/contact" className="text-primary hover:underline">contact us</Link> with the source IP,
                timestamp (UTC), and any logs you can share. We investigate every credible report.
              </p>
            </Section>

            <Section title="5. Enforcement">
              <p>
                Violations of this policy may result in immediate suspension or termination of your account, forfeiture
                of unused credits, and referral to law enforcement. We may preserve and disclose account, scan, and
                billing data when required by law or to protect our users.
              </p>
            </Section>
          </div>

          <div className="mt-12 flex flex-wrap gap-3 border-t border-border pt-6 font-mono text-xs">
            <Link to="/terms" className="rounded border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground">
              → Terms of Service
            </Link>
            <Link to="/privacy" className="rounded border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground">
              → Privacy Policy
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="font-mono text-xl font-bold text-foreground">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6">
        {children}
      </div>
    </div>
  );
}
