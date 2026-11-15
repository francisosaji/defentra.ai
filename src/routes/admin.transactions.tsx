import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";
import { listAllTransactions } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/transactions")({
  component: TransactionsPage,
});

type Tx = Awaited<ReturnType<typeof listAllTransactions>>["transactions"][number];

const REASONS = ["", "grant", "purchase", "scan_deduction", "subscription_grant", "refund", "chargeback", "adjustment"];

function TransactionsPage() {
  const load = useServerFn(listAllTransactions);
  const [rows, setRows] = useState<Tx[]>([]);
  const [q, setQ] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);

  const refresh = () => {
    setLoading(true);
    load({ data: { search: q, reason: reason || undefined, limit: 200 } })
      .then((r) => { setRows(r.transactions as Tx[]); setLoading(false); })
      .catch((e) => { toast.error(e?.message ?? "Failed"); setLoading(false); });
  };
  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, []);

  const totalIn = rows.filter((r) => r.delta > 0).reduce((s, r) => s + r.delta, 0);
  const totalOut = rows.filter((r) => r.delta < 0).reduce((s, r) => s + r.delta, 0);
  const revenue = rows
    .filter((r) => r.amount_cents && r.payment_status === "succeeded")
    .reduce((s, r) => s + (r.amount_cents ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Credits granted" value={`+${totalIn.toLocaleString()}`} accent="text-primary" />
        <Stat label="Credits spent" value={totalOut.toLocaleString()} accent="text-destructive" />
        <Stat label="Revenue (succeeded)" value={`$${(revenue / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
      </div>

      <div className="rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="font-mono text-sm font-semibold">// transactions ({rows.length})</h2>
        </div>
        <div className="p-4">
          <form onSubmit={(e) => { e.preventDefault(); refresh(); }} className="mb-4 flex flex-wrap gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search user / notes / payment ref…" className="pl-8" />
            </div>
            <select
              value={reason} onChange={(e) => setReason(e.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {REASONS.map((r) => <option key={r} value={r}>{r || "All reasons"}</option>)}
            </select>
            <Button type="submit" variant="secondary">Apply</Button>
          </form>

          {loading ? (
            <div className="py-8 text-center font-mono text-sm text-muted-foreground">Loading…</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="border-b border-border text-left font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">User</th>
                    <th className="py-2 pr-3">Reason</th>
                    <th className="py-2 pr-3 text-right">Δ Credits</th>
                    <th className="py-2 pr-3 text-right">Amount</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Reference / notes</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.id} className="border-b border-border/40 align-top">
                      <td className="py-2 pr-3 font-mono text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString()}</td>
                      <td className="py-2 pr-3">
                        <div className="font-mono text-xs">{t.user_email || t.user_id.slice(0, 8)}</div>
                        {t.user_name && <div className="text-xs text-muted-foreground">{t.user_name}</div>}
                      </td>
                      <td className="py-2 pr-3 font-mono text-xs">{t.reason}</td>
                      <td className={`py-2 pr-3 text-right font-mono font-bold ${t.delta >= 0 ? "text-primary" : "text-destructive"}`}>
                        {t.delta > 0 ? "+" : ""}{t.delta}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono text-xs">
                        {t.amount_cents != null ? `$${(t.amount_cents / 100).toFixed(2)} ${t.currency ?? ""}` : "—"}
                      </td>
                      <td className="py-2 pr-3">
                        {t.payment_status ? (
                          <span className={`rounded-md px-2 py-0.5 font-mono text-xs ${
                            t.payment_status === "succeeded" ? "bg-primary/15 text-primary"
                            : t.payment_status === "refunded" ? "bg-amber-500/15 text-amber-500"
                            : "bg-muted text-muted-foreground"
                          }`}>{t.payment_status}</span>
                        ) : <span className="font-mono text-xs text-muted-foreground">—</span>}
                      </td>
                      <td className="py-2 text-xs">
                        {t.payment_reference && <div className="font-mono text-[11px] text-muted-foreground">{t.payment_reference}</div>}
                        {t.notes && <div>{t.notes}</div>}
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr><td colSpan={7} className="py-6 text-center font-mono text-muted-foreground">No transactions found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-1 font-mono text-2xl font-bold ${accent ?? ""}`}>{value}</div>
    </div>
  );
}
