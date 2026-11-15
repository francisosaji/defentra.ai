import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CyberPage, CyberCard, CyberCardHeader } from "@/components/cyber-page";

export const Route = createFileRoute("/app/settings")({
  head: () => ({ meta: [{ title: "Settings — Defentra" }] }),
  component: () => <AuthProvider><AppShell><SettingsPage /></AppShell></AuthProvider>,
});

function SettingsPage() {
  const { user, updatePassword } = useAuth();
  const [name, setName] = useState("");
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [pw, setPw] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("display_name, full_name, company").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (data) {
        setName(data.display_name ?? "");
        setFullName(data.full_name ?? "");
        setCompany(data.company ?? "");
      }
    });
  }, [user]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ display_name: name, full_name: fullName, company, updated_at: new Date().toISOString() }).eq("id", user.id);
    setSaving(false);
    if (error) toast.error(error.message); else toast.success("Profile updated.");
  };

  const changePw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 6) { toast.error("Password must be at least 6 characters."); return; }
    const { error } = await updatePassword(pw);
    if (error) toast.error(error); else { toast.success("Password updated."); setPw(""); }
  };

  return (
    <CyberPage title="Settings" subtitle="account & preferences" badge="user · profile" maxWidth="max-w-3xl">
      <CyberCard accent="var(--c-cyan)">
        <CyberCardHeader label="// profile" accent="var(--c-cyan)" />
        <form onSubmit={saveProfile} className="space-y-4 p-6">
          <label className="block">
            <span className="mb-1 block font-mono text-xs uppercase text-muted-foreground">Full name</span>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={150} className="w-full rounded-md border border-input bg-background px-3 py-2 outline-none focus:border-primary" />
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-xs uppercase text-muted-foreground">Display name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className="w-full rounded-md border border-input bg-background px-3 py-2 outline-none focus:border-primary" />
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-xs uppercase text-muted-foreground">Company</span>
            <input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={150} className="w-full rounded-md border border-input bg-background px-3 py-2 outline-none focus:border-primary" />
          </label>
          <button disabled={saving} className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-50">{saving ? "Saving…" : "Save profile"}</button>
        </form>
      </CyberCard>

      <div className="mt-6">
        <CyberCard accent="var(--c-green)">
          <CyberCardHeader label="// change password" accent="var(--c-green)" />
          <form onSubmit={changePw} className="space-y-4 p-6">
            <input type="password" minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" className="w-full rounded-md border border-input bg-background px-3 py-2 outline-none focus:border-primary" />
            <button className="rounded-md border border-border bg-background px-4 py-2 font-medium hover:bg-muted">Update password</button>
          </form>
        </CyberCard>
      </div>
    </CyberPage>
  );
}
