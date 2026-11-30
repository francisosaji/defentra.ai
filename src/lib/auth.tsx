import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { recordLoginEvent } from "@/lib/login-tracking";
import { ensurePlatformOwner, ensureSignupCredits } from "@/lib/credits.functions";

type AuthCtx = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  resendSignupConfirmation: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
};

function authErrorMessage(error: { message?: string } | null | undefined, fallback: string): string {
  const raw = (error?.message ?? "").trim();
  const lower = raw.toLowerCase();
  if (
    !raw ||
    lower.includes("failed to fetch") ||
    lower.includes("fetching resource") ||
    lower.includes("networkerror") ||
    lower.includes("load failed")
  ) {
    return "Cannot reach Defentra's login service. The Supabase project URL in .env is not resolving — restore or recreate the project, then update VITE_SUPABASE_URL.";
  }
  return raw || fallback;
}

function signupRedirectUrl() {
  return typeof window === "undefined" ? undefined : `${window.location.origin}/app`;
}

const Ctx = createContext<AuthCtx | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const loggedUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    // Subscribe FIRST, then fetch existing session
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      // Record a login event once per signed-in user (covers email + OAuth)
      if (s?.user && (event === "SIGNED_IN" || event === "INITIAL_SESSION") && loggedUserIdRef.current !== s.user.id) {
        loggedUserIdRef.current = s.user.id;
        const provider = (s.user.app_metadata?.provider as string | undefined) ?? "email";
        // fire-and-forget
        recordLoginEvent({ userId: s.user.id, email: s.user.email ?? null, provider });
        void ensureSignupCredits().then(() => ensurePlatformOwner());
      }
      if (!s) loggedUserIdRef.current = null;
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const value: AuthCtx = {
    user,
    session,
    loading,
    signIn: async (email, password) => {
      try {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (!error) return { error: null };
        return { error: authErrorMessage(error, "Sign in failed") };
      } catch (e) {
        return { error: authErrorMessage(e instanceof Error ? e : null, "Sign in failed") };
      }
    },
    signUp: async (email, password, displayName) => {
      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: signupRedirectUrl(), data: { display_name: displayName } },
        });
        return {
          error: error ? authErrorMessage(error, "Could not create account") : null,
          needsConfirmation: !error && !data.session,
        };
      } catch (e) {
        return { error: authErrorMessage(e instanceof Error ? e : null, "Could not create account"), needsConfirmation: false };
      }
    },
    resendSignupConfirmation: async (email) => {
      try {
        const { error } = await supabase.auth.resend({
          type: "signup",
          email,
          options: { emailRedirectTo: signupRedirectUrl() },
        });
        return { error: error ? authErrorMessage(error, "Could not resend verification email") : null };
      } catch (e) {
        return { error: authErrorMessage(e instanceof Error ? e : null, "Could not resend verification email") };
      }
    },
    signOut: async () => { await supabase.auth.signOut(); },
    resetPassword: async (email) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: typeof window !== "undefined" ? window.location.origin + "/reset-password" : undefined,
      });
      return { error: error?.message ?? null };
    },
    updatePassword: async (password) => {
      const { error } = await supabase.auth.updateUser({ password });
      return { error: error?.message ?? null };
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
