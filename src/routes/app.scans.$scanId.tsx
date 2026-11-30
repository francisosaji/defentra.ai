import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { SeverityBadge } from "@/components/severity-badge";
import { StatusPill } from "./app.index";
import { supabase } from "@/integrations/supabase/client";
import type { Scan, Finding, Severity } from "@/lib/types";
import { ChevronDown, ChevronRight, Download, AlertTriangle, ShieldCheck, Wrench, BookOpen } from "lucide-react";
import { downloadScanPdf, riskLabel } from "@/lib/scan-pdf";
import { SCAN_SCOPE_NOTE } from "@/lib/scan-scope";
import { PENTEST_SCOPE_NOTE } from "@/lib/pentest-scope";
import { stopPentestScan, updateFindingStatus } from "@/lib/pentest.functions";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CyberPage, CyberCard, CyberCardHeader } from "@/components/cyber-page";

export const Route = createFileRoute("/app/scans/$scanId")({
  head: () => ({ meta: [{ title: "Scan report — Defentra" }] }),
  component: ScanReportRoute,
});

const SEV_ORDER: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };

function ScanReportRoute() {
  const { scanId } = Route.useParams();
  return <AuthProvider><AppShell><ScanReportPage key={scanId} scanId={scanId} /></AppShell></AuthProvider>;
}

function ScanReportPage({ scanId }: { scanId: string }) {
  const { user, session } = useAuth();
  const stopFn = useServerFn(stopPentestScan);
  const statusFn = useServerFn(updateFindingStatus);
  const [scan, setScan] = useState<Scan | null>(null);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [filter, setFilter] = useState<Severity | "all">("all");
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [refreshError, setRefreshError] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    let nextRefresh: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      let refreshAgain = true;
      try {
        const [scanResult, findingsResult] = await Promise.all([
          supabase.from("scans").select("*").eq("id", scanId).maybeSingle(),
          supabase.from("findings").select("*").eq("scan_id", scanId),
        ]);
        if (!active) return;
        if (scanResult.error || findingsResult.error) {
          setRefreshError(true);
          return;
        }

        const nextScan = scanResult.data as Scan | null;
        setScan(nextScan);
        setRefreshError(false);
        setNotFound(nextScan === null);
        setFindings(((findingsResult.data as Finding[]) ?? []).sort(
          (a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity],
        ));
        setLastUpdatedAt(Date.now());
        refreshAgain = nextScan?.status === "running" || nextScan?.status === "pending";
      } catch {
        if (active) setRefreshError(true);
      } finally {
        if (active && refreshAgain) nextRefresh = setTimeout(load, 2500);
      }
    };

    void load();
    return () => {
      active = false;
      clearTimeout(nextRefresh);
    };
  }, [scanId, userId]);

  if (!scan) {
    return (
      <CyberPage title={notFound ? "Scan unavailable" : "Scan report"} subtitle="Scan details" badge="Scan activity">
        <p role="status" className="text-muted-foreground">
          {notFound ? "This scan is unavailable." : refreshError ? "Scan data is temporarily unavailable. Retrying…" : "Loading scan…"}
        </p>
        {notFound && <Link to="/app/scans" className="mt-3 inline-block text-primary underline">View scan history</Link>}
      </CyberPage>
    );
  }

  const counts: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  findings.forEach((f) => counts[f.severity]++);
  const visible = filter === "all" ? findings : findings.filter((f) => f.severity === filter);
  const isWorking = scan.status === "running" || scan.status === "pending";
  const isPentest = scan.target_type === "sast" || scan.target_type === "dast";
  const risk = riskLabel(scan.risk_score);
  const totalIssues = findings.length;
  const urgentCount = counts.critical + counts.high;

  return (
    <CyberPage
      title="Scan report"
      subtitle={`${scan.target_type} · ${scan.depth}`}
      badge="recon · report"
      actions={
        <>
          <Link
            to="/app/scans"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-card/60 px-3 py-2 font-mono text-xs text-muted-foreground backdrop-blur hover:text-primary"
          >
            ← scan_history
          </Link>
          {isPentest && isWorking && (
            <Button
              size="sm"
              variant="destructive"
              className="min-h-11 font-mono"
              onClick={async () => {
                if (!session) return;
                const res = await stopFn({ data: { scanId: scan.id }, headers: { Authorization: `Bearer ${session.access_token}` } });
                if (!res.ok) toast.error(res.error);
                else toast.success("Stop requested — worker will terminate this job.");
              }}
            >
              Stop job
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={isWorking}
            onClick={() => downloadScanPdf(scan, findings)}
            className="min-h-11 gap-2 font-mono"
          >
            <Download className="h-4 w-4" /> Download PDF
          </Button>
        </>
      }
    >

      <CyberCard accent="var(--c-cyan)">
        <CyberCardHeader label="// target.brief" right={<span className="font-mono">{new Date(scan.created_at).toLocaleString()}</span>} />
        <div className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="break-all font-mono text-2xl font-bold" style={{ color: "var(--c-cyan)" }}>{scan.target}</h2>
              {(scan.target_type === "domain" || scan.target_type === "webapp") && (
                <p className="mt-1 font-mono text-xs text-muted-foreground">Evidence-based scan · HTTP / TLS / DNS · no exploit payloads</p>
              )}
            </div>
            <div className="flex items-center gap-4">
              <StatusPill status={scan.status} />
              {scan.risk_score != null && (
                <div className="text-right">
                  <div className="font-mono text-xs uppercase text-muted-foreground">Risk score</div>
                  <div
                    className="font-mono text-3xl font-bold"
                    style={{
                      color:
                        scan.risk_score >= 75 ? "var(--c-red)" :
                        scan.risk_score >= 50 ? "var(--c-amber)" :
                        scan.risk_score >= 25 ? "var(--c-yellow)" :
                        "var(--c-green)",
                      textShadow: "0 0 14px currentColor",
                    }}
                  >
                    {scan.risk_score}<span className="text-base text-muted-foreground">/100</span>
                  </div>
                  <div className="font-mono text-xs uppercase" style={{ color: "var(--c-green)" }}>{risk.label}</div>
                </div>
              )}
            </div>
          </div>

          {scan.error_message && (
            <div className="mt-4 rounded border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{scan.error_message}</div>
          )}

          {!isWorking && scan.summary && (
            <div className="mt-5 rounded border border-border bg-background/50 p-4">
              <div className="mb-2 font-mono text-xs uppercase text-muted-foreground">// executive summary</div>
              <p className="text-sm leading-relaxed text-foreground/90">{scan.summary}</p>
            </div>
          )}

          {!isWorking && (
            <p className="mt-4 text-xs text-muted-foreground">{isPentest ? PENTEST_SCOPE_NOTE : SCAN_SCOPE_NOTE}</p>
          )}
        </div>
      </CyberCard>

      <section aria-label="Scan activity" className="mt-5 rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{isWorking ? "Live scan" : "Scan activity"}</h2>
          <p className="text-sm text-muted-foreground" role="status">
            {refreshError ? "Refresh failed · retrying" : isWorking ? "Updates automatically" : "Scan finished"}
          </p>
        </div>
        <ol aria-label="Scan stages" className="mt-4 grid gap-2 sm:grid-cols-3">
          {[
            { label: "Queued", active: scan.status === "pending" },
            { label: "Scanning", active: scan.status === "running" },
            {
              label: scan.status === "failed" ? "Failed" : scan.status === "stopped" ? "Stopped" : "Complete",
              active: !isWorking,
            },
          ].map(({ label, active }) => (
            <li key={label} aria-current={active ? "step" : undefined}
              className={`rounded-lg border px-3 py-2 text-sm ${active ? "border-primary bg-primary/10 font-semibold text-primary" : "border-border text-muted-foreground"}`}
            >
              {label}
              {active && <span className="sr-only"> (current stage)</span>}
            </li>
          ))}
        </ol>
        {isWorking && (
          <p className="mt-4 whitespace-pre-wrap break-words text-sm" role="status">
            {scan.summary || (scan.status === "pending" ? "Waiting for the scan to start." : "Scan running. Waiting for the next update.")}
          </p>
        )}
        {isWorking && <p className="mt-2 text-sm text-muted-foreground">Reserved credits are returned automatically if the scan cannot finish.</p>}
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <span>Findings reported <strong className="text-foreground">{totalIssues}</strong></span>
          <span>High or critical <strong className="text-foreground">{urgentCount}</strong></span>
          {lastUpdatedAt !== null && (
            <span>Last synced <time dateTime={new Date(lastUpdatedAt).toISOString()}>{new Date(lastUpdatedAt).toLocaleTimeString()}</time></span>
          )}
        </div>
      </section>

      {/* Plain-English breakdown */}
      {!isWorking && totalIssues > 0 && (
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-center gap-2 font-mono text-xs uppercase text-muted-foreground">
              <AlertTriangle className="h-4 w-4 text-sev-high" /> What we found
            </div>
            <div className="mt-2 text-2xl font-bold">{totalIssues} issue{totalIssues === 1 ? "" : "s"}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {urgentCount > 0
                ? `${urgentCount} need urgent attention (critical or high).`
                : "No urgent issues — review medium/low items at your own pace."}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-center gap-2 font-mono text-xs uppercase text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-accent" /> What it means
            </div>
            <div className="mt-2 text-sm font-semibold">{risk.label} risk</div>
            <p className="mt-1 text-xs text-muted-foreground">{risk.description}</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-center gap-2 font-mono text-xs uppercase text-muted-foreground">
              <Wrench className="h-4 w-4 text-primary" /> What to do next
            </div>
            <ol className="mt-2 ml-4 list-decimal space-y-1 text-xs text-muted-foreground">
              {counts.critical > 0 && <li>Patch the {counts.critical} critical finding{counts.critical === 1 ? "" : "s"} immediately.</li>}
              {counts.high > 0 && <li>Schedule fixes for {counts.high} high-severity issue{counts.high === 1 ? "" : "s"} this week.</li>}
              {counts.medium > 0 && <li>Plan medium issues into the next patch cycle.</li>}
              {urgentCount === 0 && counts.low + counts.info > 0 && <li>Review low/info items for hardening opportunities.</li>}
              <li>Download the PDF report to share with your team.</li>
            </ol>
          </div>
        </div>
      )}

      {/* Severity counts */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(Object.keys(counts) as Severity[]).map((sev) => (
          <button
            key={sev}
            onClick={() => setFilter(filter === sev ? "all" : sev)}
            className={`rounded-lg border bg-card p-4 text-left transition-colors ${filter === sev ? "border-primary" : "border-border hover:border-primary/40"}`}
          >
            <SeverityBadge severity={sev} />
            <div className="mt-2 font-mono text-2xl font-bold">{counts[sev]}</div>
            <div className="font-mono text-[10px] uppercase text-muted-foreground">click to filter</div>
          </button>
        ))}
      </div>

      {/* Findings */}
      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-mono text-lg font-semibold">Findings {filter !== "all" && <span className="text-muted-foreground">/ {filter}</span>}</h2>
          {filter !== "all" && <button onClick={() => setFilter("all")} className="text-xs text-primary hover:underline">clear filter</button>}
        </div>

        {isWorking && findings.length === 0 && (
          <div className="rounded-lg border border-border bg-card p-8 text-center">
            <div className="inline-flex items-center gap-2 font-mono text-sm text-primary"><span className="h-2 w-2 rounded-full bg-primary motion-safe:animate-pulse" /> Waiting for findings…</div>
            <p className="mt-2 text-xs text-muted-foreground">Findings appear here as they become available.</p>
          </div>
        )}

        {!isWorking && findings.length === 0 && (
          <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">No findings.</div>
        )}

        <div className="space-y-3">
          {visible.map((f) => {
            const isOpen = !!open[f.id];
            return (
              <div key={f.id} className="rounded-lg border border-border bg-card">
                <button onClick={() => setOpen((o) => ({ ...o, [f.id]: !isOpen }))} className="flex w-full items-start justify-between gap-3 p-4 text-left">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={f.severity} />
                      <span className="font-mono text-xs uppercase text-muted-foreground">{f.category}</span>
                    </div>
                    <h3 className="mt-2 font-semibold">{f.title}</h3>
                    {f.affected_component && <div className="mt-1 font-mono text-xs text-muted-foreground">→ {f.affected_component}</div>}
                  </div>
                  {isOpen ? <ChevronDown className="h-5 w-5 text-muted-foreground" /> : <ChevronRight className="h-5 w-5 text-muted-foreground" />}
                </button>
                {isOpen && (
                  <div className="space-y-4 border-t border-border p-4">
                    <div>
                      <div className="mb-1 flex items-center gap-2 font-mono text-xs uppercase text-muted-foreground"><BookOpen className="h-3 w-3" /> What it means</div>
                      <p className="text-sm leading-relaxed">{f.description}</p>
                    </div>
                    {f.mitigation_steps?.length > 0 && (
                      <div className="rounded border border-accent/30 bg-accent/5 p-3">
                        <div className="mb-2 flex items-center gap-2 font-mono text-xs uppercase text-accent"><Wrench className="h-3 w-3" /> How to fix it</div>
                        <ol className="ml-5 list-decimal space-y-1 text-sm">
                          {f.mitigation_steps.map((m, i) => <li key={i}>{m}</li>)}
                        </ol>
                      </div>
                    )}
                    {f.recommended_tools?.length > 0 && (
                      <div>
                        <div className="mb-1 font-mono text-xs uppercase text-muted-foreground">Suggested tools</div>
                        <div className="flex flex-wrap gap-2">
                          {f.recommended_tools.map((t, i) => <span key={i} className="rounded border border-border bg-background px-2 py-0.5 font-mono text-xs">{t}</span>)}
                        </div>
                      </div>
                    )}
                    {(f.engine_name || f.cwe_id || f.owasp_category) && (
                      <p className="font-mono text-xs text-muted-foreground">
                        {[f.engine_name, f.rule_id, f.cwe_id, f.owasp_category, f.source_engines?.join("+")].filter(Boolean).join(" · ")}
                      </p>
                    )}
                    {f.location?.snippet && (
                      <pre className="overflow-x-auto rounded bg-background p-2 font-mono text-xs">{f.location.snippet}</pre>
                    )}
                    {session && isPentest && (
                      <div className="flex flex-wrap gap-2">
                        {(["open", "false_positive", "accepted_risk"] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            className={`rounded border px-2 py-1 font-mono text-[10px] uppercase ${ (f.finding_status ?? "open") === st ? "border-primary text-primary" : "border-border text-muted-foreground"}`}
                            onClick={() => {
                              statusFn({ data: { findingId: f.id, status: st }, headers: { Authorization: `Bearer ${session.access_token}` } })
                                .then((r) => { if (!r.ok) toast.error(r.error); else setFindings((list) => list.map((x) => x.id === f.id ? { ...x, finding_status: st } : x)); });
                            }}
                          >
                            {st.replace("_", " ")}
                          </button>
                        ))}
                      </div>
                    )}
                    {f.refs?.length > 0 && (
                      <div>
                        <div className="mb-1 font-mono text-xs uppercase text-muted-foreground">References</div>
                        <ul className="space-y-1 text-xs text-muted-foreground">
                          {f.refs.map((r, i) => <li key={i} className="font-mono">{r}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </CyberPage>
  );
}
