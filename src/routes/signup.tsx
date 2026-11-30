import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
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

const MIN_PASSWORD_LENGTH = 6;
const RESEND_DELAY_MS = 60_000;

function SignupPage() {
  const { signUp, resendSignupConfirmation, user, loading: sessionLoading } = useAuth();
  const { next } = Route.useSearch();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendAvailableAt, setResendAvailableAt] = useState(0);
  const [emailStatus, setEmailStatus] = useState("");
  const confirmationHeading = useRef<HTMLHeadingElement>(null);
  const [accepted, setAccepted] = useState(false);
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionLoading && user) goNext(safeNextPath(next, "/app/scan/new"));
  }, [user, sessionLoading, next]);

  useEffect(() => {
    if (createdEmail) confirmationHeading.current?.focus();
  }, [createdEmail]);

  useEffect(() => {
    if (!resendAvailableAt) return;
    const timer = window.setTimeout(() => setResendAvailableAt(0), Math.max(0, resendAvailableAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [resendAvailableAt]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || sessionLoading) return;
    if (password.length < MIN_PASSWORD_LENGTH) {
      toast.error(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`);
      return;
    }
    if (!accepted) { toast.error("Please accept the Terms, Privacy Policy, and Acceptable Use Policy to continue."); return; }

    setLoading(true);
    const address = email.trim();
    const { error, needsConfirmation } = await signUp(address, password, name.trim());
    if (error) { setLoading(false); toast.error(error); return; }
    setPassword("");
    setShowPassword(false);
    if (!needsConfirmation) return;

    setLoading(false);
    setCreatedEmail(address);
    setEmailStatus("");
    setResendAvailableAt(Date.now() + RESEND_DELAY_MS);
  };

  const resend = async () => {
    if (!createdEmail || resending || resendAvailableAt > Date.now()) return;
    setResending(true);
    setEmailStatus("");
    const { error } = await resendSignupConfirmation(createdEmail);
    setResending(false);
    setResendAvailableAt(Date.now() + RESEND_DELAY_MS);
    setEmailStatus(error ?? "If verification is still needed, check your inbox for a new email.");
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="toon-card w-full max-w-md p-5 sm:p-8">
          {createdEmail ? (
            <>
              <h1 ref={confirmationHeading} tabIndex={-1} className="font-display text-2xl font-bold text-foreground">Check your email</h1>
              <p className="mt-3 text-sm font-medium leading-relaxed text-muted-foreground">
                Check <strong className="break-all text-foreground">{createdEmail}</strong> for a verification link. If the email is missing, check your spam folder.
              </p>
              <Link
                to="/login"
                search={next ? { next } : undefined}
                className="toon-btn mt-6 inline-flex min-h-11 w-full items-center justify-center bg-primary py-3 text-primary-foreground"
              >
                Go to sign in
              </Link>
              <button type="button" onClick={resend} disabled={resending || resendAvailableAt !== 0}
                className="mt-2 min-h-11 w-full rounded-lg border border-border px-3 text-sm font-semibold text-primary disabled:text-muted-foreground">
                {resending ? "Sending…" : resendAvailableAt ? "Resend available shortly" : "Resend verification email"}
              </button>
              <p role="status" className="mt-2 text-sm text-muted-foreground">{emailStatus}</p>
            </>
          ) : (
            <>
          <h1 className="font-display text-2xl font-bold text-foreground">Create account</h1>
          <p className="mt-1 text-sm text-muted-foreground">Free to start. 100 credits on signup. No credit card.</p>
          <p className="mt-2 text-sm text-muted-foreground">If email verification is required, we’ll send you a link to confirm your address.</p>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1 block font-mono text-xs uppercase tracking-wide text-muted-foreground">Display name</span>
              <input autoComplete="nickname" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="input" />
            </label>
            <label className="block">
              <span className="mb-1 block font-mono text-xs uppercase tracking-wide text-muted-foreground">Email</span>
              <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
            </label>
            <div>
              <label htmlFor="signup-password" className="mb-1 block font-mono text-xs uppercase tracking-wide text-muted-foreground">Password</label>
              <div className="flex items-stretch gap-2">
                <input id="signup-password" type={showPassword ? "text" : "password"} autoComplete="new-password"
                  required minLength={MIN_PASSWORD_LENGTH} aria-describedby="signup-password-help"
                  value={password} onChange={(e) => setPassword(e.target.value)} className="input min-w-0" />
                <button type="button" aria-controls="signup-password" onClick={() => setShowPassword((visible) => !visible)}
                  className="min-h-11 shrink-0 rounded-lg border border-border px-3 text-sm font-semibold text-primary">
                  {showPassword ? "Hide password" : "Show password"}
                </button>
              </div>
              <p id="signup-password-help" className="mt-1 text-sm text-muted-foreground">Use at least {MIN_PASSWORD_LENGTH} characters.</p>
            </div>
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
            <button type="submit" disabled={loading || sessionLoading || !accepted} className="toon-btn min-h-11 w-full bg-primary py-3 text-primary-foreground disabled:opacity-50">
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
