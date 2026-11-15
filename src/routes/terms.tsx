import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { ShieldAlert, FileText } from "lucide-react";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/terms")({
  head: () =>
    pageHead({
      title: "Terms of Service — Defentra",
      description: "Defentra terms of service. You are solely responsible for every scan, audit, and assessment you run.",
      path: "/terms",
    }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-border">
          <div className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-[var(--c-cyan)]/15 blur-3xl" />
          <div className="pointer-events-none absolute top-10 right-0 h-96 w-96 rounded-full bg-[var(--c-purple)]/15 blur-3xl" />
          <div className="relative mx-auto max-w-4xl px-4 py-16">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 font-mono text-xs text-primary">
              <FileText className="h-3.5 w-3.5" /> LEGAL · TERMS OF SERVICE
            </div>
            <h1 className="mt-4 font-mono text-4xl font-bold tracking-tight">Terms of Service</h1>
            <p className="mt-3 text-sm text-muted-foreground">Last updated: April 28, 2026</p>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-12">
          <div
            className="mb-10 rounded-lg border-2 p-6"
            style={{
              borderColor: "color-mix(in oklab, var(--c-red) 50%, transparent)",
              backgroundColor: "color-mix(in oklab, var(--c-red) 8%, transparent)",
            }}
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-6 w-6 flex-shrink-0" style={{ color: "var(--c-red)" }} />
              <div>
                <h2 className="font-mono text-lg font-bold" style={{ color: "var(--c-red)" }}>
                  You are fully responsible for every scan you run.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-foreground">
                  By creating an account or running any scan, audit, or assessment on Defentra, you confirm that you
                  have <strong>explicit, written authorization</strong> from the owner of every target you submit
                  (IP address, domain, web application, network range, or email address). Unauthorized scanning of
                  systems you do not own or have permission to test is illegal in most jurisdictions and is strictly
                  prohibited on this platform.
                </p>
              </div>
            </div>
          </div>

          <div className="prose prose-invert max-w-none space-y-8">
            <Section title="1. Acceptance of terms">
              <p>
                These Terms of Service ("Terms") govern your access to and use of Defentra (the "Service"), operated
                by Defense Central. By accessing or using the Service you agree to be bound by these Terms. If you do
                not agree, do not use the Service.
              </p>
            </Section>

            <Section title="2. Authorized use only">
              <p>You may only use Defentra to scan, audit, or assess targets that:</p>
              <ul>
                <li>You personally own; or</li>
                <li>You have explicit written permission from the legal owner to test; or</li>
                <li>Are part of an authorized engagement under a signed Statement of Work, Master Services Agreement, Rules of Engagement, or equivalent legally binding document.</li>
              </ul>
              <p>
                You are solely and entirely responsible for ensuring you have such authorization <em>before</em>
                submitting any target to Defentra. For IP, domain, web app, network, and Web App Test (DAST) jobs,
                Defentra requires a live ownership token on a host you control before the job can be created or
                credits charged. Code Scan (SAST) requires an explicit ownership/authorization attestation.
                Testing is authorized-assets-only. You are responsible for having authorization. Defentra will
                suspend accounts that test assets they do not own. The technical check proves control of the
                target; it does not replace your legal duty to have authorization.
              </p>
            </Section>

            <Section title="3. Prohibited activities">
              <p>You agree NOT to use Defentra to:</p>
              <ul>
                <li>Scan, probe, audit, or attack any system, network, application, account, or email address without explicit prior authorization from its owner.</li>
                <li>Violate any applicable local, national, or international law, including but not limited to the Computer Fraud and Abuse Act (CFAA, US), the Computer Misuse Act (UK), the GDPR (EU), and equivalent legislation in other jurisdictions.</li>
                <li>Disrupt, damage, degrade, or interfere with any system, network, or service.</li>
                <li>Bypass authentication, access controls, or rate limits on any third-party service.</li>
                <li>Conduct credential stuffing, phishing, harvesting of personal data, or harassment.</li>
                <li>Use the Service to develop, distribute, or weaponize malware or exploits against unauthorized targets.</li>
                <li>Misrepresent your identity or affiliation when submitting targets.</li>
              </ul>
            </Section>

            <Section title="4. Your responsibility and indemnification">
              <p>
                <strong>You accept full and sole responsibility for every action you take on Defentra</strong>,
                including every scan, audit, report, finding, and follow-up action. You agree to indemnify, defend,
                and hold harmless Defense Central, Defentra, its officers, employees, contractors, and affiliates
                from and against any and all claims, damages, losses, liabilities, fines, penalties, costs, and
                expenses (including reasonable legal fees) arising out of or related to:
              </p>
              <ul>
                <li>Your use or misuse of the Service;</li>
                <li>Any scan, audit, or assessment you initiate;</li>
                <li>Your violation of these Terms or any applicable law;</li>
                <li>Your violation of any third party's rights, including privacy, property, or intellectual property rights;</li>
                <li>Any unauthorized access to systems you scanned through Defentra.</li>
              </ul>
            </Section>

            <Section title="5. AI-generated content disclaimer">
              <p>
                Defentra uses AI models to generate vulnerability reports, recommendations, and remediation guidance.
                AI output is provided <strong>"as is", for educational and defensive purposes only</strong>, and may
                contain errors, omissions, hallucinations, false positives, or false negatives. You must independently
                verify all findings before acting on them. Defentra is a vulnerability scanner, not a substitute for a
                hands-on security assessment by a qualified professional, or a formal compliance audit.
              </p>
            </Section>

            <Section title="6. No warranty">
              <p>
                THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
                INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND
                NON-INFRINGEMENT. WE DO NOT WARRANT THAT THE SERVICE WILL BE UNINTERRUPTED, SECURE, ERROR-FREE, OR
                THAT FINDINGS WILL BE ACCURATE OR COMPLETE.
              </p>
            </Section>

            <Section title="7. Limitation of liability">
              <p>
                TO THE MAXIMUM EXTENT PERMITTED BY LAW, DEFENSE CENTRAL AND ITS AFFILIATES SHALL NOT BE LIABLE FOR
                ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, DATA,
                USE, GOODWILL, OR OTHER INTANGIBLE LOSSES, RESULTING FROM YOUR USE OF — OR INABILITY TO USE — THE
                SERVICE. OUR TOTAL LIABILITY FOR ANY CLAIM ARISING OUT OF OR RELATING TO THE SERVICE SHALL NOT EXCEED
                THE GREATER OF (A) THE AMOUNT YOU PAID US IN THE TWELVE MONTHS PRECEDING THE CLAIM, OR (B) USD $50.
              </p>
            </Section>

            <Section title="8. Account security">
              <p>
                You are responsible for keeping your credentials confidential and for all activity that occurs under
                your account. Notify us immediately of any unauthorized use. You must enable multi-factor
                authentication where offered.
              </p>
            </Section>

            <Section title="9. Termination">
              <p>
                We may suspend or terminate your account at any time, with or without notice, if we believe you have
                violated these Terms, used the Service to scan unauthorized targets, or created risk for Defentra or
                third parties.
              </p>
            </Section>

            <Section title="10. Changes to these terms">
              <p>
                We may update these Terms from time to time. Material changes will be communicated via the Service or
                by email. Continued use of Defentra after changes take effect constitutes acceptance of the revised
                Terms.
              </p>
            </Section>

            <Section title="11. Governing law">
              <p>
                These Terms are governed by the laws of the jurisdiction in which Defense Central is established,
                without regard to its conflict-of-laws rules. Any dispute will be resolved in the competent courts of
                that jurisdiction.
              </p>
            </Section>

            <Section title="12. Contact">
              <p>
                Questions about these Terms? <Link to="/contact" className="text-primary hover:underline">Contact us</Link>.
              </p>
            </Section>
          </div>

          <div className="mt-12 flex flex-wrap gap-3 border-t border-border pt-6 font-mono text-xs">
            <Link to="/privacy" className="rounded border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground">
              → Privacy Policy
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
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground [&_strong]:text-foreground [&_em]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6">
        {children}
      </div>
    </div>
  );
}
