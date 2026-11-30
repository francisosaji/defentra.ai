import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import type { Scan } from "@/lib/types";
import { ScanLine, ShieldAlert, Activity, Zap, Radar } from "lucide-react";

export const Route = createFileRoute("/app/")({
  head: () => ({ meta: [{ title: "Dashboard — Defentra" }] }),
  component: () => <AuthProvider><AppShell><DashboardPage /></AppShell></AuthProvider>,
});

function DashboardPage() {
  const { user } = useAuth();
  const [scans, setScans] = useState<Scan[]>([]);
  const [criticalCount, setCriticalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: s } = await supabase.from("scans").select("*").order("created_at", { ascending: false }).limit(10);
      const { count } = await supabase.from("findings").select("id", { count: "exact", head: true }).eq("severity", "critical");
      setScans((s as Scan[]) ?? []);
      setCriticalCount(count ?? 0);
      setLoading(false);
    })();
  }, [user]);

  const completed = scans.filter((s) => s.status === "completed");
  const avgRisk = completed.length ? Math.round(completed.reduce((a, s) => a + (s.risk_score ?? 0), 0) / completed.length) : 0;

  return (
    <div className="defentra-dashboard">
      <div className="relative mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="defentra-eyebrow">Security workspace</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Dashboard</h1>
            <p className="mt-1 text-sm text-muted-foreground">Scan activity and risk at a glance.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/app/scan/new"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground hover:opacity-90"
            >
              <Zap className="mr-1 inline h-4 w-4" />
              New scan
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Stat
            icon={<Activity className="h-5 w-5" style={{ color: "var(--c-cyan)" }} />}
            label="Recent scans"
            value={scans.length}
            accent="var(--c-cyan)"
          />
          <Stat
            icon={<ShieldAlert className="h-5 w-5" style={{ color: "var(--c-red)" }} />}
            label="Critical findings"
            value={criticalCount}
            accent="var(--c-red)"
          />
          <Stat
            icon={<Radar className="h-5 w-5" style={{ color: "var(--c-purple)" }} />}
            label="Avg. risk score"
            value={completed.length ? avgRisk : "—"}
            accent="var(--c-purple)"
          />
        </div>

        <div
          className="mt-8 overflow-hidden rounded-lg border bg-card/80 backdrop-blur"
          style={{
            borderColor: "color-mix(in oklab, var(--c-cyan) 25%, var(--border))",
            boxShadow: "0 0 40px color-mix(in oklab, var(--c-cyan) 8%, transparent)",
          }}
        >
          <div
            className="flex items-center justify-between border-b px-5 py-3 font-mono text-sm"
            style={{ borderColor: "color-mix(in oklab, var(--c-cyan) 20%, var(--border))" }}
          >
            <h2 className="font-sans text-base font-semibold">Recent scans</h2>
          </div>
          {loading ? (
            <div className="p-8 text-center font-mono text-sm text-muted-foreground">Loading scans…</div>
          ) : scans.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-muted-foreground">No scans yet.</p>
              <Link to="/app/scan/new" className="mt-3 inline-block font-mono text-sm hover:underline" style={{ color: "var(--c-cyan)" }}>
                Run your first scan
              </Link>
            </div>
          ) : (
            <ul className="divide-y" style={{ borderColor: "color-mix(in oklab, var(--c-cyan) 15%, var(--border))" }}>
              {scans.map((s) => (
                <li key={s.id}>
                  <Link
                    to="/app/scans/$scanId"
                    params={{ scanId: s.id }}
                    className="group flex flex-col items-start justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-5 transition hover:bg-muted/30"
                  >
                    <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          background:
                            s.status === "completed" ? "var(--c-green)" :
                            s.status === "running" ? "var(--c-cyan)" :
                            s.status === "failed" ? "var(--c-red)" :
                            "var(--c-violet)",
                          boxShadow: `0 0 10px ${
                            s.status === "completed" ? "var(--c-green)" :
                            s.status === "running" ? "var(--c-cyan)" :
                            s.status === "failed" ? "var(--c-red)" :
                            "transparent"
                          }`,
                        }}
                      />
                      <div className="min-w-0">
                        <div className="truncate font-mono text-sm group-hover:text-foreground" style={{ color: "var(--c-cyan)" }}>
                          {s.target}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          <span style={{ color: "var(--c-violet)" }}>{s.target_type}</span> ·{" "}
                          <span style={{ color: "var(--c-green)" }}>{s.depth}</span> ·{" "}
                          {new Date(s.created_at).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {s.risk_score != null && (
                        <span className="font-mono text-sm">
                          risk:{" "}
                          <span
                            style={{
                              color:
                                s.risk_score >= 75 ? "var(--c-red)" :
                                s.risk_score >= 50 ? "var(--c-amber)" :
                                s.risk_score >= 25 ? "var(--c-yellow)" :
                                "var(--c-green)",
                            }}
                          >
                            {s.risk_score}
                          </span>
                        </span>
                      )}
                      <StatusPill status={s.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: number | string; accent: string }) {
  return (
    <div
      className="group relative overflow-hidden rounded-lg border bg-card/80 p-5 backdrop-blur transition hover:scale-[1.02]"
      style={{
        borderColor: `color-mix(in oklab, ${accent} 35%, var(--border))`,
        boxShadow: `0 0 30px color-mix(in oklab, ${accent} 12%, transparent)`,
      }}
    >
      <div
        className="absolute inset-x-0 top-0 h-px"
        style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
      />
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
        <div
          className="rounded-md p-1.5"
          style={{ backgroundColor: `color-mix(in oklab, ${accent} 15%, transparent)` }}
        >
          {icon}
        </div>
      </div>
      <div className="mt-3 font-mono text-3xl font-bold" style={{ color: accent }}>
        {value}
      </div>
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const cls: Record<string, string> = {
    completed: "bg-accent/15 text-accent border-accent/40",
    running: "bg-primary/15 text-primary border-primary/40",
    pending: "bg-muted text-muted-foreground border-border",
    failed: "bg-destructive/15 text-destructive border-destructive/40",
    stopped: "bg-destructive/15 text-destructive border-destructive/40",
  };
  return <span className={`rounded border px-2 py-0.5 font-mono text-xs uppercase ${cls[status] ?? cls.pending}`}>{status}</span>;
}
