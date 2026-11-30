import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { StatusPill } from "./app.index";
import type { Scan } from "@/lib/types";
import { CyberPage, CyberCard, CyberCardHeader } from "@/components/cyber-page";
import { History as HistoryIcon, Lock } from "lucide-react";

export const Route = createFileRoute("/app/scans/")({
  head: () => ({ meta: [{ title: "Scan history — Defentra" }] }),
  component: () => <AuthProvider><AppShell><HistoryPage /></AppShell></AuthProvider>,
});

function HistoryPage() {
  const { user } = useAuth();
  const [scans, setScans] = useState<Scan[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    supabase.from("scans").select("*").order("created_at", { ascending: false }).then(({ data }) => {
      setScans((data as Scan[]) ?? []); setLoading(false);
    });
  }, [user]);

  const filtered = scans.filter((s) => s.target.toLowerCase().includes(q.toLowerCase()));

  return (
    <CyberPage
      title="Scan history"
      subtitle="all assessments · chronological"
      badge="archive · encrypted"
      actions={
        <input
          placeholder="Filter by target…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-full min-h-11 rounded-md border border-input bg-card/60 px-3 py-2 text-base backdrop-blur outline-none focus:border-primary sm:w-64 sm:text-sm"
        />
      }
    >
      <CyberCard accent="var(--c-cyan)">
        <CyberCardHeader
          label="// scans.log"
          right={<><HistoryIcon className="h-3 w-3" /> {filtered.length} record{filtered.length === 1 ? "" : "s"}</>}
        />
        {loading ? (
          <div className="p-8 text-center font-mono text-sm text-muted-foreground">decrypting telemetry…</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">No scans found.</div>
        ) : (
          <>
          <div className="space-y-3 p-3 md:hidden">
            {filtered.map((s) => (
              <Link
                key={s.id}
                to="/app/scans/$scanId"
                params={{ scanId: s.id }}
                className="block rounded-2xl border border-border bg-background p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 break-all text-sm font-semibold text-foreground">{s.target}</span>
                  <StatusPill status={s.status} />
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="uppercase">{s.target_type}</span>
                  <span className="uppercase">{s.depth}</span>
                  <span>Risk {s.risk_score ?? "—"}</span>
                  <span>{new Date(s.created_at).toLocaleDateString()}</span>
                </div>
              </Link>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead
                className="border-b text-left font-mono text-xs uppercase text-muted-foreground"
                style={{ borderColor: "color-mix(in oklab, var(--c-cyan) 20%, var(--border))" }}
              >
                <tr>
                  <th className="px-4 py-2.5">Target</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Depth</th>
                  <th className="px-4 py-2.5">Risk</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Date</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr
                    key={s.id}
                    className="border-b last:border-0 transition hover:bg-muted/30"
                    style={{ borderColor: "color-mix(in oklab, var(--c-cyan) 12%, var(--border))" }}
                  >
                    <td className="px-4 py-2.5">
                      <Link
                        to="/app/scans/$scanId"
                        params={{ scanId: s.id }}
                        className="font-mono hover:underline"
                        style={{ color: "var(--c-cyan)" }}
                      >
                        {s.target}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs uppercase" style={{ color: "var(--c-violet)" }}>{s.target_type}</td>
                    <td className="px-4 py-2.5 font-mono text-xs uppercase" style={{ color: "var(--c-green)" }}>{s.depth}</td>
                    <td className="px-4 py-2.5 font-mono">
                      {s.risk_score != null ? (
                        <span style={{
                          color:
                            s.risk_score >= 75 ? "var(--c-red)" :
                            s.risk_score >= 50 ? "var(--c-amber)" :
                            s.risk_score >= 25 ? "var(--c-yellow)" :
                            "var(--c-green)",
                        }}>{s.risk_score}</span>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-2.5"><StatusPill status={s.status} /></td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{new Date(s.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        <div
          className="flex items-center justify-end border-t px-5 py-2 font-mono text-[11px] text-muted-foreground"
          style={{ borderColor: "color-mix(in oklab, var(--c-cyan) 15%, var(--border))" }}
        >
          <span className="flex items-center gap-1.5"><Lock className="h-3 w-3" /> encrypted stream</span>
        </div>
      </CyberCard>
    </CyberPage>
  );
}
