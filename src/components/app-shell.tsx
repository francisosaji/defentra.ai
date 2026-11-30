import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { useCreditBalance } from "@/lib/credits";
import { useIsAdmin } from "@/lib/use-admin";
import { useTheme } from "@/lib/theme";
import { LayoutDashboard, ScanLine, History, Settings, LogOut, Coins, CreditCard, LifeBuoy, Sun, Moon, Monitor, Menu, Shield } from "lucide-react";
import { BrandMark } from "@/components/toon-mascot";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetHeader } from "@/components/ui/sheet";

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const { location } = useRouterState();
  const { balance } = useCreditBalance(user);
  const { isAdmin } = useIsAdmin(user);
  const { theme, setTheme, resolved } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (loading || user) return;
    if (location.pathname === "/app/billing" || location.pathname.startsWith("/app/billing/")) {
      window.location.replace("/billing");
      return;
    }
    navigate({ to: "/" });
  }, [loading, user, navigate, location.pathname]);

  // Close mobile drawer on route change
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <div className="toon-card flex items-center gap-2 px-5 py-3 font-semibold"><span className="h-2 w-2 animate-pulse rounded-full bg-primary" /> Signing you in…</div>
      </div>
    );
  }

  const nav = [
    { to: "/app", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { to: "/app/scan/new", label: "New scan", icon: ScanLine },
    { to: "/app/scans", label: "Scan history", icon: History },
    { to: "/app/settings", label: "Settings", icon: Settings },
    { to: "/app/support", label: "Contact support", icon: LifeBuoy },
    ...(isAdmin ? [{ to: "/admin", label: "Admin console", icon: Shield }] : []),
    { to: "/app/billing", label: "Billing", icon: CreditCard },
  ];

  const isDark = resolved === "dark";

  const NavList = () => (
    <nav className="flex-1 px-2 py-4">
      {nav.map((n) => {
        const active = n.exact
          ? location.pathname === n.to
          : location.pathname === n.to || location.pathname.startsWith(n.to + "/");
        const link = (
          <Link
            key={`${n.to}-${n.label}`}
            to={n.to}
            className={`mb-1 flex min-h-11 items-center gap-3 rounded-2xl px-3 py-2 text-sm font-semibold transition-colors ${
              active ? "border-2 border-[var(--toon-ink)] bg-secondary text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <n.icon className="h-4 w-4" /> {n.label}
          </Link>
        );
        if (n.to === "/app/billing") {
          return (
            <div key={`${n.to}-${n.label}`}>
              {link}
              <div className="mb-2 ml-3 mr-1 mt-1 flex items-center justify-between rounded-md border border-border bg-background/40 px-3 py-2">
                <span className="font-mono text-xs text-muted-foreground">
                  Theme:{" "}
                  <span className="text-foreground">
                    {isDark ? "Dark" : "Light"}
                    {theme === "auto" ? " · system" : ""}
                  </span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDark}
                  aria-label="Toggle dark mode"
                  onClick={() => setTheme(isDark ? "light" : "dark")}
                  className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors ${
                    isDark ? "bg-primary" : "bg-muted"
                  }`}
                >
                  {isDark ? (
                    <Moon className="absolute left-1 h-3 w-3 text-primary-foreground" />
                  ) : (
                    <Sun className="absolute right-1 h-3 w-3 text-foreground" />
                  )}
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-background shadow transition-transform ${
                      isDark ? "translate-x-7" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setTheme("auto")}
                className={`mb-2 ml-3 mr-1 flex w-[calc(100%-1rem)] items-center justify-center gap-1.5 rounded-md px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition ${
                  theme === "auto"
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Monitor className="h-3 w-3" />
                {theme === "auto" ? "Auto · system" : "Use system"}
              </button>
            </div>
          );
        }
        return link;
      })}
    </nav>
  );

  const Footer = () => (
    <div className="border-t border-border p-3">
      <Link to="/app/billing" className="mb-2 flex items-center justify-between rounded-md bg-muted/40 px-3 py-2 text-sm hover:bg-muted">
        <span className="flex items-center gap-2 text-muted-foreground"><Coins className="h-4 w-4 text-primary" /> Credits</span>
        <span className="font-mono font-bold text-foreground">{balance ?? "…"}</span>
      </Link>
      <div className="mb-2 truncate px-2 font-mono text-xs text-muted-foreground">{user.email}</div>
      <button
        onClick={async () => { await signOut(); navigate({ to: "/" }); }}
        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </div>
  );

  return (
    <div className="defentra-theme min-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col overflow-y-auto border-r border-border bg-card lg:flex">
        <Link to="/app" className="border-b border-border px-4 py-4">
          <BrandMark compact themed />
        </Link>
        <NavList />
        <Footer />
      </aside>

      <div className="lg:pl-64">
        {/* Mobile/tablet header with hamburger */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-background/90 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Open navigation menu"
                className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[var(--toon-ink)] bg-card text-foreground"
              >
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="defentra-theme flex-col bg-surface p-0">
              <SheetHeader className="border-b border-border px-5 py-4 text-left">
                <SheetTitle className="flex flex-col leading-none">
                  <span className="font-mono text-sm font-bold tracking-tight">Defentra AI</span>
                  <span className="font-mono text-[10px] tracking-wide text-muted-foreground">AI-Powered Threat Detection System</span>
                </SheetTitle>
              </SheetHeader>
              <div className="flex h-[calc(100vh-65px)] flex-col">
                <div className="flex-1 overflow-y-auto"><NavList /></div>
                <Footer />
              </div>
            </SheetContent>
          </Sheet>

          <Link to="/app">
            <BrandMark compact themed />
          </Link>

          <Link to="/app/billing" className="flex min-h-11 items-center gap-1.5 rounded-2xl border-2 border-[var(--toon-ink)] px-3 py-2 text-xs">
            <Coins className="h-3.5 w-3.5 text-primary" />
            <span className="font-mono font-bold">{balance ?? "…"}</span>
          </Link>
        </header>

        <main className="pb-24 md:pb-8">{children}</main>
      </div>
    </div>
  );
}
