import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import type { Scan } from "@/lib/types";
import { ScanLine, ShieldAlert, Activity, Zap, Radar, Lock, Shield } from "lucide-react";
import { useIsAdmin } from "@/lib/use-admin";

export const Route = createFileRoute("/app/")({
  head: () => ({ meta: [{ title: "Dashboard — Defentra" }] }),
  component: () => <AuthProvider><AppShell><DashboardPage /></AppShell></AuthProvider>,
});

function DashboardPage() {
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin(user);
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
    <div className="relative">
      {/* Cyber background glow blobs */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-32 -left-20 h-80 w-80 rounded-full opacity-30 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--c-cyan) 0%, transparent 70%)" }}
        />
        <div
          className="absolute top-20 right-0 h-96 w-96 rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--c-purple) 0%, transparent 70%)" }}
        />
        <div
          className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--c-green) 0%, transparent 70%)" }}
        />
      </div>

      <div className="relative mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] uppercase tracking-wider"
              style={{
                borderColor: "color-mix(in oklab, var(--c-cyan) 40%, transparent)",
                backgroundColor: "color-mix(in oklab, var(--c-cyan) 12%, transparent)",
                color: "var(--c-cyan)",
              }}
            >
              <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: "var(--c-green)" }} />
              Ready when you are
            </div>
            <h1 className="font-mono text-3xl font-bold">
              <span
                className="bg-clip-text text-transparent"
                style={{ backgroundImage: "linear-gradient(90deg, var(--c-cyan), var(--c-purple), var(--c-green))" }}
              >
                Dashboard
              </span>
            </h1>
            <p className="text-sm text-muted-foreground">// operations overview</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/app/scan/new"
              className="group relative overflow-hidden rounded-md px-5 py-2.5 font-mono text-sm font-semibold text-background shadow-lg transition hover:scale-[1.02]"
              style={{
                backgroundImage: "linear-gradient(90deg, var(--c-cyan), var(--c-purple))",
                boxShadow: "0 0 30px color-mix(in oklab, var(--c-purple) 40%, transparent)",
              }}
            >
              <Zap className="mr-1 inline h-4 w-4" />
              + New scan
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Stat
            icon={<Activity className="h-5 w-5" style={{ color: "var(--c-cyan)" }} />}
            label="Total scans"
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
            value={avgRisk || "—"}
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
            <span style={{ color: "var(--c-cyan)" }}>// recent_scans.log</span>
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Lock className="h-3 w-3" /> encrypted stream
            </span>
          </div>
          {loading ? (
            <div className="p-8 text-center font-mono text-sm text-muted-foreground">decrypting telemetry…</div>
          ) : scans.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-muted-foreground">No scans yet.</p>
              <Link to="/app/scan/new" className="mt-3 inline-block font-mono text-sm hover:underline" style={{ color: "var(--c-cyan)" }}>
                Run your first scan →
              </Link>
            </div>
          ) : (
            <ul className="divide-y" style={{ borderColor: "color-mix(in oklab, var(--c-cyan) 15%, var(--border))" }}>
              {scans.map((s) => (
                <li key={s.id}>
                  <Link
                    to="/app/scans/$scanId"
                    params={{ scanId: s.id }}
                    className="group flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-muted/30"
                  >
                    <div className="min-w-0 flex items-center gap-3">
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
