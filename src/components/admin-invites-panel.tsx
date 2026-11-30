import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, X, Mail } from "lucide-react";
import { listAdminInvites, createAdminInvite, revokeAdminInvite } from "@/lib/admin.functions";

export function AdminInvitesPanel() {
  const load = useServerFn(listAdminInvites);
  const create = useServerFn(createAdminInvite);
  const revoke = useServerFn(revokeAdminInvite);
  const [invites, setInvites] = useState<Awaited<ReturnType<typeof listAdminInvites>>["invites"]>([]);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const refresh = () =>
    load()
      .then((r) => setInvites(r.invites))
      .catch((e) => toast.error(e?.message ?? "Failed to load invites"));
  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 className="font-mono text-sm font-semibold">// admin invites</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-1 h-4 w-4" />
              Invite admin
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite another admin</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  const r = await create({ data: { email } });
                  if (r.granted) {
                    toast.success("That account already existed — they are an admin now.");
                  } else if (r.emailed) {
                    toast.success(`Invite email sent to ${email.trim().toLowerCase()}.`);
                  } else {
                    toast.success("Invite created. Copy the link if the email does not arrive.");
                  }
                  if (r.action_link) {
                    await navigator.clipboard.writeText(r.action_link);
                    toast.message("Invite link copied to clipboard.");
                  }
                  setEmail("");
                  setOpen(false);
                  refresh();
                } catch (err: any) {
                  toast.error(err?.message ?? "Failed");
                } finally {
                  setBusy(false);
                }
              }}
              className="space-y-3"
            >
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teammate@example.com"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Sends an invite email. If they already have an account, they become admin immediately. New accounts get admin access when they accept.
                </p>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={busy || !email}>
                  {busy ? "Sending…" : "Send invite"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      <div className="p-4">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-b border-border text-left font-mono text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Created</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {invites.map((i) => (
                <tr key={i.id} className="border-b border-border/40">
                  <td className="py-2 pr-3 font-mono">{i.email}</td>
                  <td className="py-2 pr-3">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-xs ${
                        i.status === "pending"
                          ? "bg-amber-500/15 text-amber-500"
                          : i.status === "accepted"
                            ? "bg-primary/15 text-primary"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {i.status}
                    </span>
                  </td>
                  <td className="py-2 pr-3 font-mono text-xs text-muted-foreground">
                    {new Date(i.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-2">
                    {i.status === "pending" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await revoke({ data: { id: i.id } });
                          toast.success("Invite revoked");
                          refresh();
                        }}
                      >
                        <X className="h-3 w-3" /> Revoke
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {invites.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center font-mono text-muted-foreground">
                    <Mail className="mx-auto mb-2 h-6 w-6 opacity-50" />
                    No invites yet. Send an email to bring in another admin.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
