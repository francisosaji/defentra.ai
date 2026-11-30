import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { pageHead } from "@/lib/site-meta";
import { SCANNER_USER_AGENT } from "@/lib/pentest-scope";

export const Route = createFileRoute("/scanner-info")({
  head: () =>
    pageHead({
      title: "DefentraScanner — scanner info",
      description: "Who DefentraScanner is, why owners may see it in logs, and how to contact us or opt out.",
      path: "/scanner-info",
    }),
  component: ScannerInfoPage,
});

function ScannerInfoPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16">
        <p className="font-mono text-xs uppercase text-primary">public · scanner identity</p>
        <h1 className="mt-2 font-display text-4xl font-bold">DefentraScanner</h1>
        <p className="mt-4 text-muted-foreground">
          Defentra runs authorized, consent-based scans. Dynamic web tests identify themselves as:
        </p>
        <pre className="mt-4 overflow-x-auto rounded-md border border-border bg-card p-4 font-mono text-sm">{SCANNER_USER_AGENT}</pre>
        <h2 className="mt-10 font-display text-2xl font-bold">Why you might see this in logs</h2>
        <p className="mt-3 text-muted-foreground">
          An account that has verified ownership of this host started a Web App Test (DAST) from Defentra.
          The scanner spiders the verified host only and does not follow redirects or links to a different host.
          Active mode uses OWASP ZAP checks and is rate-capped. It is not a denial-of-service test.
        </p>
        <h2 className="mt-10 font-display text-2xl font-bold">Opt out</h2>
        <p className="mt-3 text-muted-foreground">
          Serve a <code className="font-mono">defentra: no-scan</code> marker and Defentra will refuse to create new
          jobs against that origin. Either:
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-6 text-muted-foreground">
          <li>
            File at <code className="font-mono">/.well-known/defentra.txt</code> containing{" "}
            <code className="font-mono">defentra: no-scan</code>
          </li>
          <li>
            HTML meta tag: <code className="font-mono">{`<meta name="defentra" content="no-scan">`}</code>
          </li>
        </ul>
        <h2 className="mt-10 font-display text-2xl font-bold">Contact or report abuse</h2>
        <p className="mt-3 text-muted-foreground">
          Email <a className="text-primary underline" href="mailto:support@defentra.ai">support@defentra.ai</a> or use the{" "}
          <Link to="/report-abuse" className="text-primary underline">
            report abuse
          </Link>{" "}
          form.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
