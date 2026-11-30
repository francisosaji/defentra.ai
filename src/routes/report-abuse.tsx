import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ShieldAlert, CheckCircle2 } from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { submitAbuseReport } from "@/lib/abuse.functions";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/report-abuse")({
  head: () =>
    pageHead({
      title: "Report Illegal Scan — Defentra",
      description:
        "Report an illegal or unauthorised network scan you believe originated from Defentra. Submit IP addresses, evidence and incident details for investigation.",
      path: "/report-abuse",
    }),
  component: ReportAbusePage,
});

function ReportAbusePage() {
  const submit = useServerFn(submitAbuseReport);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [evidence, setEvidence] = useState("");

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const evidenceUrls = evidence
      .split(/\s|,|\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    setBusy(true);
    try {
      const res = await submit({
        data: {
          reporter_name: String(fd.get("reporter_name") ?? ""),
          reporter_email: String(fd.get("reporter_email") ?? ""),
          reporter_organization: String(fd.get("reporter_organization") ?? ""),
          suspected_ip: String(fd.get("suspected_ip") ?? ""),
          target_affected: String(fd.get("target_affected") ?? ""),
          incident_date: String(fd.get("incident_date") ?? ""),
          description: String(fd.get("description") ?? ""),
          evidence_urls: evidenceUrls,
        },
      });
      if (!res.ok) {
        toast.error(res.error || "Failed to submit report");
      } else {
        setSubmitted(true);
        toast.success("Report submitted. Thank you.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit report");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto max-w-3xl px-4 py-12">
          <div className="mb-8 flex items-start gap-3">
            <ShieldAlert className="mt-1 h-8 w-8 flex-shrink-0 text-primary" />
            <div>
              <h1 className="font-mono text-3xl font-bold text-foreground">
                Report an Illegal Scan
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                If you believe your network, systems, or accounts were scanned
                without authorisation by a user of Defentra, please report it
                here. Every report is logged with the reporter's IP address and
                investigated. Confirmed misuse results in account suspension and
                may be reported to law enforcement.
              </p>
            </div>
          </div>

          {submitted ? (
            <div className="rounded-md border border-primary/40 bg-primary/10 p-6">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 text-primary" />
                <div>
                  <h2 className="font-mono text-lg font-semibold text-foreground">
                    Report received
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Our trust &amp; safety team will review your submission and
                    contact you at the email provided if more information is
                    needed. Reference time:{" "}
                    <span className="font-mono">{new Date().toISOString()}</span>
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <form
              onSubmit={onSubmit}
              className="space-y-5 rounded-md border border-border bg-card p-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  name="reporter_name"
                  label="Your name"
                  required
                  maxLength={150}
                />
                <Field
                  name="reporter_email"
                  type="email"
                  label="Your email"
                  required
                  maxLength={255}
                />
                <Field
                  name="reporter_organization"
                  label="Organisation (optional)"
                  maxLength={200}
                />
                <Field
                  name="incident_date"
                  type="datetime-local"
                  label="Approx. date / time of incident"
                />
              </div>

              <Field
                name="suspected_ip"
                label="Source IP address you observed (optional)"
                placeholder="e.g. 203.0.113.42"
                maxLength={100}
                hint="The IP that scanned you, if known. We will cross-reference with our scan logs."
              />

              <Field
                name="target_affected"
                label="What was scanned (your IP, domain, system, account)"
                required
                maxLength={500}
                placeholder="e.g. corp.example.com / 198.51.100.0/24"
              />

              <label className="block">
                <span className="mb-1 block font-mono text-xs uppercase text-muted-foreground">
                  Describe the incident *
                </span>
                <textarea
                  name="description"
                  required
                  minLength={20}
                  maxLength={5000}
                  rows={6}
                  placeholder="What happened, when did it start, what evidence do you have (log lines, port scans, requests)…"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-mono text-xs uppercase text-muted-foreground">
                  Evidence links (optional)
                </span>
                <textarea
                  value={evidence}
                  onChange={(e) => setEvidence(e.target.value)}
                  rows={3}
                  placeholder="One URL per line — pastebin, log host, screenshot link, etc."
                  className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                />
                <span className="mt-1 block text-xs text-muted-foreground">
                  Up to 10 URLs.
                </span>
              </label>

              <div className="rounded-md border border-border bg-background/60 p-3 text-xs text-muted-foreground">
                For your protection and to deter false reports, your IP address
                and browser user-agent are logged when you submit this form.
              </div>

              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Submitting…" : "Submit report"}
              </Button>
            </form>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function Field(props: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  maxLength?: number;
  placeholder?: string;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono text-xs uppercase text-muted-foreground">
        {props.label}
        {props.required ? " *" : ""}
      </span>
      <input
        name={props.name}
        type={props.type ?? "text"}
        required={props.required}
        maxLength={props.maxLength}
        placeholder={props.placeholder}
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
      />
      {props.hint ? (
        <span className="mt-1 block text-xs text-muted-foreground">
          {props.hint}
        </span>
      ) : null}
    </label>
  );
}
