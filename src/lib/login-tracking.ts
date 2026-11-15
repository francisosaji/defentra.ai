import { supabase } from "@/integrations/supabase/client";
import { recordLoginEventServer } from "@/lib/login-tracking.functions";

/**
 * Records a successful sign-in event. Captures IP + user-agent authoritatively
 * on the server via request headers. Falls back to a client-side insert if the
 * server call fails (best-effort — never blocks login).
 */
export async function recordLoginEvent(opts: {
  userId: string;
  email: string | null;
  provider: string;
}) {
  if (typeof window === "undefined") return;

  // Primary: server-side capture (real IP from edge headers)
  try {
    const res = await recordLoginEventServer({
      data: { provider: opts.provider, email: opts.email },
    });
    if (res?.ok) return;
  } catch {
    /* fall through to client fallback */
  }

  // Fallback: client-side insert with ipify lookup
  let ip: string | null = null;
  try {
    const res = await fetch("https://api.ipify.org?format=json");
    if (res.ok) {
      const j = (await res.json()) as { ip?: string };
      ip = j.ip ?? null;
    }
  } catch {
    /* ignore */
  }
  try {
    await supabase.from("login_events").insert({
      user_id: opts.userId,
      provider: opts.provider,
      ip_address: ip,
      user_agent: navigator.userAgent.slice(0, 500),
      email: opts.email,
    });
  } catch {
    /* ignore */
  }
}
