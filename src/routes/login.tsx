import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { SiteHeader } from "@/components/site-chrome";
import { toonCardStyle } from "@/components/toon-mascot";
import { toast } from "sonner";
import { lovable } from "@/integrations/lovable";
import { goNext, safeNextPath } from "@/lib/safe-next";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/login")({
  head: () => pageHead({ title: "Sign in — Defentra", description: "Sign in to your Defentra account.", path: "/login" }),
  validateSearch: (search: Record<string, unknown>): { next?: string } => ({
    next: typeof search.next === "string" ? search.next : undefined,
  }),
  component: () => <AuthProvider><LoginPage /></AuthProvider>,
});

function LoginPage() {
  const { signIn, user } = useAuth();
  const { next: nextRaw } = Route.useSearch();
  const next = safeNextPath(nextRaw, "/app");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) goNext(next);
  }, [user, next]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) toast.error(error, { duration: 8000 });
    else goNext(next);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="toon-card w-full max-w-md bg-card p-5 sm:p-8" style={toonCardStyle}>
          <h1 className="font-display text-2xl font-bold text-foreground">Sign in</h1>
          <p className="mt-1 text-sm font-medium text-muted-foreground">Welcome back — let’s keep things safe.</p>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <Field label="Email"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" /></Field>
            <Field label="Password"><input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input" minLength={6} /></Field>
            <button disabled={loading} className="toon-btn min-h-11 w-full bg-primary py-3 text-primary-foreground disabled:opacity-50">
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">or</span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <button
            type="button"
            onClick={async () => {
              const result = await lovable.auth.signInWithOAuth("google", {
                redirect_uri: window.location.origin + (next.startsWith("/billing") ? "/billing" : "/app"),
              });
              if (result.error) toast.error(result.error.message ?? "Google sign-in failed");
            }}
            className="toon-btn flex min-h-11 w-full items-center justify-center gap-2 bg-card py-3 font-medium text-foreground"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.17-1.84H9v3.49h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.97 10.71A5.4 5.4 0 0 1 3.68 9c0-.59.1-1.17.29-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.04l3.01-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.46 3.44 1.35l2.58-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96L3.97 7.3C4.68 5.16 6.66 3.58 9 3.58z"/></svg>
            Continue with Google
          </button>
          <div className="mt-4 flex flex-col gap-3 text-sm sm:flex-row sm:justify-between">
            <Link to="/forgot-password" className="text-muted-foreground hover:text-primary">Forgot password?</Link>
            <Link to="/signup" search={nextRaw ? { next: nextRaw } : undefined} className="text-primary hover:underline">Create account</Link>
          </div>
        </div>
      </main>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
