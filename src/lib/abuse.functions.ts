import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const abuseSchema = z.object({
  reporter_name: z.string().trim().min(1).max(150),
  reporter_email: z.string().trim().email().max(255),
  reporter_organization: z.string().trim().max(200).optional().or(z.literal("")),
  suspected_ip: z.string().trim().max(100).optional().or(z.literal("")),
  target_affected: z.string().trim().min(1).max(500),
  incident_date: z.string().trim().max(50).optional().or(z.literal("")),
  description: z.string().trim().min(20).max(5000),
  evidence_urls: z.array(z.string().trim().url().max(500)).max(10).optional(),
});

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

export const submitAbuseReport = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => abuseSchema.parse(input))
  .handler(async ({ data }) => {
    const ip = clientIp();
    const ua = (getRequestHeader("user-agent") ?? "").slice(0, 500);

    const { error } = await supabaseAdmin.from("abuse_reports").insert({
      reporter_name: data.reporter_name,
      reporter_email: data.reporter_email,
      reporter_organization: data.reporter_organization || null,
      suspected_ip: data.suspected_ip || null,
      target_affected: data.target_affected,
      incident_date: data.incident_date ? new Date(data.incident_date).toISOString() : null,
      description: data.description,
      evidence_urls: data.evidence_urls ?? [],
      ip_address: ip,
      user_agent: ua,
      status: "new",
    });

    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const recordScanMeta = createServerFn({ method: "POST" })
  .inputValidator((input: { scanId: string }) => {
    if (typeof input.scanId !== "string" || input.scanId.length < 10) {
      throw new Error("Invalid scanId");
    }
    return { scanId: input.scanId };
  })
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const ip = clientIp();
    const ua = (getRequestHeader("user-agent") ?? "").slice(0, 500);
    await supabase
      .from("scans")
      .update({ ip_address: ip, user_agent: ua })
      .eq("id", data.scanId);
    return { ok: true as const };
  });
