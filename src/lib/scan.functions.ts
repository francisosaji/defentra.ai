import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { newScanSchema, type NewScanInput } from "@/lib/scan-schema";
import { resolveVerificationTarget } from "@/lib/verification-utils";
import { collectMailAuth, collectScanEvidence, evidenceDigest } from "@/lib/scan-evidence";
import {
  findingsFromWebEvidence,
  findingsFromBreachIntel,
  findingsFromMailAuth,
  riskFromFindings,
  summaryFromFindings,
  summaryFromBreachIntel,
  type DerivedFinding,
  type BreachIntelInput,
  type MailAuthSnapshot,
} from "@/lib/scan-findings";

const SEVERITIES = ["critical", "high", "medium", "low", "info"] as const;

function mergeBreach(
  list: BreachIntelInput["breaches"],
  item: BreachIntelInput["breaches"][number],
) {
  const existing = list.find((x) => x.name.toLowerCase() === item.name.toLowerCase());
  if (!existing) {
    list.push(item);
    return;
  }
  existing.date = existing.date || item.date;
  existing.description = existing.description || item.description;
  if (item.data_classes?.length) {
    existing.data_classes = [...new Set([...(existing.data_classes ?? []), ...item.data_classes])];
  }
}

async function fetchHibp(email: string): Promise<{ breaches: BreachIntelInput["breaches"]; pastes: NonNullable<BreachIntelInput["pastes"]>; notes?: string }> {
  const key = process.env.HIBP_API_KEY;
  if (!key) return { breaches: [], pastes: [] };
  const headers = {
    Accept: "application/json",
    "hibp-api-key": key,
    "user-agent": "DefentraEvidence/1.0",
  };
  const safe = encodeURIComponent(email.trim().toLowerCase());
  const breaches: BreachIntelInput["breaches"] = [];
  const pastes: NonNullable<BreachIntelInput["pastes"]> = [];
  try {
    const [bRes, pRes] = await Promise.all([
      fetch(`https://haveibeenpwned.com/api/v3/breachedaccount/${safe}?truncateResponse=false`, { headers }),
      fetch(`https://haveibeenpwned.com/api/v3/pasteaccount/${safe}`, { headers }),
    ]);
    if (bRes.status === 200) {
      const rows = (await bRes.json().catch(() => [])) as Array<{ Name?: string; BreachDate?: string; DataClasses?: string[]; Description?: string }>;
      for (const r of rows) {
        if (!r.Name) continue;
        breaches.push({
          name: r.Name,
          date: r.BreachDate,
          data_classes: r.DataClasses,
          description: typeof r.Description === "string" ? r.Description.replace(/<[^>]+>/g, "").slice(0, 400) : undefined,
        });
      }
    } else if (bRes.status !== 404) {
      return { breaches, pastes, notes: `Have I Been Pwned breach lookup returned HTTP ${bRes.status}` };
    }
    if (pRes.status === 200) {
      const rows = (await pRes.json().catch(() => [])) as Array<{ Source?: string; Date?: string; Title?: string; Id?: string }>;
      for (const r of rows.slice(0, 15)) {
        pastes.push({
          source: r.Source,
          date: r.Date,
          title: r.Title || r.Id || "Paste listing",
        });
      }
    }
  } catch (e) {
    return { breaches, pastes, notes: `Have I Been Pwned lookup error: ${e instanceof Error ? e.message : "unknown"}` };
  }
  return { breaches, pastes };
}

async function fetchEmailBreachIntel(email: string): Promise<BreachIntelInput> {
  const sources = ["XposedOrNot"];
  const notes: string[] = [];
  try {
    const safe = encodeURIComponent(email.trim().toLowerCase());
    const [checkRes, analyticsRes, hibp] = await Promise.all([
      fetch(`https://api.xposedornot.com/v1/check-email/${safe}`, { headers: { Accept: "application/json" } }),
      fetch(`https://api.xposedornot.com/v1/breach-analytics?email=${safe}`, { headers: { Accept: "application/json" } }),
      fetchHibp(email),
    ]);

    const breaches: BreachIntelInput["breaches"] = [];
    const pastes: NonNullable<BreachIntelInput["pastes"]> = [];

    if (checkRes.ok) {
      const j = (await checkRes.json().catch(() => null)) as { breaches?: string[][] } | null;
      const names = j?.breaches?.[0] ?? [];
      for (const n of names) mergeBreach(breaches, { name: String(n) });
    } else if (checkRes.status !== 404) {
      notes.push(`XposedOrNot check-email returned HTTP ${checkRes.status}`);
    }

    if (analyticsRes.ok) {
      const j = (await analyticsRes.json().catch(() => null)) as {
        ExposedBreaches?: { breaches_details?: Array<{ breach: string; xposed_date?: string; xposed_data?: string; details?: string }> };
        PastesSummary?: { cnt?: number; domain?: string; tmpstmp?: string };
        ExposedPastes?: { pasteCnt?: number; pasteDetails?: Array<{ source?: string; date?: string; title?: string; Id?: string }> };
      } | null;
      const detailed = j?.ExposedBreaches?.breaches_details ?? [];
      for (const b of detailed) {
        const dc = typeof b.xposed_data === "string" ? b.xposed_data.split(";").map((s) => s.trim()).filter(Boolean) : [];
        mergeBreach(breaches, { name: String(b.breach), date: b.xposed_date, data_classes: dc, description: b.details });
      }
      const ps = j?.PastesSummary;
      if (ps?.cnt && ps.cnt > 0) {
        pastes.push({ source: ps.domain, date: ps.tmpstmp, title: `${ps.cnt} paste(s) referencing this address` });
      }
      for (const p of j?.ExposedPastes?.pasteDetails ?? []) {
        pastes.push({ source: p.source, date: p.date, title: p.title || p.Id || "Paste listing" });
      }
    }

    if (hibp.breaches.length || hibp.pastes.length) sources.push("Have I Been Pwned");
    for (const b of hibp.breaches) mergeBreach(breaches, b);
    pastes.push(...hibp.pastes);
    if (hibp.notes) notes.push(hibp.notes);

    return {
      source: sources.join(" + "),
      found: breaches.length > 0 || pastes.length > 0,
      breaches,
      pastes,
      notes: notes.length ? notes.join(" ") : undefined,
    };
  } catch (e) {
    return { source: "XposedOrNot", found: false, breaches: [], notes: `Lookup error: ${e instanceof Error ? e.message : "unknown"}` };
  }
}

async function mailAuthForEmail(email: string): Promise<MailAuthSnapshot> {
  const domain = email.split("@")[1]?.trim().toLowerCase() ?? "";
  const snap = await collectMailAuth(domain);
  if ("blocked" in snap) return { domain, blocked: snap.blocked, mx: [], spf: [], dmarc: [], dkim_selectors: [] };
  return {
    domain: snap.domain,
    mx: snap.dns.MX,
    spf: snap.dns.TXT.filter((t) => /v=spf1/i.test(t)),
    dmarc: snap.dmarc,
    dkim_selectors: snap.dkim_selectors.map((d) => d.selector),
  };
}

function explainScanFailure(raw: string): string {
  const s = raw.toLowerCase();
  if (s.includes("ownership not verified") || s.includes("not verified")) {
    return `${raw} Credits for this scan were returned to your balance.`;
  }
  if (s.includes("timeout") || s.includes("fetch") || s.includes("network") || s.includes("econn")) {
    return "Defentra could not reach the target (timeout or network error). Credits for this scan were returned. Check the address and try again.";
  }
  return `The scan could not finish (${raw}). Credits for this scan were returned. You can try again, or contact support if it keeps happening.`;
}

async function refundScanCredits(scanId: string, userId: string) {
  const { data: already } = await supabaseAdmin
    .from("credit_transactions")
    .select("id")
    .eq("scan_id", scanId)
    .eq("reason", "refund")
    .maybeSingle();
  if (already) return;
  const { data: deduction } = await supabaseAdmin
    .from("credit_transactions")
    .select("delta")
    .eq("scan_id", scanId)
    .eq("reason", "scan_deduction")
    .maybeSingle();
  const amount = deduction ? Math.abs(Number(deduction.delta) || 0) : 0;
  if (amount <= 0) return;
  await supabaseAdmin.from("credit_transactions").insert({
    user_id: userId,
    delta: amount,
    reason: "refund",
    scan_id: scanId,
    notes: "Credits returned because this scan did not complete",
  });
}

async function failScan(opts: {
  supabase: { from: (table: string) => any };
  scanId: string;
  userId: string;
  raw: string;
}) {
  const message = explainScanFailure(opts.raw);
  await opts.supabase
    .from("scans")
    .update({ status: "failed", error_message: message, summary: null })
    .eq("id", opts.scanId);
  await refundScanCredits(opts.scanId, opts.userId);
  return { ok: false as const, error: message };
}

async function setProgress(
  supabase: { from: (table: string) => any },
  scanId: string,
  stage: string,
) {
  await supabase.from("scans").update({ summary: stage }).eq("id", scanId).eq("status", "running");
}

export const runScan = createServerFn({ method: "POST" })
  .inputValidator((input: { scanId: string } & NewScanInput) => {
    const parsed = newScanSchema.parse({
      target_type: input.target_type,
      target: input.target,
      depth: input.depth,
      notes: input.notes,
      compliance_framework: input.compliance_framework,
    });
    if (typeof input.scanId !== "string" || input.scanId.length < 10) throw new Error("Invalid scanId");
    return { ...parsed, scanId: input.scanId };
  })
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const v = resolveVerificationTarget(data.target_type, data.target);
    if (v) {
      const { data: row } = await supabase
        .from("target_verifications")
        .select("verified_at")
        .eq("user_id", userId)
        .eq("target_type", v.type)
        .eq("target", v.value)
        .maybeSingle();
      if (!row?.verified_at) {
        const msg = `Target ownership not verified. Verify ${v.type === "domain" ? "domain" : "IP"} "${v.value}" before scanning.`;
        return failScan({ supabase, scanId: data.scanId, userId, raw: msg });
      }
    }

    await supabase.from("scans").update({ status: "running", summary: "Starting scan…" }).eq("id", data.scanId);

    if (data.target_type === "sast" || data.target_type === "dast") {
      return { ok: true as const, queued: true as const };
    }

    if (data.target_type === "email") {
      return runEmailScan({ supabase, userId, scanId: data.scanId, email: data.target });
    }

    return runEvidenceWebScan({
      supabase,
      userId,
      scanId: data.scanId,
      input: data,
    });
  });

const summaryTool = {
  type: "function" as const,
  function: {
    name: "write_executive_summary",
    description: "Write an executive summary of already-collected evidence. Do not invent findings.",
    parameters: {
      type: "object",
      properties: {
        risk_score: { type: "integer", minimum: 0, maximum: 100 },
        summary: { type: "string", description: "3-5 sentences grounded only in the evidence and findings" },
      },
      required: ["risk_score", "summary"],
      additionalProperties: false,
    },
  },
};

function findingRows(scanId: string, userId: string, findings: DerivedFinding[]) {
  const safeStr = (v: unknown, max: number) => (typeof v === "string" ? v : String(v ?? "")).slice(0, max);
  const safeArr = (v: unknown, maxItems: number, maxLen: number) =>
    (Array.isArray(v) ? v : [])
      .slice(0, maxItems)
      .map((x) => safeStr(x, maxLen))
      .filter((s) => s.length > 0);

  return findings.slice(0, 50).map((f) => ({
    scan_id: scanId,
    user_id: userId,
    title: safeStr(f.title, 300) || "Untitled finding",
    severity: SEVERITIES.includes(f.severity as (typeof SEVERITIES)[number]) ? f.severity : "info",
    category: safeStr(f.category, 100) || "General",
    description: safeStr(f.description, 5000),
    affected_component: f.affected_component ? safeStr(f.affected_component, 300) : null,
    mitigation_steps: safeArr(f.mitigation_steps, 20, 1000),
    recommended_tools: safeArr(f.recommended_tools, 20, 200),
    refs: safeArr(f.references, 30, 500),
  }));
}

async function persistFindings(opts: {
  supabase: { from: (table: string) => any };
  scanId: string;
  userId: string;
  findings: DerivedFinding[];
  summary: string;
  risk_score: number;
}) {
  await opts.supabase
    .from("scans")
    .update({
      status: "completed",
      risk_score: opts.risk_score,
      summary: opts.summary,
      completed_at: new Date().toISOString(),
    })
    .eq("id", opts.scanId);

  const rows = findingRows(opts.scanId, opts.userId, opts.findings);
  if (rows.length) await opts.supabase.from("findings").insert(rows);
}

async function triageSummary(
  evidence: Record<string, unknown>,
  findings: DerivedFinding[],
  fallbackSummary: string,
  fallbackRisk: number,
): Promise<{ summary: string; risk_score: number }> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return { summary: fallbackSummary, risk_score: fallbackRisk };

  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content:
              "You are Defentra. You only summarise live scan evidence. Never invent vulnerabilities, never describe exploits or payloads, never add findings that are not listed.",
          },
          {
            role: "user",
            content: `Write an executive summary for this authorized evidence-based scan.\n\nEVIDENCE:\n${JSON.stringify(evidence).slice(0, 12000)}\n\nFINDINGS:\n${JSON.stringify(findings.map((f) => ({ title: f.title, severity: f.severity, category: f.category }))).slice(0, 6000)}\n\nBaseline risk_score (use unless evidence clearly justifies a small adjustment): ${fallbackRisk}`,
          },
        ],
        tools: [summaryTool],
        tool_choice: { type: "function", function: { name: "write_executive_summary" } },
      }),
    });
    if (!res.ok) return { summary: fallbackSummary, risk_score: fallbackRisk };
    const json = await res.json();
    const argsStr = json?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    if (!argsStr) return { summary: fallbackSummary, risk_score: fallbackRisk };
    const parsed = JSON.parse(argsStr) as { risk_score?: number; summary?: string };
    const summary = String(parsed.summary ?? "").slice(0, 4000) || fallbackSummary;
    const risk_score = Math.max(0, Math.min(100, Math.round(Number(parsed.risk_score) || fallbackRisk)));
    return { summary, risk_score };
  } catch {
    return { summary: fallbackSummary, risk_score: fallbackRisk };
  }
}

async function runEvidenceWebScan(opts: {
  supabase: { from: (table: string) => any };
  userId: string;
  scanId: string;
  input: NewScanInput;
}) {
  const { supabase, userId, scanId, input } = opts;
  try {
    const evidence = await collectScanEvidence(
      {
        target_type: input.target_type,
        target: input.target,
        depth: input.depth,
      },
      (stage) => setProgress(supabase, scanId, stage),
    );
    await setProgress(supabase, scanId, "Writing findings…");
    const findings = findingsFromWebEvidence(evidence);
    const fallbackRisk = riskFromFindings(findings);
    const fallbackSummary = summaryFromFindings(evidence, findings);
    const triaged = await triageSummary(evidenceDigest(evidence), findings, fallbackSummary, fallbackRisk);
    await persistFindings({
      supabase,
      scanId,
      userId,
      findings,
      summary: triaged.summary,
      risk_score: triaged.risk_score,
    });
    return { ok: true as const };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return failScan({ supabase, scanId, userId, raw: msg });
  }
}

async function runEmailScan(opts: {
  supabase: { from: (table: string) => any };
  userId: string;
  scanId: string;
  email: string;
}) {
  const { supabase, userId, scanId, email } = opts;
  try {
    await setProgress(supabase, scanId, "Looking up public breach listings…");
    const intelP = fetchEmailBreachIntel(email);
    await setProgress(supabase, scanId, "Checking SPF, DKIM, and DMARC…");
    const mailP = mailAuthForEmail(email);
    const [intel, mail] = await Promise.all([intelP, mailP]);
    await setProgress(supabase, scanId, "Writing findings…");
    const findings = [...findingsFromBreachIntel(email, intel), ...findingsFromMailAuth(email, mail)];
    const fallbackRisk = riskFromFindings(findings);
    const fallbackSummary = summaryFromBreachIntel(email, intel, findings);
    const digest = {
      source: intel.source,
      found: intel.found,
      breaches: intel.breaches.map((b) => ({ name: b.name, date: b.date, data_classes: b.data_classes })),
      pastes: intel.pastes,
      notes: intel.notes,
      mail_auth: mail,
    };
    const triaged = await triageSummary(digest, findings, fallbackSummary, fallbackRisk);
    await persistFindings({
      supabase,
      scanId,
      userId,
      findings,
      summary: triaged.summary,
      risk_score: triaged.risk_score,
    });
    return { ok: true as const };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return failScan({ supabase, scanId, userId, raw: msg });
  }
}
