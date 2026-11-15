import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { toast } from "sonner";
import { LifeBuoy, Mail, Copy, ExternalLink } from "lucide-react";
import { CyberPage, CyberCard, CyberCardHeader } from "@/components/cyber-page";

export const Route = createFileRoute("/app/support")({
  head: () => ({ meta: [{ title: "Contact support — Defentra" }] }),
  component: () => <AuthProvider><AppShell><SupportPage /></AppShell></AuthProvider>,
});

const SUPPORT_EMAIL = "support@defentra.app";

function SupportPage() {
  const { user } = useAuth();
  const [supportSubject, setSupportSubject] = useState("");
  const [supportMessage, setSupportMessage] = useState("");

  const openSupportMail = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedSubject = supportSubject.trim();
    const trimmedMessage = supportMessage.trim();
    if (trimmedMessage.length < 10) {
      toast.error("Please write at least 10 characters so support can help.");
      return;
    }
    if (trimmedSubject.length > 200) {
      toast.error("Subject must be 200 characters or fewer.");
      return;
    }
    if (trimmedMessage.length > 4000) {
      toast.error("Message must be 4000 characters or fewer.");
      return;
    }
    const subject = trimmedSubject || "Defentra support request";
    const bodyParts = [
      trimmedMessage,
      "",
      "—",
      user?.email ? `Account email: ${user.email}` : "",
      user?.id ? `User ID: ${user.id}` : "",
    ].filter(Boolean);
    const href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject.slice(0, 200))}&body=${encodeURIComponent(bodyParts.join("\n").slice(0, 4000))}`;
    window.location.href = href;
  };

  const copySupportEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      toast.success("Support email copied.");
    } catch {
      toast.error("Could not copy. Email: " + SUPPORT_EMAIL);
    }
  };

  return (
    <CyberPage
      title="Contact support"
      subtitle="we're here to help"
      badge="support · ops"
      maxWidth="max-w-3xl"
      actions={
        <button
          type="button"
          onClick={copySupportEmail}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card/60 px-3 py-1.5 font-mono text-xs text-muted-foreground backdrop-blur hover:bg-muted hover:text-foreground"
          title="Copy support email"
        >
          <Copy className="h-3.5 w-3.5" />
          {SUPPORT_EMAIL}
        </button>
      }
    >
      <CyberCard accent="var(--c-purple)">
        <CyberCardHeader
          label="// send a message"
          accent="var(--c-purple)"
          right={<><LifeBuoy className="h-3 w-3" /> usually responds in 1 business day</>}
        />
        <form onSubmit={openSupportMail} className="space-y-3 p-6">
          <p className="text-sm text-muted-foreground">
            Need help with a scan, billing, or your account? Send our team a message.
          </p>
          <label className="block">
            <span className="mb-1 block font-mono text-xs uppercase text-muted-foreground">Subject</span>
            <input
              value={supportSubject}
              onChange={(e) => setSupportSubject(e.target.value)}
              maxLength={200}
              placeholder="Briefly, what can we help with?"
              className="w-full rounded-md border border-input bg-background px-3 py-2 outline-none focus:border-primary"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-xs uppercase text-muted-foreground">Message</span>
            <textarea
              value={supportMessage}
              onChange={(e) => setSupportMessage(e.target.value)}
              maxLength={4000}
              rows={6}
              placeholder="Describe the issue, include any scan IDs, error messages or screenshots."
              className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-md px-4 py-2 font-mono text-sm font-semibold text-background shadow-lg transition hover:scale-[1.02]"
              style={{
                backgroundImage: "linear-gradient(90deg, var(--c-cyan), var(--c-purple))",
                boxShadow: "0 0 30px color-mix(in oklab, var(--c-purple) 40%, transparent)",
              }}
            >
              <Mail className="h-4 w-4" />
              Email support
            </button>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-4 py-2 text-sm hover:bg-muted"
            >
              <ExternalLink className="h-4 w-4" />
              Open blank email
            </a>
          </div>
          <p className="font-mono text-xs text-muted-foreground">
            Opens your email app — your account email and user ID are auto-attached.
          </p>
        </form>
      </CyberCard>
    </CyberPage>
  );
}
