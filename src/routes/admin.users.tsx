import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Search, Plus, Minus, Shield, History, Ban, CheckCircle2, KeyRound, Mail, Banknote } from "lucide-react";
import { useAuth } from "@/lib/auth";
import {
  listAdminUsers, adminAdjustCredits, adminSetCredits, adminUpdateProfile,
  adminToggleAdmin, adminSetUserBan, listUserTransactions,
  adminGrantPaidCredits, adminUpdateEmail, adminSetPassword, adminSendPasswordReset,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/users")({
  component: UsersPage,
});

export type AdminUser = Awaited<ReturnType<typeof listAdminUsers>>["users"][number];

export function UsersPage() {
  const load = useServerFn(listAdminUsers);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [staff, setStaff] = useState<AdminUser[]>([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "admins" | "users">("all");
  const [loading, setLoading] = useState(true);

  const refresh = () => {
    setLoading(true);
    load({ data: { search: q } })
      .then((r) => {
        setUsers(r?.users ?? []);
        setStaff(r?.staff ?? (r?.users ?? []).filter((u) => u.is_admin));
        setLoading(false);
      })
      .catch((e) => { toast.error(e?.message ?? "Failed to load"); setUsers([]); setStaff([]); setLoading(false); });
  };
  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, []);

  const visible = users.filter((u) => {
    if (filter === "admins") return u.is_admin;
    if (filter === "users") return !u.is_admin;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="font-mono text-sm font-semibold">// staff admins ({staff.length})</h2>
          <p className="hidden text-xs text-muted-foreground sm:block">
            Every admin account is listed here, including yours.
          </p>
        </div>
        <div className="overflow-x-auto p-4">
          {loading ? (
            <div className="py-4 text-center font-mono text-sm text-muted-foreground">Loading…</div>
          ) : staff.length === 0 ? (
            <p className="font-mono text-sm text-muted-foreground">No admin accounts found.</p>
          ) : (
            <table className="w-full min-w-[480px] text-sm">
              <thead className="border-b border-border text-left font-mono text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Admin</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2">Credits</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((u) => (
                  <tr key={u.id} className="border-b border-border/40">
                    <td className="py-2 pr-3">
                      <div className="font-medium">{u.display_name || u.full_name || "—"}</div>
                      <div className="font-mono text-xs text-muted-foreground">{u.email}</div>
                    </td>
                    <td className="py-2 pr-3">
                      {u.is_super_admin ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-primary/15 px-2 py-0.5 font-mono text-xs text-primary">
                          <Shield className="h-3 w-3" /> super admin
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-primary/15 px-2 py-0.5 font-mono text-xs text-primary">
                          <Shield className="h-3 w-3" /> admin
                        </span>
                      )}
                    </td>
                    <td className="py-2 font-mono">{u.balance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 className="font-mono text-sm font-semibold">// users ({visible.length})</h2>
        <p className="hidden text-xs text-muted-foreground sm:block">
          Search, grant paid credits, update email, or reset a password.
        </p>
      </div>
      <div className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); refresh(); }} className="mb-4 flex flex-wrap gap-2">
          <div className="relative min-w-[12rem] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email / name…" className="pl-8" />
          </div>
          <Button type="submit" variant="secondary">Search</Button>
          <div className="flex gap-1">
            {([
              ["all", "All"],
              ["admins", "Admins"],
              ["users", "Users"],
            ] as const).map(([id, label]) => (
              <Button
                key={id}
                type="button"
                size="sm"
                variant={filter === id ? "default" : "outline"}
                onClick={() => setFilter(id)}
              >
                {label}
              </Button>
            ))}
          </div>
        </form>
        {loading ? (
          <div className="py-8 text-center font-mono text-sm text-muted-foreground">Loading…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-border text-left font-mono text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">User</th>
                  <th className="py-2 pr-3">Credits</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Joined</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((u) => <UserRow key={u.id} user={u} onChanged={refresh} />)}
                {visible.length === 0 && (
                  <tr><td colSpan={5} className="py-6 text-center font-mono text-muted-foreground">No users.</td></tr>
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

function UserRow({ user, onChanged }: { user: AdminUser; onChanged: () => void }) {
  const { user: me } = useAuth();
  const adjust = useServerFn(adminAdjustCredits);
  const setBal = useServerFn(adminSetCredits);
  const updProfile = useServerFn(adminUpdateProfile);
  const toggle = useServerFn(adminToggleAdmin);
  const setBan = useServerFn(adminSetUserBan);
  const listTx = useServerFn(listUserTransactions);
  const grantPaid = useServerFn(adminGrantPaidCredits);
  const updEmail = useServerFn(adminUpdateEmail);
  const setPw = useServerFn(adminSetPassword);
  const sendReset = useServerFn(adminSendPasswordReset);

  const [editOpen, setEditOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [txOpen, setTxOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const isSelf = me?.id === user.id;
  const isBanned = !!user.banned_until && new Date(user.banned_until) > new Date();

  const quick = async (delta: number) => {
    setBusy(true);
    try {
      const r = await adjust({ data: { user_id: user.id, delta, reason: `Quick ${delta > 0 ? "+" : ""}${delta}` } });
      toast.success(`Balance: ${r.balance}`);
      onChanged();
    } catch (e: any) { toast.error(e?.message ?? "Failed"); }
    finally { setBusy(false); }
  };

  return (
    <tr className="border-b border-border/40 align-top">
      <td className="py-3 pr-3">
        <div className="font-medium">{user.display_name || user.full_name || "—"}</div>
        <div className="font-mono text-xs text-muted-foreground">{user.email}</div>
        {user.company && <div className="text-xs text-muted-foreground">{user.company}</div>}
        {isBanned && (
          <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-destructive/15 px-2 py-0.5 font-mono text-xs text-destructive">
            <Ban className="h-3 w-3" /> suspended
          </span>
        )}
      </td>

      <td className="py-3 pr-3 font-mono font-bold">{user.balance}</td>
      <td className="py-3 pr-3">
        {user.is_super_admin ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-primary/15 px-2 py-0.5 font-mono text-xs text-primary">
            <Shield className="h-3 w-3" /> super admin
          </span>
        ) : user.is_admin ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-primary/15 px-2 py-0.5 font-mono text-xs text-primary">
            <Shield className="h-3 w-3" /> admin
          </span>
        ) : <span className="font-mono text-xs text-muted-foreground">user</span>}
      </td>
      <td className="py-3 pr-3 font-mono text-xs text-muted-foreground">
        {new Date(user.created_at).toLocaleDateString()}
      </td>
      <td className="py-3">
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => quick(10)}><Plus className="h-3 w-3" />10</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => quick(-10)}><Minus className="h-3 w-3" />10</Button>
          <Button size="sm" variant="secondary" onClick={() => setPayOpen(true)}><Banknote className="h-3 w-3" /> Paid</Button>
          <Button size="sm" variant="secondary" onClick={() => setCreditsOpen(true)}>Set</Button>
          <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}><Mail className="h-3 w-3" /> Edit</Button>
          <Button size="sm" variant="secondary" onClick={() => setPwOpen(true)}><KeyRound className="h-3 w-3" /> Password</Button>
          <Button size="sm" variant="ghost" onClick={() => setTxOpen(true)}><History className="h-3 w-3" /></Button>
          <Button
            size="sm"
            variant={user.is_admin ? "destructive" : "default"}
            disabled={isSelf || user.is_super_admin}
            title={user.is_super_admin ? "Platform owner cannot be demoted" : isSelf ? "You cannot change your own role" : ""}
            onClick={async () => {
              if (!confirm(user.is_admin ? "Remove admin role?" : "Promote to admin?")) return;
              setBusy(true);
              try {
                await toggle({ data: { user_id: user.id, make_admin: !user.is_admin } });
                toast.success("Role updated"); onChanged();
              } catch (e: any) { toast.error(e?.message ?? "Failed"); }
              finally { setBusy(false); }
            }}
          >{user.is_admin ? "Demote" : "Promote"}</Button>
          <Button
            size="sm"
            variant={isBanned ? "outline" : "destructive"}
            disabled={isSelf || busy || user.is_super_admin}
            title={user.is_super_admin ? "Platform owner cannot be suspended" : isSelf ? "You cannot suspend your own account" : ""}
            onClick={async () => {
              const action = isBanned ? "unsuspend" : "suspend";
              if (!confirm(isBanned ? "Unblock this user?" : "Suspend / block this user? They will be unable to sign in.")) return;
              setBusy(true);
              try {
                await setBan({ data: { user_id: user.id, action } });
                toast.success(isBanned ? "User unblocked" : "User suspended");
                onChanged();
              } catch (e: any) { toast.error(e?.message ?? "Failed"); }
              finally { setBusy(false); }
            }}
          >
            {isBanned ? (<><CheckCircle2 className="h-3 w-3" />Unblock</>) : (<><Ban className="h-3 w-3" />Suspend</>)}
          </Button>
        </div>

        <Dialog open={payOpen} onOpenChange={setPayOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Grant credits after payment — {user.email}</DialogTitle></DialogHeader>
            <GrantPaidForm current={user.balance} onSubmit={async (v) => {
              const r = await grantPaid({ data: { user_id: user.id, ...v, confirmed_paid: true as const } });
              toast.success(`Granted ${v.credits} credits. Balance: ${r.balance}`);
              setPayOpen(false); onChanged();
            }} />
          </DialogContent>
        </Dialog>

        <Dialog open={creditsOpen} onOpenChange={setCreditsOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Set credits — {user.email}</DialogTitle></DialogHeader>
            <SetCreditsForm current={user.balance} onSubmit={async (n) => {
              const r = await setBal({ data: { user_id: user.id, target_balance: n } });
              toast.success(`Balance set to ${r.balance}`);
              setCreditsOpen(false); onChanged();
            }} />
          </DialogContent>
        </Dialog>

        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Edit user — {user.email}</DialogTitle></DialogHeader>
            <EditUserForm
              user={user}
              onSubmitProfile={async (v) => {
                await updProfile({ data: { user_id: user.id, ...v } });
                toast.success("Profile updated");
                onChanged();
              }}
              onSubmitEmail={async (email) => {
                await updEmail({ data: { user_id: user.id, email } });
                toast.success(`Email updated to ${email}`);
                setEditOpen(false); onChanged();
              }}
            />
          </DialogContent>
        </Dialog>

        <Dialog open={pwOpen} onOpenChange={setPwOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Reset password — {user.email}</DialogTitle></DialogHeader>
            <PasswordForm
              onSet={async (password) => {
                await setPw({ data: { user_id: user.id, password } });
                toast.success("Password updated. Share it with the user over a private channel, then ask them to change it.");
                setPwOpen(false);
              }}
              onSendLink={async () => {
                const r = await sendReset({ data: { user_id: user.id } });
                if (r.action_link) {
                  await navigator.clipboard.writeText(r.action_link);
                  toast.success(`Recovery link copied for ${r.email}`);
                } else {
                  toast.success(`Recovery email generated for ${r.email}`);
                }
              }}
            />
          </DialogContent>
        </Dialog>

        <Dialog open={txOpen} onOpenChange={setTxOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>Credit history — {user.email}</DialogTitle></DialogHeader>
            <TxList userId={user.id} loader={listTx} />
          </DialogContent>
        </Dialog>
      </td>
    </tr>
  );
}

function GrantPaidForm({
  current,
  onSubmit,
}: {
  current: number;
  onSubmit: (v: {
    credits: number;
    payment_reference: string;
    payment_provider: "manual" | "stripe" | "paypal" | "venmo";
    amount_cents?: number;
    notes?: string;
  }) => Promise<void>;
}) {
  const [credits, setCredits] = useState("100");
  const [ref, setRef] = useState("");
  const [provider, setProvider] = useState<"manual" | "stripe" | "paypal" | "venmo">("manual");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const n = parseInt(credits, 10);
        if (!Number.isFinite(n) || n < 1) { toast.error("Enter credits to grant"); return; }
        if (ref.trim().length < 3) { toast.error("Enter a payment reference (receipt, Stripe ID, bank memo)"); return; }
        if (!confirmed) { toast.error("Confirm the payment landed before granting credits"); return; }
        const cents = amount.trim() ? Math.round(Number(amount) * 100) : undefined;
        setBusy(true);
        try {
          await onSubmit({
            credits: n,
            payment_reference: ref.trim(),
            payment_provider: provider,
            amount_cents: Number.isFinite(cents) ? cents : undefined,
            notes: notes.trim() || undefined,
          });
        } catch (err: any) { toast.error(err?.message ?? "Failed"); }
        finally { setBusy(false); }
      }}
      className="space-y-3"
    >
      <p className="text-xs text-muted-foreground">
        Use this after you have confirmed a bank transfer, PayPal, Venmo, or other off-platform payment. The grant is logged on the user’s credit history.
      </p>
      <div>
        <Label>Credits to add</Label>
        <Input type="number" min={1} required value={credits} onChange={(e) => setCredits(e.target.value)} />
        <p className="mt-1 font-mono text-xs text-muted-foreground">Current balance: {current}</p>
      </div>
      <div>
        <Label>Payment method</Label>
        <select
          className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          value={provider}
          onChange={(e) => setProvider(e.target.value as typeof provider)}
        >
          <option value="manual">Manual / bank</option>
          <option value="paypal">PayPal</option>
          <option value="venmo">Venmo</option>
          <option value="stripe">Stripe</option>
        </select>
      </div>
      <div>
        <Label>Payment reference</Label>
        <Input required minLength={3} value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Receipt #, txn ID, or memo" />
      </div>
      <div>
        <Label>Amount paid (USD, optional)</Label>
        <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="40.00" />
      </div>
      <div>
        <Label>Notes (optional)</Label>
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Pro pack, paid via Zelle" />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" />
        <span>I confirm this payment has cleared and I am authorised to grant these credits.</span>
      </label>
      <DialogFooter><Button type="submit" disabled={busy || !confirmed}>{busy ? "Granting…" : "Grant credits"}</Button></DialogFooter>
    </form>
  );
}

function SetCreditsForm({ current, onSubmit }: { current: number; onSubmit: (n: number) => Promise<void> }) {
  const [v, setV] = useState(String(current));
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const n = parseInt(v, 10);
        if (Number.isNaN(n) || n < 0) { toast.error("Enter a valid non-negative number"); return; }
        setBusy(true);
        try { await onSubmit(n); } catch (err: any) { toast.error(err?.message ?? "Failed"); }
        finally { setBusy(false); }
      }}
      className="space-y-3"
    >
      <div>
        <Label>New balance</Label>
        <Input type="number" min={0} value={v} onChange={(e) => setV(e.target.value)} />
        <p className="mt-1 font-mono text-xs text-muted-foreground">Current: {current}</p>
      </div>
      <DialogFooter><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Set balance"}</Button></DialogFooter>
    </form>
  );
}

function EditUserForm({
  user,
  onSubmitProfile,
  onSubmitEmail,
}: {
  user: AdminUser;
  onSubmitProfile: (v: { display_name: string; full_name: string; company: string }) => Promise<void>;
  onSubmitEmail: (email: string) => Promise<void>;
}) {
  const [display, setDisplay] = useState(user.display_name ?? "");
  const [full, setFull] = useState(user.full_name ?? "");
  const [company, setCompany] = useState(user.company ?? "");
  const [email, setEmail] = useState(user.email);
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-6">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try { await onSubmitProfile({ display_name: display, full_name: full, company }); }
          catch (err: any) { toast.error(err?.message ?? "Failed"); }
          finally { setBusy(false); }
        }}
        className="space-y-3"
      >
        <div><Label>Display name</Label><Input value={display} onChange={(e) => setDisplay(e.target.value)} /></div>
        <div><Label>Full name</Label><Input value={full} onChange={(e) => setFull(e.target.value)} /></div>
        <div><Label>Company</Label><Input value={company} onChange={(e) => setCompany(e.target.value)} /></div>
        <DialogFooter><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save profile"}</Button></DialogFooter>
      </form>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (email.trim().toLowerCase() === user.email.toLowerCase()) { toast.error("Enter a different email"); return; }
          if (!confirm(`Change login email from ${user.email} to ${email.trim().toLowerCase()}? They will sign in with the new address.`)) return;
          setBusy(true);
          try { await onSubmitEmail(email.trim()); }
          catch (err: any) { toast.error(err?.message ?? "Failed"); }
          finally { setBusy(false); }
        }}
        className="space-y-3 border-t border-border pt-4"
      >
        <div>
          <Label>Login email</Label>
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <p className="mt-1 text-xs text-muted-foreground">Marks the new address as confirmed so the user can sign in immediately.</p>
        </div>
        <DialogFooter><Button type="submit" variant="secondary" disabled={busy}>{busy ? "Updating…" : "Update email"}</Button></DialogFooter>
      </form>
    </div>
  );
}

function PasswordForm({
  onSet,
  onSendLink,
}: {
  onSet: (password: string) => Promise<void>;
  onSendLink: () => Promise<void>;
}) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-5">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (pw.length < 8) { toast.error("Password must be at least 8 characters"); return; }
          if (pw !== pw2) { toast.error("Passwords do not match"); return; }
          setBusy(true);
          try { await onSet(pw); }
          catch (err: any) { toast.error(err?.message ?? "Failed"); }
          finally { setBusy(false); }
        }}
        className="space-y-3"
      >
        <p className="text-xs text-muted-foreground">Set a temporary password, then send it to the user privately. Do not reuse their old password.</p>
        <div><Label>New password</Label><Input type="password" minLength={8} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        <div><Label>Confirm password</Label><Input type="password" minLength={8} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
        <DialogFooter><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Set password"}</Button></DialogFooter>
      </form>
      <div className="border-t border-border pt-4">
        <p className="mb-2 text-xs text-muted-foreground">Or generate a one-time recovery link (copied to your clipboard) for the user to pick their own password.</p>
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try { await onSendLink(); }
            catch (err: any) { toast.error(err?.message ?? "Failed"); }
            finally { setBusy(false); }
          }}
        >
          Copy recovery link
        </Button>
      </div>
    </div>
  );
}

function TxList({ userId, loader }: { userId: string; loader: (a: { data: { user_id: string } }) => Promise<{ transactions: any[] }> }) {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    loader({ data: { user_id: userId } }).then((r) => setRows(r.transactions)).catch(() => setRows([]));
  }, [userId, loader]);
  if (!rows) return <div className="py-6 text-center font-mono text-sm text-muted-foreground">Loading…</div>;
  if (rows.length === 0) return <div className="py-6 text-center font-mono text-sm text-muted-foreground">No transactions yet.</div>;
  return (
    <div className="max-h-[60vh] overflow-y-auto">
      <table className="w-full text-sm">
        <thead className="text-left font-mono text-xs uppercase text-muted-foreground">
          <tr><th className="py-1.5">Date</th><th>Reason</th><th className="text-right">Delta</th></tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} className="border-t border-border/40">
              <td className="py-1.5 font-mono text-xs">{new Date(t.created_at).toLocaleString()}</td>
              <td className="text-xs">{t.notes ?? t.reason}{t.payment_reference ? ` · ${t.payment_reference}` : ""}</td>
              <td className={`text-right font-mono font-bold ${t.delta >= 0 ? "text-primary" : "text-destructive"}`}>{t.delta > 0 ? "+" : ""}{t.delta}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
