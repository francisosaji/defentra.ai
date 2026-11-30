import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { toonCardStyle } from "@/components/toon-mascot";
import { Target, Search, ShieldAlert, FileCheck } from "lucide-react";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/how-it-works")({
  head: () =>
    pageHead({
      title: "How it works — Defentra",
      description: "Prove you own the target, we collect live evidence, then you get plain-English findings and a PDF report.",
      path: "/how-it-works",
    }),
  component: HowItWorksPage,
});

const steps = [
  { icon: Target, title: "1. Prove you own the target", body: "Choose an IP, domain, web app URL, or network range. Generate a Defentra token and embed it on the server, cPanel, or DNS you control. We will not scan until that proof is live (email breach checks skip this step)." },
  { icon: Search, title: "2. Live evidence collection", body: "For domains and web apps, Defentra fetches HTTPS, inspects TLS and DNS, and records security headers and exposure-path status. AI is used only to summarise those results." },
  { icon: ShieldAlert, title: "3. Vulnerability mapping", body: "Observed issues are categorised, severity-rated and mapped to OWASP Top 10 / API Top 10 references." },
  { icon: FileCheck, title: "4. Mitigation report", body: "Each finding ships with concrete, step-by-step remediation guidance." },
];

function HowItWorksPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b border-border">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:py-20">
            <p className="text-sm font-bold text-primary">Process</p>
            <h1 className="mt-2 font-display text-3xl font-bold text-foreground sm:text-5xl">How it works</h1>
            <p className="mt-4 max-w-2xl font-medium text-muted-foreground">A simple four-step pipeline from target to a report you can act on. Code Scan and Web App Test add automated penetration testing (SAST & DAST) on the same authorized-assets-only rule — never against a host you have not verified.</p>
          </div>
        </section>
        <section>
          <div className="mx-auto max-w-5xl px-4 py-16">
            <ol className="space-y-6">
              {steps.map((s) => (
                <li key={s.title} className="toon-card flex items-start gap-4 bg-card p-4 sm:gap-5 sm:p-6" style={toonCardStyle}>
                  <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--toon-ink)] bg-secondary">
                    <s.icon className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-foreground">{s.title}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
