import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Menu } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BrandMark } from "@/components/toon-mascot";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/features", label: "Features" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/books", label: "Books" },
  { to: "/pricing", label: "Pricing" },
  { to: "/billing", label: "Billing" },
  { to: "/contact", label: "Contact" },
] as const;

export function useSessionUser() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      if (!active) return;
      setUser(s?.user ?? null);
    });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, []);
  return { user, loading };
}

export function SiteHeader({ themed = false }: { themed?: boolean }) {
  const { user, loading } = useSessionUser();
  const navigate = useNavigate();
  const isAuthed = !!user && !loading;
  const [open, setOpen] = useState(false);
  const signOut = async () => { await supabase.auth.signOut(); };

  return (
    <header className="sticky top-0 z-40 border-b-2 border-[var(--toon-ink)] bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:h-[4.25rem] sm:px-4">
        <Link to="/" className="min-w-0 hover:opacity-90">
          <BrandMark compact themed={themed} />
        </Link>
        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              activeProps={{ className: "bg-secondary text-foreground" }}
              activeOptions={{ exact: l.to === "/" }}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {isAuthed ? (
            <Link to="/app" className="toon-btn hidden bg-primary px-3 py-2 text-sm text-primary-foreground lg:inline-flex">
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground lg:inline-block"
              >
                Sign in
              </Link>
              <Link to="/signup" className="toon-btn hidden bg-primary px-4 py-2 text-sm text-primary-foreground lg:inline-flex">
                Get started
              </Link>
            </>
          )}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Open menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[var(--toon-ink)] bg-card lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className={`${themed ? "defentra-theme defentra-home" : ""} flex h-full flex-col overflow-y-auto p-0`}>
              <SheetHeader className="border-b-2 border-[var(--toon-ink)] px-5 py-4 text-left">
                <SheetTitle>
                  <BrandMark compact themed={themed} />
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 p-3">
                {NAV.map((l) => (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setOpen(false)}
                    className="rounded-2xl px-4 py-3 text-base font-semibold text-foreground hover:bg-secondary"
                    activeProps={{ className: "bg-secondary" }}
                    activeOptions={{ exact: l.to === "/" }}
                  >
                    {l.label}
                  </Link>
                ))}
              </nav>
              <div className="mt-auto flex flex-col gap-2 border-t-2 border-[var(--toon-ink)] p-4">
                {isAuthed ? (
                  <>
                    <Link to="/app" onClick={() => setOpen(false)} className="toon-btn bg-primary px-4 py-3 text-center text-primary-foreground">
                      Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={async () => { await signOut(); setOpen(false); navigate({ to: "/" }); }}
                      className="rounded-2xl px-4 py-3 text-left text-base font-semibold text-muted-foreground"
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setOpen(false)} className="rounded-2xl px-4 py-3 text-center text-base font-semibold">
                      Sign in
                    </Link>
                    <Link to="/signup" onClick={() => setOpen(false)} className="toon-btn bg-primary px-4 py-3 text-center text-primary-foreground">
                      Get started
                    </Link>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ themed = false }: { themed?: boolean }) {
  return (
    <footer className="border-t-2 border-[var(--toon-ink)] bg-secondary/40 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-7xl px-4 py-10 text-sm text-muted-foreground">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div>
            <BrandMark compact themed={themed} />
            <span className="mt-2 block text-xs">© {new Date().getFullYear()} Defense Central. All rights reserved.</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link to="/about" className="min-h-11 py-2 text-sm font-semibold hover:text-foreground">About</Link>
            <Link to="/books" className="min-h-11 py-2 text-sm font-semibold hover:text-foreground">Books</Link>
            <Link to="/francis-osaji" className="min-h-11 py-2 text-sm font-semibold hover:text-foreground">Founder Bio</Link>
            <Link to="/terms" className="min-h-11 py-2 text-sm font-semibold hover:text-foreground">Terms</Link>
            <Link to="/privacy" className="min-h-11 py-2 text-sm font-semibold hover:text-foreground">Privacy</Link>
            <Link to="/acceptable-use" className="min-h-11 py-2 text-sm font-semibold hover:text-foreground">Acceptable Use</Link>
            <Link to="/contact" className="min-h-11 py-2 text-sm font-semibold hover:text-foreground">Contact</Link>
            <Link to="/report-abuse" className="min-h-11 py-2 text-sm font-bold text-destructive hover:text-destructive/80">
              Report Illegal Scan
            </Link>
          </div>
        </div>
        <div className="mt-6 rounded-2xl border-2 border-[var(--toon-ink)] bg-card p-4 text-[11px] leading-relaxed sm:text-xs">
          You are solely responsible for every scan you run. Scan only targets you own or have written authorization to test. See our{" "}
          <Link to="/terms" className="font-bold text-primary hover:underline">Terms</Link>,{" "}
          <Link to="/privacy" className="font-bold text-primary hover:underline">Privacy Policy</Link>, and{" "}
          <Link to="/acceptable-use" className="font-bold text-primary hover:underline">Acceptable Use Policy</Link>.
        </div>
      </div>
    </footer>
  );
}
