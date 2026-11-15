import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter, useSessionUser } from "@/components/site-chrome";
import { ToonMascot } from "@/components/toon-mascot";
import { Shield, Network, Globe, Brain, Mail, Server, FileText, Coins, Code2, Globe2 } from "lucide-react";
import { pageHead, DEFAULT_DESCRIPTION, DEFAULT_TITLE } from "@/lib/site-meta";
import { SCAN_COSTS, SCAN_DEPTH_BLURBS } from "@/lib/scan-costs";
import { SIGNUP_GRANT_CREDITS } from "@/lib/credits";
import { downloadSampleReportPdf } from "@/lib/sample-report";
import type { TargetType } from "@/lib/scan-schema";

export const Route = createFileRoute("/")({
  head: () => pageHead({ title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, path: "/" }),
  component: HomePage,
});

const TERMINAL_LINES = [
  { t: "Hey! Checking an example website…", c: "text-foreground" },
  { t: "Ownership sticker: verified ✓", c: "text-[var(--c-green)]" },
  { t: "DNS + TLS + headers collected", c: "text-muted-foreground" },
  { t: "Oops — missing HSTS header", c: "text-[var(--c-orange)]" },
  { t: "Mapped to OWASP A05. Easy fix!", c: "text-[var(--c-violet)]" },
  { t: "Report ready. Risk 34 / 100", c: "text-[var(--c-mint)]" },
];

function HomePage() {
  const { user, loading } = useSessionUser();
  const isAuthed = !!user && !loading;
  const startScanClass = "toon-btn bg-primary px-6 py-3 text-center text-primary-foreground";
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="relative">
          <div className="relative mx-auto grid max-w-7xl items-center gap-8 overflow-x-clip px-4 py-10 sm:gap-12 sm:py-16 lg:grid-cols-2 lg:py-24">
            <div>
              <div className="flex flex-wrap gap-2">
                <div className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--toon-ink)] bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
                  <span className="h-2 w-2 rounded-full bg-[var(--c-green)]" />
                  AI-enabled scanning
                </div>
                <div className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--toon-ink)] px-3 py-1 text-xs font-bold" style={{ background: "color-mix(in oklab, var(--c-orange) 22%, white)", color: "var(--c-orange)" }}>
                  New · Automated pentest
                </div>
              </div>
              <h1 className="mt-5 font-display text-[2rem] font-bold leading-[1.1] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Find the wobbly bits.
                <span className="mt-1 block text-[var(--c-violet)]">Fix them with a smile.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg font-medium text-muted-foreground">
                Vulnerability scanning for websites, IPs, and emails you own — plus automated penetration testing (SAST & DAST) for your own code and verified web apps. Plain language, with steps you can actually follow.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                {isAuthed ? (
                  <Link to="/app/scan/new" className={startScanClass}>
                    Start a free scan
                  </Link>
                ) : (
                  <Link to="/signup" search={{ next: "/app/scan/new" }} className={startScanClass}>
                    Start a free scan
                  </Link>
                )}
                <Link to="/how-it-works" className="toon-btn bg-card px-6 py-3 text-center text-foreground">
                  How it works
                </Link>
              </div>
              <p className="mt-4 text-sm font-semibold text-muted-foreground">
                Authorized assets only · live evidence, not invented findings.
              </p>
              <div className="mt-6 flex flex-wrap gap-2 text-[11px] font-extrabold uppercase">
                {[
                  ["Network", "var(--c-cyan)"],
                  ["Web app", "var(--c-mint)"],
                  ["Domain", "var(--c-amber)"],
                  ["Email", "var(--c-violet)"],
                  ["Code Scan", "var(--c-mint)"],
                  ["Web App Test", "var(--c-orange)"],
                  ["OWASP", "var(--c-orange)"],
                ].map(([label, color]) => (
                  <span
                    key={label}
                    className="rounded-full border-2 border-[var(--toon-ink)] px-2.5 py-1"
                    style={{ background: `color-mix(in oklab, ${color} 22%, white)`, color }}
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative">
              <div
                className="toon-card relative rotate-1 bg-[var(--secondary)] p-0"
                style={{ border: "3px solid #1e1848", boxShadow: "8px 8px 0 #1e1848", borderRadius: "1.5rem", maxWidth: "100%" }}
              >
                <div className="flex items-center gap-2 border-b-[3px] border-[var(--toon-ink)] bg-card px-4 py-3">
                  <ToonMascot className="h-12 w-12" wave />
                  <span className="h-3.5 w-3.5 rounded-full border-2 border-[var(--toon-ink)] bg-[var(--c-red)]" />
                  <span className="h-3.5 w-3.5 rounded-full border-2 border-[var(--toon-ink)] bg-[var(--c-amber)]" />
                  <span className="h-3.5 w-3.5 rounded-full border-2 border-[var(--toon-ink)] bg-[var(--c-mint)]" />
                  <span className="ml-2 font-display text-sm font-bold">Defentra notebook</span>
                </div>
                <div className="space-y-2 bg-card p-5 text-sm font-semibold">
                  {TERMINAL_LINES.map((l) => (
                    <div key={l.t} className={`rounded-2xl border-2 border-[var(--toon-ink)] bg-background px-3 py-2 ${l.c}`}>
                      {l.t}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="px-4 pb-6">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { value: "10+", label: "Check types", color: "var(--c-cyan)" },
              { value: "SAST + DAST", label: "Automated pentest", color: "var(--c-orange)" },
              { value: "OWASP", label: "Top 10 mapped", color: "var(--c-mint)" },
              { value: "Plain English", label: "Fixes, not jargon", color: "var(--c-violet)" },
            ].map((s) => (
              <div key={s.label} className="toon-card px-4 py-6 text-center">
                <div className="font-display text-2xl font-bold sm:text-3xl" style={{ color: s.color }}>{s.value}</div>
                <div className="mt-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{s.label}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="px-4 py-10 sm:py-14">
          <div className="toon-card mx-auto max-w-7xl overflow-hidden p-0">
            <div className="grid lg:grid-cols-[1.1fr_1fr]">
              <div className="bg-secondary px-6 py-10 sm:px-10 sm:py-12">
                <p className="text-xs font-extrabold uppercase tracking-wide" style={{ color: "var(--c-orange)" }}>Automated penetration testing</p>
                <h2 className="mt-2 font-display text-3xl font-bold text-foreground sm:text-4xl">Code Scan and Web App Test, on assets you own.</h2>
                <p className="mt-4 max-w-xl font-medium text-muted-foreground">
                  Two new scan types sit next to your usual website, domain, IP, and email checks. Same credits, same PDF report, same rule: you may only test what you own or have written authorization to test.
                </p>
                <ul className="mt-5 space-y-2 text-sm font-semibold text-foreground">
                  <li>Ownership first — DNS / HTML verification for hosts, attestation for source.</li>
                  <li>Evidence-based findings — no exploit payloads, no guessing.</li>
                  <li>Sandboxed code and same-host-only web tests.</li>
                </ul>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  {isAuthed ? (
                    <Link to="/app/scan/new" className="toon-btn bg-primary px-6 py-3 text-center text-primary-foreground">
                      Start a pentest scan
                    </Link>
                  ) : (
                    <Link to="/signup" search={{ next: "/app/scan/new" }} className="toon-btn bg-primary px-6 py-3 text-center text-primary-foreground">
                      Start a pentest scan
                    </Link>
                  )}
                  <Link to="/features" className="toon-btn bg-card px-6 py-3 text-center text-foreground">
                    See all features
                  </Link>
                </div>
              </div>
              <div className="grid gap-4 bg-card p-6 sm:p-8">
                <div className="rounded-2xl border-2 border-[var(--toon-ink)] bg-background p-5">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[var(--toon-ink)]" style={{ background: "color-mix(in oklab, var(--c-mint) 22%, white)" }}>
                    <Code2 className="h-5 w-5" style={{ color: "var(--c-mint)" }} />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-bold">Code Scan (SAST)</h3>
                  <p className="mt-2 text-sm font-medium text-muted-foreground">
                    Semgrep, Gitleaks, and dependency scanning on a Git repo or ZIP you own. Workspace is isolated and deleted within 24 hours.
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-[var(--toon-ink)] bg-background p-5">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[var(--toon-ink)]" style={{ background: "color-mix(in oklab, var(--c-orange) 22%, white)" }}>
                    <Globe2 className="h-5 w-5" style={{ color: "var(--c-orange)" }} />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-bold">Web App Test (DAST)</h3>
                  <p className="mt-2 text-sm font-medium text-muted-foreground">
                    OWASP ZAP against a verified host. Baseline (passive) or Active (rate-capped). Never follows links off that host.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="mx-auto max-w-7xl px-4 py-16">
            <h2 className="font-display text-3xl font-bold text-foreground">Built for teams who like clear answers</h2>
            <p className="mt-3 max-w-2xl font-medium text-muted-foreground">Eight capabilities, including automated pentest, one cheerful workflow.</p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { icon: Code2, title: "Code Scan (SAST)", desc: "Automated pentest of source you own: Semgrep, Gitleaks, and dependencies. Git or ZIP. Deleted within 24 hours.", color: "var(--c-mint)" },
                { icon: Globe2, title: "Web App Test (DAST)", desc: "Automated pentest of a verified host with OWASP ZAP. Baseline or Active. Same-host only.", color: "var(--c-orange)" },
                { icon: Network, title: "Network recon", desc: "TCP connect checks on selected ports of a verified public IP, plus HTTP/TLS if a web service answers.", color: "var(--c-cyan)" },
                { icon: Server, title: "Network auditing", desc: "On a CIDR or range, Defentra checks the verified base public host (not every private LAN address from the cloud).", color: "var(--c-violet)" },
                { icon: Globe, title: "Web app analysis", desc: "Collect live TLS, header, cookie, CORS and DNS evidence, then map issues to OWASP Top 10.", color: "var(--c-mint)" },
                { icon: Mail, title: "Email exposure", desc: "See whether an address showed up in known breaches, with password-reset and MFA guidance.", color: "var(--c-pink)" },
                { icon: Brain, title: "Friendly triage", desc: "Findings explained in plain language, prioritised by risk.", color: "var(--c-amber)" },
                { icon: Shield, title: "Fix-it playbooks", desc: "Every finding includes concrete remediation steps.", color: "var(--c-orange)" },
              ].map((f) => (
                <div key={f.title} className="toon-card p-6 transition hover:-translate-y-1">
                  <div
                    className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--toon-ink)]"
                    style={{ backgroundColor: `color-mix(in oklab, ${f.color} 22%, white)` }}
                  >
                    <f.icon className="h-6 w-6" style={{ color: f.color }} />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-foreground">{f.title}</h3>
                  <p className="mt-2 text-sm font-medium text-muted-foreground">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-8">
          <div className="toon-card mx-auto max-w-5xl p-6 sm:p-10">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
              <FileText className="h-4 w-4" /> Sample report
            </div>
            <h2 className="mt-2 font-display text-3xl font-bold">See a sample report</h2>
            <p className="mt-3 max-w-2xl font-medium text-muted-foreground">
              Download a clearly labelled SAMPLE PDF for an example website, built by the same report generator your real scans use — fictional findings, a risk score, and fix steps. It is not a live scan of a real site.
            </p>
            <button
              type="button"
              onClick={() => downloadSampleReportPdf()}
              className="toon-btn mt-6 inline-block bg-primary px-6 py-3 text-primary-foreground"
            >
              Download sample PDF
            </button>
          </div>
        </section>

        <section className="px-4 pb-8">
          <div className="mx-auto max-w-5xl">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
              <Coins className="h-4 w-4" /> How it works / pricing
            </div>
            <h2 className="mt-2 font-display text-3xl font-bold">Three depths, paid in credits</h2>
            <p className="mt-3 max-w-2xl font-medium text-muted-foreground">
              New accounts start with {SIGNUP_GRANT_CREDITS} free credits. Each scan spends credits when it is created. If a scan does not finish, those credits are returned.
            </p>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {(["quick", "standard", "deep"] as const).map((d) => (
                <div key={d} className="toon-card p-5">
                  <h3 className="font-display text-xl font-bold">{SCAN_DEPTH_BLURBS[d].label}</h3>
                  <p className="mt-2 text-sm font-medium text-muted-foreground">{SCAN_DEPTH_BLURBS[d].summary}</p>
                  <p className="mt-3 font-mono text-xs text-muted-foreground">
                    Website / domain / IP: {SCAN_COSTS.domain[d]} credits · Email: {SCAN_COSTS.email[d]} · Network: {SCAN_COSTS.network[d]}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-6 overflow-x-auto rounded-2xl border-2 border-[var(--toon-ink)]">
              <table className="w-full min-w-[28rem] text-left text-sm">
                <thead className="bg-secondary/60 font-mono text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2">Scan type</th>
                    <th className="px-4 py-2">Quick</th>
                    <th className="px-4 py-2">Standard</th>
                    <th className="px-4 py-2">Deep</th>
                  </tr>
                </thead>
                <tbody>
                  {([
                    ["Website / domain / IP", "domain"],
                    ["Email", "email"],
                    ["Network range", "network"],
                  ] as const).map(([label, key]) => (
                    <tr key={key} className="border-t border-border">
                      <td className="px-4 py-2 font-medium">{label}</td>
                      {(["quick", "standard", "deep"] as const).map((d) => (
                        <td key={d} className="px-4 py-2 font-mono">{SCAN_COSTS[key as TargetType][d]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Code Scan (SAST) and Web App Test (DAST) credit amounts are platform-configured and shown on the scan-start screen — they are not listed here.{" "}
              Credits never expire. Packs and the Pro Monthly refill are on the{" "}
              <Link to="/pricing" className="font-bold text-primary hover:underline">pricing</Link> page.
            </p>
          </div>
        </section>

        <section className="px-4 pb-20">
          <div className="toon-card mx-auto max-w-5xl bg-secondary px-6 py-16 text-center">
            <ToonMascot className="mx-auto h-20 w-20" wave />
            <h2 className="mt-4 font-display text-3xl font-bold sm:text-4xl">Ready to poke your own stack?</h2>
            <p className="mt-3 font-medium text-muted-foreground">
              {isAuthed ? "Open a new scan and check an asset you own." : "Create an account and run your first check in minutes."}
            </p>
            {isAuthed ? (
              <Link to="/app/scan/new" className="toon-btn mt-8 inline-block bg-primary px-8 py-3 text-primary-foreground">
                Start a scan
              </Link>
            ) : (
              <Link to="/signup" search={{ next: "/app/scan/new" }} className="toon-btn mt-8 inline-block bg-primary px-8 py-3 text-primary-foreground">
                Get started free
              </Link>
            )}
            <p className="mt-6 text-xs font-medium text-muted-foreground">
              By using Defentra you agree to our{" "}
              <Link to="/terms" className="font-bold text-primary hover:underline">Terms</Link>,{" "}
              <Link to="/privacy" className="font-bold text-primary hover:underline">Privacy Policy</Link>, and{" "}
              <Link to="/acceptable-use" className="font-bold text-primary hover:underline">Acceptable Use Policy</Link>.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
