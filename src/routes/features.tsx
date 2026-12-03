import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { toonCardStyle } from "@/components/toon-mascot";
import { Network, Globe, Brain, Shield, FileSearch, Cpu } from "lucide-react";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/features")({
  head: () =>
    pageHead({
      title: "Features — Defentra",
      description: "Vulnerability scanning of websites, domains, IPs, networks, and email, plus automated penetration testing (SAST & DAST) of code and web apps you own.",
      path: "/features",
    }),
  component: FeaturesPage,
});

const features = [
  { icon: Network, title: "Network & IP reconnaissance", body: "TCP connect checks on selected ports of a verified public IP, plus HTTP/TLS when a web service answers. Private LAN ranges are not scanned from the cloud." },
  { icon: Globe, title: "Web application scanning", body: "Live checks for TLS, HTTP security headers, cookie flags, CORS, mixed content, and common exposure paths — mapped to OWASP Top 10 and API Top 10 IDs." },
  { icon: FileSearch, title: "DNS & domain hygiene", body: "SPF, DKIM, DMARC and CAA posture from live DNS, plus certificate validity on the HTTPS origin." },
  { icon: Brain, title: "AI-driven triage", body: "After evidence is collected, AI writes an executive summary. Findings themselves come from observed evidence, not invented scans." },
  { icon: Shield, title: "Mitigation playbooks", body: "Step-by-step remediation guidance with recommended open-source tools and references for every finding." },
  { icon: Cpu, title: "Three depths of analysis", body: "Quick (surface), Standard (broad coverage), and Deep (extensive analysis with maximum detail) for vulnerability scans." },
  { icon: FileSearch, title: "Code Scan (SAST)", body: "Automated penetration testing of source you own: Semgrep, Gitleaks, and dependency scanning. Git or ZIP. Code is sandboxed and deleted within 24 hours." },
  { icon: Shield, title: "Web App Test (DAST)", body: "Automated penetration testing of a verified host with OWASP ZAP. Baseline (passive) or Active (rate-capped). Never follows links to another host." },
];

function FeaturesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b border-border">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:py-20">
            <p className="text-sm font-bold text-primary">Features</p>
            <h1 className="mt-2 font-display text-3xl font-bold text-foreground sm:text-5xl">Everything you need to find &amp; fix risk</h1>
            <p className="mt-4 max-w-2xl font-medium text-muted-foreground">A focused toolkit covering the entire scan-to-mitigation lifecycle.</p>
            <Link to="/" hash="sample-report" className="toon-btn mt-5 inline-flex items-center bg-primary px-4 text-primary-foreground">Explore a sample report</Link>
          </div>
        </section>
        <section>
          <div className="mx-auto grid max-w-7xl gap-6 px-4 py-16 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="toon-card bg-card p-6" style={toonCardStyle}>
                <f.icon className="h-6 w-6 text-primary" />
                <h2 className="mt-4 font-display text-lg font-bold text-foreground">{f.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
