import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { SiteHeader } from "@/components/site-chrome";
import { toast } from "sonner";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Reset password — Defentra" }] }),
  component: () => <AuthProvider><ForgotPage /></AuthProvider>,
});

function ForgotPage() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await resetPassword(email);
    setLoading(false);
    if (error) toast.error(error);
    else setSent(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-lg border border-border bg-card p-8">
          <h1 className="font-mono text-2xl font-bold text-foreground">Reset password</h1>
          {sent ? (
            <p className="mt-4 text-sm text-muted-foreground">If an account exists for {email}, we've sent a reset link.</p>
          ) : (
            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" placeholder="you@example.com" />
              <button disabled={loading} className="w-full rounded-md bg-primary py-2 font-medium text-primary-foreground disabled:opacity-50">
                {loading ? "Sending…" : "Send reset link"}
              </button>
            </form>
          )}
          <Link to="/login" className="mt-4 inline-block text-sm text-muted-foreground hover:text-primary">← Back to sign in</Link>
        </div>
      </main>
    </div>
  );
}
