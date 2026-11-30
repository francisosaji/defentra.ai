import { createFileRoute, Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { useIsAdmin } from "@/lib/use-admin";
import { Shield, Users, Package, Receipt, LogOut, ArrowLeft, MessageSquare, Mail, Siren, BookOpen } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin Console — Defentra" }] }),
  component: () => (
    <AuthProvider>
      <AdminShell>
        <Outlet />
      </AdminShell>
    </AuthProvider>
  ),
});

function AdminShell({ children }: { children: ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const { isAdmin, loading: roleLoading } = useIsAdmin(user);
  const navigate = useNavigate();
  const { location } = useRouterState();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [loading, user, navigate]);

  if (loading || roleLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background font-mono text-muted-foreground">
        <span className="h-2 w-2 animate-pulse rounded-full bg-primary mr-2" /> loading admin…
      </div>
    );
  }
  if (!user) return null;
  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <Shield className="h-12 w-12 text-destructive" />
        <h1 className="font-mono text-2xl font-bold">Access denied</h1>
        <p className="max-w-md font-mono text-sm text-muted-foreground">
          You don't have admin privileges. Contact a Defentra admin if you need access.
        </p>
        <Link to="/app" className="rounded-md border border-border px-4 py-2 font-mono text-sm hover:bg-muted">
          ← Back to app
        </Link>
      </div>
    );
  }

  const nav = [
    { to: "/admin/users", label: "Users", icon: Users },
    { to: "/admin/invites", label: "Invites", icon: Mail },
    { to: "/admin/packages", label: "Packages", icon: Package },
    { to: "/admin/books", label: "Books", icon: BookOpen },
    { to: "/admin/transactions", label: "Transactions", icon: Receipt },
    { to: "/admin/tickets", label: "Support Tickets", icon: MessageSquare },
    { to: "/admin/pentest", label: "Pentest controls", icon: Siren },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-destructive/15 text-destructive">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <div className="font-mono text-sm font-bold tracking-tight">DEFENTRA · ADMIN</div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                support console
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/app"
              className="hidden items-center gap-1.5 rounded-md border border-border px-3 py-1.5 font-mono text-xs text-muted-foreground hover:bg-muted hover:text-foreground sm:flex"
            >
              <ArrowLeft className="h-3 w-3" /> Back to app
            </Link>
            <span className="hidden font-mono text-xs text-muted-foreground md:inline">{user.email}</span>
            <button
              onClick={async () => { await signOut(); navigate({ to: "/" }); }}
              className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 font-mono text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <LogOut className="h-3 w-3" /> Sign out
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4">
          {nav.map((n) => {
            const active = location.pathname === n.to || location.pathname.startsWith(n.to + "/");
            return (
              <Link
                key={n.to}
                to={n.to}
                className={`flex items-center gap-2 border-b-2 px-4 py-2.5 font-mono text-sm transition-colors ${
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <n.icon className="h-4 w-4" /> {n.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
