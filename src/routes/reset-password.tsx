import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { SiteHeader } from "@/components/site-chrome";
import { toast } from "sonner";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Set new password — Defentra" }] }),
  component: () => <AuthProvider><ResetPage /></AuthProvider>,
});

function ResetPage() {
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) { toast.error("Password must be at least 6 characters."); return; }
    setLoading(true);
    const { error } = await updatePassword(password);
    setLoading(false);
    if (error) toast.error(error);
    else { toast.success("Password updated."); navigate({ to: "/app" }); }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-lg border border-border bg-card p-8">
          <h1 className="font-mono text-2xl font-bold text-foreground">Set a new password</h1>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2" placeholder="New password" />
            <button disabled={loading} className="w-full rounded-md bg-primary py-2 font-medium text-primary-foreground disabled:opacity-50">
              {loading ? "Updating…" : "Update password"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
