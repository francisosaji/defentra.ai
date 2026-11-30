import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { isBlockedHostname } from "@/lib/scan-evidence";
import { recordVerificationAttempt } from "@/lib/pentest-gate";
import {
  dnsRecordHost,
  expectedTokenLine,
  proofFileUrls,
  tokenMatches,
  verificationFileName,
} from "@/lib/verification-utils";

const ipv4 = /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d?\d)$/;
const ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|::([0-9a-fA-F]{1,4}:){0,6}[0-9a-fA-F]{0,4})$/;
const domainRe = /^(?=.{1,253}$)([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

const createSchema = z.object({
  target_type: z.enum(["domain", "ip"]),
  target: z.string().trim().min(1).max(255),
}).superRefine((v, ctx) => {
  const t = v.target.replace(/^\[|\]$/g, "");
  if (v.target_type === "domain" && !domainRe.test(t)) {
    ctx.addIssue({ code: "custom", path: ["target"], message: "Invalid domain" });
  }
  if (v.target_type === "ip" && !ipv4.test(t) && !ipv6.test(t)) {
    ctx.addIssue({ code: "custom", path: ["target"], message: "Invalid IP address" });
  }
});

function hostEquals(urlHost: string, claimed: string): boolean {
  const a = urlHost.replace(/^\[|\]$/g, "").toLowerCase();
  const b = claimed.replace(/^\[|\]$/g, "").toLowerCase();
  return a === b;
}

function originAllowed(origin: string, claimedHost: string): boolean {
  try {
    const u = new URL(origin);
    if (!/^https?:$/.test(u.protocol)) return false;
    if (!hostEquals(u.hostname, claimedHost)) return false;
    if (isBlockedHostname(u.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

async function fetchSameHost(url: string, claimedHost: string): Promise<Response | null> {
  let current = url;
  for (let i = 0; i < 4; i++) {
    const res = await fetch(current, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "text/plain,text/html;q=0.8,*/*;q=0.5", "User-Agent": "DefentraVerify/1.0" },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return res;
      const next = new URL(loc, current);
      if (!hostEquals(next.hostname, claimedHost) || isBlockedHostname(next.hostname)) return null;
      current = next.toString();
      continue;
    }
    return res;
  }
  return null;
}

function htmlMetaToken(html: string): string | null {
  const m = html.match(/<meta\s+[^>]*name=["']defentra-verification["'][^>]*>/i)
    ?? html.match(/<meta\s+[^>]*content=["'][^"']+["'][^>]*name=["']defentra-verification["'][^>]*>/i);
  if (!m) return null;
  const c = m[0].match(/content=["']([^"']+)["']/i);
  return c?.[1] ?? null;
}

async function checkHttpProofs(opts: {
  claimedHost: string;
  origins: string[];
  token: string;
}): Promise<{ verified: boolean; method: string | null; lastError: string | null }> {
  const expected = expectedTokenLine(opts.token);
  const fileUrls = proofFileUrls(opts.origins.filter((o) => originAllowed(o, opts.claimedHost)));
  const pageUrls = opts.origins.filter((o) => originAllowed(o, opts.claimedHost)).map((o) => o.replace(/\/$/, "") + "/");
  const attempts: string[] = [];

  for (const url of fileUrls) {
    try {
      const res = await fetchSameHost(url, opts.claimedHost);
      if (!res) {
        attempts.push(`${url} → blocked redirect`);
        continue;
      }
      const header = res.headers.get("x-defentra-verification") ?? "";
      if (tokenMatches(header, opts.token)) return { verified: true, method: "http_header", lastError: null };
      if (res.ok) {
        const body = (await res.text()).slice(0, 4000);
        if (tokenMatches(body, opts.token)) return { verified: true, method: "http_file", lastError: null };
        attempts.push(`${url} → HTTP ${res.status} (token not in file)`);
      } else {
        attempts.push(`${url} → HTTP ${res.status}`);
      }
    } catch (e) {
      attempts.push(`${url} → ${e instanceof Error ? e.message : "fetch failed"}`);
    }
  }

  for (const url of pageUrls) {
    try {
      const res = await fetchSameHost(url, opts.claimedHost);
      if (!res) continue;
      const header = res.headers.get("x-defentra-verification") ?? "";
      if (tokenMatches(header, opts.token)) return { verified: true, method: "http_header", lastError: null };
      if (res.ok) {
        const body = (await res.text()).slice(0, 80_000);
        const meta = htmlMetaToken(body);
        if (meta && tokenMatches(meta, opts.token)) return { verified: true, method: "html_meta", lastError: null };
        if (tokenMatches(body, opts.token)) return { verified: true, method: "http_file", lastError: null };
      }
    } catch {
      /* homepage optional */
    }
  }

  return {
    verified: false,
    method: null,
    lastError: attempts.slice(0, 8).join(" · ") || `Token ${expected} not found on ${verificationFileName()}`,
  };
}

async function checkDnsTxt(domain: string, token: string): Promise<boolean> {
  const expected = expectedTokenLine(token);
  const host = dnsRecordHost(domain);
  const endpoints = [
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=TXT`,
    `https://dns.google/resolve?name=${encodeURIComponent(host)}&type=TXT`,
  ];
  for (const url of endpoints) {
    try {
      const dnsRes = await fetch(url, { headers: { Accept: "application/dns-json" }, signal: AbortSignal.timeout(8000) });
      if (!dnsRes.ok) continue;
      const j = await dnsRes.json() as { Answer?: Array<{ data?: string }> };
      const answers = (j.Answer ?? []).map((a) => (a.data ?? "").replace(/^"|"$/g, "").replace(/\\"/g, '"'));
      if (answers.some((a) => tokenMatches(a, token) || a === expected)) return true;
    } catch {
      /* try next */
    }
  }
  return false;
}

export const createVerification = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => createSchema.parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const target = data.target_type === "domain"
      ? data.target.toLowerCase()
      : data.target.replace(/^\[|\]$/g, "");

    const { data: existing } = await supabase
      .from("target_verifications")
      .select("*")
      .eq("user_id", userId)
      .eq("target_type", data.target_type)
      .eq("target", target)
      .maybeSingle();

    if (existing) return { ok: true as const, verification: existing };

    const { data: created, error } = await supabase
      .from("target_verifications")
      .insert({ user_id: userId, target_type: data.target_type, target } as never)
      .select()
      .single();
    if (error || !created) return { ok: false as const, error: error?.message ?? "Failed to create verification" };
    return { ok: true as const, verification: created };
  });

export const rotateVerificationToken = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
    const { data: updated, error } = await supabase
      .from("target_verifications")
      .update({
        token,
        verified_at: null,
        method: null,
        last_error: null,
      } as never)
      .eq("id", data.id)
      .eq("user_id", userId)
      .select()
      .single();
    if (error || !updated) return { ok: false as const, error: error?.message ?? "Could not rotate token" };
    return { ok: true as const, verification: updated };
  });

export const checkVerification = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({
    id: z.string().uuid(),
    origins: z.array(z.string().max(300)).max(8).optional(),
  }).parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("target_verifications")
      .select("*")
      .eq("id", data.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error || !row) return { ok: false as const, error: "Verification not found" };

    if (isBlockedHostname(row.target) && process.env.DEFENTRA_ALLOW_LOCAL_DAST !== "1") {
      return { ok: false as const, error: "Private, local, or reserved addresses cannot be verified from Defentra cloud." };
    }

    let verified = false;
    let method: string | null = null;
    let lastError: string | null = null;

    const fallbackOrigins = row.target_type === "ip"
      ? [`http://${row.target.includes(":") ? `[${row.target}]` : row.target}`, `https://${row.target.includes(":") ? `[${row.target}]` : row.target}`]
      : [`https://${row.target}`, `http://${row.target}`];
    const origins = [...(data.origins ?? []), ...fallbackOrigins].filter((o, i, a) => a.indexOf(o) === i);

    if (row.target_type === "domain") {
      try {
        if (await checkDnsTxt(row.target, row.token)) {
          verified = true;
          method = "dns_txt";
        }
      } catch (e) {
        lastError = `DNS lookup failed: ${e instanceof Error ? e.message : "unknown"}`;
      }
    }

    if (!verified) {
      const http = await checkHttpProofs({ claimedHost: row.target, origins, token: row.token });
      verified = http.verified;
      method = http.method;
      lastError = http.lastError;
    }

    const update: Record<string, unknown> = {
      last_checked_at: new Date().toISOString(),
      last_error: verified ? null : (lastError ?? "Verification token not found"),
    };
    if (verified) {
      update.verified_at = new Date().toISOString();
      update.method = method;
    }
    await supabase.from("target_verifications").update(update as never).eq("id", row.id);
    await recordVerificationAttempt({ userId, target: row.target, success: verified }).catch(() => {});

    return verified
      ? { ok: true as const, verified: true, method }
      : {
        ok: true as const,
        verified: false,
        error: lastError ?? "Token not found yet. Publish the file, DNS TXT, header, or meta tag, then retry.",
      };
  });

export const isTargetVerified = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({
    target_type: z.enum(["domain", "ip"]),
    target: z.string().trim().min(1),
  }).parse(input))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const target = data.target_type === "domain"
      ? data.target.toLowerCase()
      : data.target.replace(/^\[|\]$/g, "");
    const { data: row } = await supabase
      .from("target_verifications")
      .select("id, verified_at")
      .eq("user_id", userId)
      .eq("target_type", data.target_type)
      .eq("target", target)
      .maybeSingle();
    return { verified: !!row?.verified_at };
  });
