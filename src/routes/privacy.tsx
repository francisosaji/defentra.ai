import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { Lock } from "lucide-react";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead({
      title: "Privacy Policy — Defentra",
      description: "How Defentra collects, uses, and protects your data when you run authorized security scans.",
      path: "/privacy",
    }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-border">
          <div className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-[var(--c-mint)]/15 blur-3xl" />
          <div className="pointer-events-none absolute top-10 right-0 h-96 w-96 rounded-full bg-[var(--c-cyan)]/15 blur-3xl" />
          <div className="relative mx-auto max-w-4xl px-4 py-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 font-mono text-xs text-accent">
              <Lock className="h-3.5 w-3.5" /> LEGAL · PRIVACY POLICY
            </div>
            <h1 className="mt-4 font-mono text-4xl font-bold tracking-tight">Privacy Policy</h1>
            <p className="mt-3 text-sm text-muted-foreground">Last updated: April 28, 2026</p>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-12">
          <p className="mb-8 text-sm leading-relaxed text-muted-foreground">
            This Privacy Policy describes how Defentra ("we", "us", "our") collects, uses, and shares information when
            you use our AI-powered security scanning service. By using Defentra you also accept our{" "}
            <Link to="/terms" className="text-primary hover:underline">Terms of Service</Link>, which makes clear that
            <strong className="text-foreground"> you are fully responsible for every scan, audit, and assessment you initiate</strong>.
          </p>

          <div className="space-y-8">
            <Section title="1. Information we collect">
              <p>We collect the following categories of information:</p>
              <ul>
                <li><strong>Account data:</strong> name, email address, hashed password, authentication provider IDs.</li>
                <li><strong>Scan data:</strong> targets you submit (IP addresses, domains, URLs, network ranges, email addresses), scan depth, notes, compliance framework selection, AI-generated findings, and report metadata.</li>
                <li><strong>Usage data:</strong> login timestamps, IP address, browser/device metadata, feature usage, and credit consumption.</li>
                <li><strong>Billing data:</strong> if applicable, subscription plan, invoices, and payment-processor identifiers (we do not store full card numbers).</li>
              </ul>
            </Section>

            <Section title="2. How we use your information">
              <ul>
                <li>To operate, maintain, and improve the Service.</li>
                <li>To run your scans, generate AI vulnerability reports, and surface findings to you.</li>
                <li>To detect, prevent, and investigate abuse, fraud, or unauthorized scanning of third-party systems.</li>
                <li>To send transactional emails (account, billing, security alerts).</li>
                <li>To comply with legal obligations and respond to lawful requests from authorities.</li>
              </ul>
            </Section>

            <Section title="3. Targets you submit are your responsibility">
              <p>
                When you submit a target (IP, domain, URL, network range, or email address) you represent and warrant
                that you are authorized to scan that target. We log the targets you submit so we can deliver the
                Service, support investigations of abuse, and cooperate with law enforcement where required. For host
                scans, Defentra requires a live ownership token (DNS TXT, file, header, or HTML meta) before the scan
                runs. Legal authorization remains your responsibility.
              </p>
            </Section>

            <Section title="4. AI processing">
              <p>
                Scans collect live evidence from the target you verified (HTTP responses, TLS metadata, DNS records,
                selected TCP connect results, or a public breach-intelligence API for email). If an AI gateway is
                configured, a digest of that evidence and the derived findings may be sent solely to write an
                executive summary — not to invent additional vulnerabilities. We instruct providers not to retain
                prompts for model training. Do not include secrets in free-text notes.
              </p>
            </Section>

            <Section title="5. Sharing and disclosure">
              <p>We share information only:</p>
              <ul>
                <li>With sub-processors strictly necessary to run the Service (cloud hosting, AI inference, email delivery, payment processing) under appropriate contractual safeguards.</li>
                <li>When required by law, court order, or to respond to a valid government request.</li>
                <li>To protect the rights, property, or safety of Defentra, our users, or the public — including investigating suspected unauthorized scanning.</li>
                <li>In connection with a merger, acquisition, or asset sale, with notice to you.</li>
              </ul>
              <p>We do not sell your personal data.</p>
            </Section>

            <Section title="6. Data retention">
              <p>
                We retain account data for as long as your account is active. Scan history and findings are retained
                so you can refer back to them; you may delete individual scans at any time. Logs related to abuse
                investigations may be retained longer where required by law.
              </p>
            </Section>

            <Section title="7. Security">
              <p>
                We use industry-standard safeguards including TLS in transit, encryption at rest, role-based access
                control, and row-level security on our database. No system is perfectly secure; you are responsible
                for keeping your credentials safe and enabling multi-factor authentication.
              </p>
            </Section>

            <Section title="8. Your rights">
              <p>
                Depending on your jurisdiction (e.g. GDPR, UK GDPR, CCPA) you may have the right to access, correct,
                delete, port, or restrict the processing of your personal data, and to object to certain processing.
                To exercise these rights, <Link to="/contact" className="text-primary hover:underline">contact us</Link>.
              </p>
            </Section>

            <Section title="9. International transfers">
              <p>
                Your data may be processed in countries other than your own. Where required, we use appropriate
                transfer mechanisms (e.g. Standard Contractual Clauses) to protect your data.
              </p>
            </Section>

            <Section title="10. Children">
              <p>Defentra is not directed to children under 16, and we do not knowingly collect data from them.</p>
            </Section>

            <Section title="11. Changes">
              <p>
                We may update this Policy from time to time. Material changes will be communicated via the Service or
                by email.
              </p>
            </Section>

            <Section title="12. Contact">
              <p>
                Questions about this Policy? <Link to="/contact" className="text-primary hover:underline">Contact us</Link>.
              </p>
            </Section>
          </div>

          <div className="mt-12 flex flex-wrap gap-3 border-t border-border pt-6 font-mono text-xs">
            <Link to="/terms" className="rounded border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground">
              → Terms of Service
            </Link>
            <Link to="/acceptable-use" className="rounded border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground">
              → Acceptable Use Policy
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
