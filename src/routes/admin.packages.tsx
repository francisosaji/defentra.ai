import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { listCreditPackages, upsertCreditPackage, deleteCreditPackage } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/packages")({
  component: PackagesPage,
});

type Pkg = Awaited<ReturnType<typeof listCreditPackages>>["packages"][number];

const empty: Partial<Pkg> = {
  name: "", description: "", credits: 100, price_cents: 1000,
  currency: "USD", recurring_interval: null, price_lookup_key: "",
  sort_order: 0, active: true,
};

function PackagesPage() {
  const load = useServerFn(listCreditPackages);
  const remove = useServerFn(deleteCreditPackage);
  const [pkgs, setPkgs] = useState<Pkg[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Pkg> | null>(null);

  const refresh = () => {
    setLoading(true);
    load().then((r) => { setPkgs(r.packages as Pkg[]); setLoading(false); })
      .catch((e) => { toast.error(e?.message ?? "Failed"); setLoading(false); });
  };
  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, []);

  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 className="font-mono text-sm font-semibold">// credit packages ({pkgs.length})</h2>
        <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
          <DialogTrigger asChild>
            <Button size="sm" onClick={() => setEditing(empty)}><Plus className="mr-1 h-4 w-4" />New package</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editing?.id ? "Edit package" : "New package"}</DialogTitle>
            </DialogHeader>
            {editing && (
              <PackageForm
                initial={editing}
                onSaved={() => { setEditing(null); refresh(); }}
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
      <div className="p-4">
        {loading ? (
          <div className="py-8 text-center font-mono text-sm text-muted-foreground">Loading…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-border text-left font-mono text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Credits</th>
                  <th className="py-2 pr-3">Price</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Stripe key</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pkgs.map((p) => (
                  <tr key={p.id} className="border-b border-border/40">
                    <td className="py-3 pr-3">
                      <div className="font-medium">{p.name}</div>
                      {p.description && <div className="text-xs text-muted-foreground">{p.description}</div>}
                    </td>
                    <td className="py-3 pr-3 font-mono">{p.credits.toLocaleString()}</td>
                    <td className="py-3 pr-3 font-mono">${(p.price_cents / 100).toFixed(2)} {p.currency}</td>
                    <td className="py-3 pr-3 font-mono text-xs">
                      {p.recurring_interval ? `subscription / ${p.recurring_interval}` : "one-time"}
                    </td>
                    <td className="py-3 pr-3 font-mono text-xs text-muted-foreground">{p.price_lookup_key || "—"}</td>
                    <td className="py-3 pr-3">
                      <span className={`rounded-md px-2 py-0.5 font-mono text-xs ${
                        p.active ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                      }`}>{p.active ? "active" : "hidden"}</span>
                    </td>
                    <td className="py-3">
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="secondary" onClick={() => setEditing(p)}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm" variant="destructive"
                          onClick={async () => {
                            if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
                            try { await remove({ data: { id: p.id } }); toast.success("Deleted"); refresh(); }
                            catch (e: any) { toast.error(e?.message ?? "Failed"); }
                          }}
                        ><Trash2 className="h-3 w-3" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {pkgs.length === 0 && (
                  <tr><td colSpan={7} className="py-6 text-center font-mono text-muted-foreground">No packages yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function PackageForm({ initial, onSaved }: { initial: Partial<Pkg>; onSaved: () => void }) {
  const save = useServerFn(upsertCreditPackage);
  const [v, setV] = useState({
    id: initial.id,
    name: initial.name ?? "",
    description: initial.description ?? "",
    credits: initial.credits ?? 100,
    price_cents: initial.price_cents ?? 1000,
    currency: initial.currency ?? "USD",
    recurring_interval: (initial.recurring_interval ?? "") as string,
    price_lookup_key: initial.price_lookup_key ?? "",
    sort_order: initial.sort_order ?? 0,
    active: initial.active ?? true,
  });
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await save({
            data: {
              id: v.id,
              name: v.name,
              description: v.description || null,
              credits: Number(v.credits),
              price_cents: Number(v.price_cents),
              currency: v.currency,
              recurring_interval: (v.recurring_interval || null) as any,
              price_lookup_key: v.price_lookup_key || null,
              sort_order: Number(v.sort_order),
              active: v.active,
            },
          });
          toast.success("Saved");
          onSaved();
        } catch (e: any) { toast.error(e?.message ?? "Failed"); }
        finally { setBusy(false); }
      }}
      className="space-y-3"
    >
      <div><Label>Name *</Label><Input required value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></div>
      <div><Label>Description</Label><Textarea value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} rows={2} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Credits *</Label>
          <Input type="number" min={1} required value={v.credits} onChange={(e) => setV({ ...v, credits: e.target.value as any })} />
        </div>
        <div>
          <Label>Price (cents) *</Label>
          <Input type="number" min={0} required value={v.price_cents} onChange={(e) => setV({ ...v, price_cents: e.target.value as any })} />
          <p className="mt-1 font-mono text-[10px] text-muted-foreground">= ${(Number(v.price_cents) / 100).toFixed(2)}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Currency</Label>
          <Input maxLength={3} value={v.currency} onChange={(e) => setV({ ...v, currency: e.target.value.toUpperCase() })} />
        </div>
        <div>
          <Label>Billing</Label>
          <select
            value={v.recurring_interval}
            onChange={(e) => setV({ ...v, recurring_interval: e.target.value })}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">One-time</option>
            <option value="month">Monthly subscription</option>
            <option value="year">Yearly subscription</option>
          </select>
        </div>
      </div>
      <div>
        <Label>Stripe price lookup key</Label>
        <Input value={v.price_lookup_key} onChange={(e) => setV({ ...v, price_lookup_key: e.target.value })} placeholder="e.g. credits_500_v1" />
        <p className="mt-1 font-mono text-[10px] text-muted-foreground">
          Optional. If set, payments resolve the Stripe Price via this lookup_key.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Sort order</Label>
          <Input type="number" value={v.sort_order} onChange={(e) => setV({ ...v, sort_order: e.target.value as any })} />
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 font-mono text-sm">
            <input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
            Active (visible on pricing page)
          </label>
        </div>
      </div>
      <DialogFooter><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save package"}</Button></DialogFooter>
    </form>
  );
}
