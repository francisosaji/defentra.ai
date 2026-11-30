import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { toonCardStyle } from "@/components/toon-mascot";
import {
  Award,
  BookOpen,
  Briefcase,
  GraduationCap,
  Shield,
  Sparkles,
  ExternalLink,
  Cpu,
  Network,
  Lock,
} from "lucide-react";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/francis-osaji")({
  head: () =>
    pageHead({
      title: "Francis Osaji, PhD, MBA, CISM — Founder of Defentra",
      description:
        "Meet Francis Osaji, PhD, MBA, CISM — AI security researcher, cybersecurity educator, and founder of Defentra.ai.",
      path: "/francis-osaji",
    }),
  component: FounderPage,
});

const CREDENTIALS = ["PhD", "MBA", "CISM"] as const;

const FOCUS = [
  {
    icon: Cpu,
    title: "AI security research",
    body: "Applying AI to vulnerability triage, risk prioritization, and plain-English remediation — the same ideas behind Defentra.",
  },
  {
    icon: Shield,
    title: "Authorized testing",
    body: "Evidence-based vulnerability scanning and automated penetration testing (SAST & DAST) only on assets you own or are authorized to test.",
  },
  {
    icon: Network,
    title: "Network & cloud defense",
    body: "Firewall hardening, network defense design, cloud security posture, and operational compliance for hosting and fintech systems.",
  },
  {
    icon: Lock,
    title: "Governance & compliance",
    body: "Security roadmaps, risk assessments, and frameworks aligned to NIST, ISO 27001, PCI DSS, HIPAA, and related controls.",
  },
];

const EXPERIENCE = [
  {
    role: "Founder",
    org: "Defentra.ai",
    when: "Present",
    detail:
      "Building Defentra — friendly, authorized security scanning and automated penetration testing with evidence-based findings and clear fix steps.",
  },
  {
    role: "Adjunct Professor of Cybersecurity",
    org: "Ivy Tech Community College",
    when: "2026 – Present",
    detail: "Teaching cybersecurity courses and helping the next generation of practitioners build practical defensive skills.",
  },
  {
    role: "Adjunct Professor of Cybersecurity / IT",
    org: "Salem University",
    when: "2025 – Present",
    detail:
      "Undergraduate and graduate instruction across programming, networking, cybersecurity, databases, and emerging technologies.",
  },
  {
    role: "Cyber Security Engineer",
    org: "RockPay",
    when: "2024 – Present",
    detail:
      "Security monitoring, vulnerability assessments, secure payment controls, AWS posture, incident response, and secure development collaboration for fintech platforms.",
  },
  {
    role: "Cyber Security Analyst",
    org: "Systemdigits",
    when: "2012 – 2024",
    detail:
      "Vulnerability scanning, risk analysis, firewall and endpoint defense, SIEM monitoring, incident response, access control, and hardening across Linux and Windows environments.",
  },
];

const EDUCATION = [
  {
    title: "Doctor of Philosophy (PhD)",
    detail: "Information Technology with emphasis on Information Security — University of the Cumberlands",
  },
  {
    title: "Master of Business Administration (MBA)",
    detail: "Business leadership paired with technology and security decision-making",
  },
  {
    title: "Certified Information Security Manager (CISM)",
    detail: "ISACA credential focused on security governance, risk management, and program leadership",
  },
];

const PUBLICATIONS = [
  {
    title: "Predicting cyber threat exposure in industrial IoT environments through Cybersecurity Risk Management Theory (CRMT)",
    year: "2025",
  },
  {
    title: "Establishing a Cybersecurity RoadMap in a Private Sector Organization",
    year: "2022",
  },
  {
    title: "Cybersecurity Operational-Compliance for Hostnet Systems",
    year: "2021",
  },
  {
    title: "Hardening the Firewall",
    year: "2020",
  },
  {
    title: "Cybersecurity Framework Report for Hostnet Systems LLC",
    year: "2022",
  },
  {
    title: "Network Defense System using Cisco Packet Tracer",
    year: "2020",
  },
];

function FounderPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b-2 border-[var(--toon-ink)]">
          <div className="mx-auto grid max-w-6xl items-start gap-10 px-4 py-12 sm:py-16 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--toon-ink)] bg-secondary px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-secondary-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Founder Bio
              </p>
              <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
                Francis Osaji, PhD, MBA, CISM
              </h1>
              <p className="mt-3 text-lg font-semibold text-primary">
                AI Security Researcher · Founder of Defentra
              </p>
              <p className="mt-5 max-w-2xl text-base font-medium leading-relaxed text-muted-foreground">
                Francis builds Defentra to make authorized security work clearer: evidence first, plain-language
                findings, and remediation people can actually follow. His work spans AI-assisted triage, network and
                cloud defense, security governance, and teaching cybersecurity in higher education.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {CREDENTIALS.map((c) => (
                  <span
                    key={c}
                    className="rounded-full border-2 border-[var(--toon-ink)] bg-card px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-foreground"
                  >
                    {c}
                  </span>
                ))}
                <span className="rounded-full border-2 border-[var(--toon-ink)] px-3 py-1 text-xs font-extrabold uppercase tracking-wide" style={{ background: "color-mix(in oklab, var(--c-mint) 22%, white)", color: "var(--c-mint)" }}>
                  Indianapolis, IN
                </span>
              </div>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/features" className="toon-btn bg-primary px-6 py-3 text-center text-primary-foreground">
                  Explore Defentra
                </Link>
                <a
                  href="https://www.linkedin.com/in/donfrancisosaji"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="toon-btn inline-flex items-center justify-center gap-2 bg-card px-6 py-3 text-foreground"
                >
                  LinkedIn <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </div>

            <div className="toon-card bg-secondary p-6 sm:p-8" style={toonCardStyle}>
              <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[var(--toon-ink)] bg-card">
                <Award className="h-7 w-7 text-primary" />
              </div>
              <h2 className="mt-4 font-display text-xl font-bold text-foreground">At a glance</h2>
              <ul className="mt-4 space-y-3 text-sm font-medium text-muted-foreground">
                <li>Founder of Defentra.ai — authorized scanning &amp; automated pentest</li>
                <li>14+ years in cybersecurity practice</li>
                <li>Adjunct professor of cybersecurity / IT</li>
                <li>Researcher with publications across risk, compliance, and network defense</li>
                <li>CISM-certified security leader</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">Where he focuses</h2>
          <p className="mt-3 max-w-2xl font-medium text-muted-foreground">
            Research and practice sit close together: find real exposure, explain the risk, and harden what matters.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {FOCUS.map((item) => (
              <div key={item.title} className="toon-card bg-card p-5" style={toonCardStyle}>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[var(--toon-ink)] bg-secondary">
                  <item.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mt-3 font-display text-lg font-bold text-foreground">{item.title}</h3>
                <p className="mt-2 text-sm font-medium text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y-2 border-[var(--toon-ink)] bg-secondary/30">
          <div className="mx-auto max-w-6xl px-4 py-14">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
              <Briefcase className="h-4 w-4" /> Experience
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl">Practice and teaching</h2>
            <ol className="mt-8 space-y-4">
              {EXPERIENCE.map((job) => (
                <li key={`${job.org}-${job.role}`} className="toon-card bg-card p-5 sm:p-6" style={toonCardStyle}>
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                    <h3 className="font-display text-lg font-bold text-foreground">{job.role}</h3>
                    <span className="font-mono text-xs font-bold uppercase tracking-wide text-muted-foreground">{job.when}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-primary">{job.org}</p>
                  <p className="mt-2 text-sm font-medium text-muted-foreground">{job.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14">
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
                <GraduationCap className="h-4 w-4" /> Education &amp; credentials
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-foreground">Academic and professional foundation</h2>
              <div className="mt-6 space-y-4">
                {EDUCATION.map((ed) => (
                  <div key={ed.title} className="toon-card bg-card p-5" style={toonCardStyle}>
                    <h3 className="font-display text-base font-bold text-foreground">{ed.title}</h3>
                    <p className="mt-2 text-sm font-medium text-muted-foreground">{ed.detail}</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
                <BookOpen className="h-4 w-4" /> Selected research
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-foreground">Publications &amp; studies</h2>
              <p className="mt-3 text-sm font-medium text-muted-foreground">
                Research themes include cybersecurity risk, operational compliance, firewall hardening, IoT exposure, and network defense. Selected titles:
              </p>
              <ul className="mt-6 space-y-3">
                {PUBLICATIONS.map((pub) => (
                  <li key={pub.title} className="rounded-2xl border-2 border-[var(--toon-ink)] bg-card px-4 py-3">
                    <p className="text-sm font-semibold text-foreground">{pub.title}</p>
                    <p className="mt-1 font-mono text-xs font-bold text-muted-foreground">{pub.year}</p>
                  </li>
                ))}
              </ul>
              <a
                href="https://www.researchgate.net/profile/Francis-Osaji"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"
              >
                View ResearchGate profile <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </section>

        <section className="px-4 pb-16">
          <div className="toon-card mx-auto max-w-5xl bg-secondary px-6 py-12 text-center sm:px-10" style={toonCardStyle}>
            <h2 className="font-display text-3xl font-bold text-foreground">Building Defentra</h2>
            <p className="mx-auto mt-4 max-w-2xl font-medium text-muted-foreground">
              Defentra reflects Francis&apos;s conviction that security tools should respect ownership, collect live
              evidence, and explain risk without jargon — whether you are checking a website you own or running an
              authorized Code Scan or Web App Test.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link to="/about" className="toon-btn bg-card px-6 py-3 text-foreground">
                About Defentra
              </Link>
              <Link to="/contact" className="toon-btn bg-primary px-6 py-3 text-primary-foreground">
                Contact the team
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
