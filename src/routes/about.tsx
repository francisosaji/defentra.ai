import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { ShieldCheck, ScanLine, Network, Lock, Sparkles } from "lucide-react";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/about")({
  head: () =>
    pageHead({
      title: "About Defentra — friendly security scanning",
      description:
        "Defentra is vulnerability scanning for websites, domains, IPs, networks, and email, plus automated penetration testing (SAST & DAST) of code and web apps you own.",
      path: "/about",
    }),
  component: AboutPage,
});

function AboutPage() {
  const pillars = [
    {
      icon: ScanLine,
      title: "Vulnerability scanning",
      desc: "Authorized, evidence-based checks (ports, TLS, headers, cookies, CORS, DNS, breach exposure) — not exploitation.",
    },
    {
      icon: ShieldCheck,
      title: "Vulnerability Analysis",
      desc: "Continuous discovery of CVEs, misconfigurations, and weak points across your apps and services with severity-aware reporting.",
    },
    {
      icon: Network,
      title: "Network Auditing",
      desc: "Sweep CIDR ranges and IP groups to map assets, services, and lateral-movement risks with optional CIS, NIST, PCI, ISO mapping.",
    },
    {
      icon: Lock,
      title: "System Hardening",
      desc: "Actionable remediation guidance to close gaps, tighten configurations, and harden your network against the next attack.",
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-16">
        <div className="mb-12 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-xs text-primary">
            <Sparkles className="h-3 w-3" /> ABOUT DEFENTRA
          </div>
          <h1 className="font-mono text-4xl font-bold tracking-tight md:text-5xl">
            AI security for the networks <span className="text-primary">that matter</span>.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Defentra is AI-enabled vulnerability scanning for websites, domains, IPs, networks, and
            email addresses. Separately, Code Scan and Web App Test are automated penetration testing
            (SAST &amp; DAST) of source and running apps you have verified you own. Live checks collect
            evidence; AI explains the issues in plain language and suggests how to fix them. Older
            scan types are vulnerability scanning, not a certified assessment.
          </p>
        </div>

        <section className="grid gap-4 md:grid-cols-2">
          {pillars.map((p) => (
            <div key={p.title} className="rounded-lg border border-border bg-surface p-6">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                <p.icon className="h-5 w-5" />
              </div>
              <h2 className="mb-2 font-mono text-lg font-bold">{p.title}</h2>
              <p className="text-sm text-muted-foreground">{p.desc}</p>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-lg border border-border bg-surface p-8">
          <h2 className="mb-4 font-mono text-2xl font-bold">Why Defentra exists</h2>
          <p className="text-muted-foreground">
            Security teams are outnumbered. Attack surfaces grow daily and traditional scanners produce more
            noise than insight. Defentra applies AI reasoning to security operations — correlating findings,
            prioritizing risk, and explaining how to fix it. From a single host to an entire network, every
            scan ships with structured findings, compliance mapping, and a downloadable PDF report.
          </p>
          <p className="mt-4 text-muted-foreground">
            Defentra was founded by{" "}
            <Link to="/francis-osaji" className="font-semibold text-primary hover:underline">
              Francis Osaji, PhD, MBA, CISM
            </Link>
            , an AI security researcher and cybersecurity educator.
          </p>
        </section>

        <div className="mt-12 text-center">
          <Link
            to="/signup"
            className="inline-block rounded-md border border-primary/50 bg-primary/10 px-6 py-3 font-mono text-sm font-medium text-primary hover:bg-primary/20"
          >
            $ start_securing --now
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
