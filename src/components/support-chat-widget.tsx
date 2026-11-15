import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { MessageCircle, X, Send, UserRound, Loader2, ShieldAlert, UserPlus, CheckCircle2 } from "lucide-react";
import { supportChat, escalateToHuman } from "@/lib/support-chat.functions";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { toast } from "sonner";

type ChatMsg = { role: "user" | "assistant"; content: string };
type Panel = "chat" | "escalate" | "signup";

const GREETING: ChatMsg = {
  role: "assistant",
  content:
    "Hi! I'm the Defentra Assistant. I can:\n• Explain how scans work (domains, web apps, IPs, networks, emails)\n• Help you create an account (Sign up in this header)\n• Connect you with Level 3 human support (Human button)\n\nWhat would you like to do?",
};

export function SupportChatWidget() {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>("chat");
  const [messages, setMessages] = useState<ChatMsg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const [signingUp, setSigningUp] = useState(false);

  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [signupForm, setSignupForm] = useState({ name: "", email: "", password: "", accepted: false });
  const scrollRef = useRef<HTMLDivElement>(null);

  const sendChat = useServerFn(supportChat);
  const sendEscalation = useServerFn(escalateToHuman);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    if (panel !== "escalate") return;
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      if (u) {
        setForm((f) => ({
          ...f,
          email: f.email || u.email || "",
          name: f.name || (u.user_metadata?.full_name as string) || (u.user_metadata?.display_name as string) || "",
        }));
      }
    });
  }, [panel]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || sending) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setSending(true);
    try {
      const res = await sendChat({ data: { messages: next.slice(-20) } });
      if (res.error) {
        setMessages((m) => [...m, { role: "assistant", content: `${res.error}` }]);
      } else {
        setMessages((m) => [...m, { role: "assistant", content: res.reply }]);
      }
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Network error. Please try again or click Talk to a human." }]);
    } finally {
      setSending(false);
    }
  };

  const handleEscalate = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      toast.error("Please fill in your name, email and a brief message.");
      return;
    }
    setEscalating(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      await sendEscalation({
        data: {
          name: form.name,
          email: form.email,
          subject: form.subject || null,
          message: form.message,
          transcript: messages,
          page_url: typeof window !== "undefined" ? window.location.href : null,
          user_id: sess.session?.user?.id ?? null,
        },
      });
      toast.success("Ticket submitted. Level 3 support will reach out via email.");
      setPanel("chat");
      setForm({ name: "", email: "", subject: "", message: "" });
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "✅ Your request has been escalated to Level 3 support. We'll reply by email shortly." },
      ]);
    } catch (e: any) {
      toast.error(e?.message || "Could not submit ticket.");
    } finally {
      setEscalating(false);
    }
  };

  const handleSignup = async () => {
    if (!signupForm.name.trim() || !signupForm.email.trim() || signupForm.password.length < 6) {
      toast.error("Name, email and a password of 6+ characters are required.");
      return;
    }
    if (!signupForm.accepted) {
      toast.error("Please accept the Terms, Privacy Policy and Acceptable Use Policy.");
      return;
    }
    setSigningUp(true);
    try {
      const redirectUrl = typeof window !== "undefined" ? `${window.location.origin}/app` : undefined;
      const { error } = await supabase.auth.signUp({
        email: signupForm.email.trim().toLowerCase(),
        password: signupForm.password,
        options: {
          emailRedirectTo: redirectUrl,
          data: { display_name: signupForm.name.trim(), full_name: signupForm.name.trim() },
        },
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Account created! Check your email to confirm, then sign in.");
      setPanel("chat");
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: `✅ Account created for **${signupForm.email}**. I sent a confirmation email — open it to activate your account, then sign in. You'll get **100 free credits** to run your first scan. Anything else I can help with?`,
        },
      ]);
      setSignupForm({ name: "", email: "", password: "", accepted: false });
    } catch (e: any) {
      toast.error(e?.message || "Signup failed.");
    } finally {
      setSigningUp(false);
    }
  };

  const handleGoogleSignup = async () => {
    if (!signupForm.accepted) {
      toast.error("Please accept the Terms, Privacy Policy and Acceptable Use Policy.");
      return;
    }
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin + "/app",
      });
      if (result.error) toast.error(result.error.message ?? "Google sign-in failed");
    } catch (e: any) {
      toast.error(e?.message || "Google sign-in failed");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="toon-btn fixed z-50 flex h-14 w-14 items-center justify-center bg-primary text-primary-foreground bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))]"
        aria-label={open ? "Close support chat" : "Open support chat"}
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>

      {open && (
        <div className="toon-card fixed z-50 flex flex-col overflow-hidden bg-background inset-x-3 bottom-[5.5rem] h-[min(34rem,calc(100dvh-7.5rem))] w-auto max-w-none sm:inset-x-auto sm:right-5 sm:bottom-24 sm:h-[34rem] sm:w-[22rem]">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2.5">
            <div className="flex flex-col leading-tight">
              <span className="font-display text-sm font-bold text-foreground">Defentra Assistant</span>
              <span className="font-mono text-[10px] text-muted-foreground">
                {panel === "chat" ? "AI support · signup · human escalation" : panel === "signup" ? "Create your account" : "Talk to Level 3 support"}
              </span>
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setPanel(panel === "signup" ? "chat" : "signup")}
                className="flex min-h-11 items-center gap-1 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs font-medium text-foreground hover:bg-muted"
                title="Create an account"
              >
                <UserPlus className="h-3 w-3" /> Sign up
              </button>
              <button
                type="button"
                onClick={() => setPanel(panel === "escalate" ? "chat" : "escalate")}
                className="flex min-h-11 items-center gap-1 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs font-medium text-foreground hover:bg-muted"
              >
                <UserRound className="h-3 w-3" /> Human
              </button>
            </div>
          </div>

          {panel === "chat" && (
            <>
              <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-3 text-sm">
                {messages.map((m, i) => (
                  <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 leading-relaxed ${
                        m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                ))}
                {sending && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" /> Assistant is typing…
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                className="flex items-center gap-2 border-t border-border bg-card p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask a question…"
                  className="min-h-11 flex-1 rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus:border-primary"
                  maxLength={2000}
                  disabled={sending}
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground disabled:opacity-50"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}

          {panel === "escalate" && (
            <div className="flex flex-1 flex-col overflow-y-auto px-4 py-4 text-sm">
              <div className="mb-3 flex items-start gap-2 rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>Your chat transcript is attached so Level 3 support has full context. We'll reply by email.</span>
              </div>
              <label className="mb-1 text-xs text-muted-foreground">Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mb-3 min-h-11 rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus:border-primary" maxLength={120} />
              <label className="mb-1 text-xs text-muted-foreground">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mb-3 min-h-11 rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus:border-primary" maxLength={255} />
              <label className="mb-1 text-xs text-muted-foreground">Subject (optional)</label>
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="mb-3 min-h-11 rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus:border-primary" maxLength={200} />
              <label className="mb-1 text-xs text-muted-foreground">How can we help?</label>
              <textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} rows={4} className="mb-3 resize-none rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus:border-primary" maxLength={5000} />
              <div className="mt-auto flex gap-2">
                <button type="button" onClick={() => setPanel("chat")} className="min-h-11 flex-1 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">Back</button>
                <button type="button" onClick={handleEscalate} disabled={escalating} className="min-h-11 flex-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
                  {escalating ? "Submitting…" : "Submit ticket"}
                </button>
              </div>
            </div>
          )}

          {panel === "signup" && (
            <div className="flex flex-1 flex-col overflow-y-auto px-4 py-4 text-sm">
              <div className="mb-3 flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-xs text-muted-foreground">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>Free to start. You get <strong className="text-foreground">100 credits</strong> on signup — enough for your first scans.</span>
              </div>
              <label className="mb-1 text-xs text-muted-foreground">Display name</label>
              <input value={signupForm.name} onChange={(e) => setSignupForm({ ...signupForm, name: e.target.value })} className="mb-3 min-h-11 rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus:border-primary" maxLength={100} />
              <label className="mb-1 text-xs text-muted-foreground">Email</label>
              <input type="email" value={signupForm.email} onChange={(e) => setSignupForm({ ...signupForm, email: e.target.value })} className="mb-3 min-h-11 rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus:border-primary" maxLength={255} />
              <label className="mb-1 text-xs text-muted-foreground">Password (6+ chars)</label>
              <input type="password" value={signupForm.password} onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })} className="mb-3 min-h-11 rounded-md border border-border bg-background px-3 py-2 text-base outline-none focus:border-primary" minLength={6} />
              <label className="mb-3 flex items-start gap-2 text-[11px] text-muted-foreground">
                <input type="checkbox" checked={signupForm.accepted} onChange={(e) => setSignupForm({ ...signupForm, accepted: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0" />
                <span>I agree to the <a href="/terms" target="_blank" className="text-primary hover:underline">Terms</a>, <a href="/privacy" target="_blank" className="text-primary hover:underline">Privacy</a> and <a href="/acceptable-use" target="_blank" className="text-primary hover:underline">Acceptable Use Policy</a> — I will only scan targets I own.</span>
              </label>
              <button type="button" onClick={handleSignup} disabled={signingUp} className="mb-2 min-h-11 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
                {signingUp ? "Creating account…" : "Create account"}
              </button>
              <button type="button" onClick={handleGoogleSignup} className="mb-3 min-h-11 rounded-md border border-border bg-background px-3 py-2 text-sm hover:bg-muted">
                Continue with Google
              </button>
              <button type="button" onClick={() => setPanel("chat")} className="mt-auto min-h-11 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">
                Back to chat
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
