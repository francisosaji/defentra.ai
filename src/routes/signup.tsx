import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { SiteHeader } from "@/components/site-chrome";
import { toast } from "sonner";
import { goNext, safeNextPath } from "@/lib/safe-next";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/signup")({
  head: () => pageHead({ title: "Create account — Defentra", description: "Create a free Defentra account and start scanning with credits.", path: "/signup" }),
  validateSearch: (search: Record<string, unknown>): { next?: string } => ({
    next: typeof search.next === "string" ? search.next : undefined,
  }),
  component: () => <AuthProvider><SignupPage /></AuthProvider>,
});

function SignupPage() {
  const { signUp, user, loading: sessionLoading } = useAuth();
  const { next } = Route.useSearch();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionLoading && user) goNext(safeNextPath(next, "/app/scan/new"));
  }, [user, sessionLoading, next]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) { toast.error("Password must be at least 6 characters."); return; }
    if (!accepted) { toast.error("Please accept the Terms, Privacy Policy, and Acceptable Use Policy to continue."); return; }
    setLoading(true);
    const { error } = await signUp(email, password, name);
    setLoading(false);
    if (error) { toast.error(error); return; }
    setCreatedEmail(email);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="toon-card w-full max-w-md p-5 sm:p-8">
          {createdEmail ? (
            <>
              <h1 className="font-display text-2xl font-bold text-foreground">Check your email</h1>
              <p className="mt-3 text-sm font-medium leading-relaxed text-muted-foreground">
                Account created for <strong className="text-foreground">{createdEmail}</strong>.
                Open the confirmation link in that inbox, then sign in to open the dashboard.
              </p>
              <Link
                to="/login"
                search={next ? { next } : undefined}
                className="toon-btn mt-6 inline-flex min-h-11 w-full items-center justify-center bg-primary py-3 text-primary-foreground"
              >
                Go to sign in
              </Link>
            </>
          ) : (
            <>
          <h1 className="font-display text-2xl font-bold text-foreground">Create account</h1>
          <p className="mt-1 text-sm text-muted-foreground">Free to start. 100 credits on signup. No credit card.</p>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1 block font-mono text-xs uppercase tracking-wide text-muted-foreground">Display name</span>
              <input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="input" />
            </label>
            <label className="block">
              <span className="mb-1 block font-mono text-xs uppercase tracking-wide text-muted-foreground">Email</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
            </label>
            <label className="block">
              <span className="mb-1 block font-mono text-xs uppercase tracking-wide text-muted-foreground">Password</span>
              <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
            </label>
            <label className="flex items-start gap-2 pt-1">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-primary outline outline-2 outline-[var(--toon-ink)]"
                aria-label="Accept Terms, Privacy Policy, and Acceptable Use Policy"
              />
              <span className="text-xs leading-relaxed text-muted-foreground">
                I have read and agree to the{" "}
                <Link to="/terms" target="_blank" className="text-primary hover:underline">Terms of Service</Link>,{" "}
                <Link to="/privacy" target="_blank" className="text-primary hover:underline">Privacy Policy</Link>, and{" "}
                <Link to="/acceptable-use" target="_blank" className="text-primary hover:underline">Acceptable Use Policy</Link>.
                I confirm I am <strong className="text-foreground">solely responsible</strong> for every scan and audit
                I run, and will only target systems I own or am explicitly authorized to test.
              </span>
            </label>
            <button type="submit" disabled={loading || !accepted} className="toon-btn min-h-11 w-full bg-primary py-3 text-primary-foreground disabled:opacity-50">
              {loading ? "Creating account…" : "Create account"}
            </button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" search={next ? { next } : undefined} className="text-primary hover:underline">
              Sign in
            </Link>
          </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
