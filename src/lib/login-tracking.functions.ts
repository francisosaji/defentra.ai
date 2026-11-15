import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function clientIp(): string | null {
  try {
    return (
      getRequestIP({ xForwardedFor: true }) ||
      getRequestHeader("cf-connecting-ip") ||
      getRequestHeader("x-real-ip") ||
      null
    );
  } catch {
    return null;
  }
}

export const recordLoginEventServer = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        provider: z.string().trim().min(1).max(50).default("email"),
        email: z.string().trim().email().max(255).nullable().optional(),
      })
      .parse(input),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const ip = clientIp();
    const ua = (getRequestHeader("user-agent") ?? "").slice(0, 500);

    const { error } = await supabase.from("login_events").insert({
      user_id: userId,
      provider: data.provider ?? "email",
      email: data.email ?? null,
      ip_address: ip,
      user_agent: ua,
    });

    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });
