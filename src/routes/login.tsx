import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { SiteHeader } from "@/components/site-chrome";
import { toonCardStyle } from "@/components/toon-mascot";
import { toast } from "sonner";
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
          <div className="mt-6 flex flex-col gap-3 text-sm sm:flex-row sm:justify-between">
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
