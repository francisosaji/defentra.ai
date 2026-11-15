import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { supabase } from "@/integrations/supabase/client";
import {
  newScanSchema,
  targetTypes,
  scanDepths,
  complianceFrameworks,
  type TargetType,
  type ScanDepth,
  type ComplianceFramework,
} from "@/lib/scan-schema";
import { runScan } from "@/lib/scan.functions";
import { createPentestScan, getPentestConfig } from "@/lib/pentest.functions";
import { recordScanMeta } from "@/lib/abuse.functions";
import { createVerification, checkVerification, rotateVerificationToken } from "@/lib/verification.functions";
import { resolveVerificationTarget } from "@/lib/verification-utils";
import { VerificationPanel, VerificationTeaser } from "@/components/verification-panel";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertTriangle, Network, Mail, Zap, Coins, Code2, Globe2 } from "lucide-react";
import { CyberPage, CyberCard, CyberCardHeader } from "@/components/cyber-page";
import { useCreditBalance } from "@/lib/credits";
import { SCAN_COSTS, SCAN_DEPTH_BLURBS } from "@/lib/scan-costs";
import { SCAN_SCOPE_NOTE } from "@/lib/scan-scope";
import { PENTEST_SCOPE_NOTE, PENTEST_TERMS_LINE, SAST_ATTESTATION, DAST_OWNERSHIP_ATTESTATION, DAST_ACTIVE_ATTESTATION, VERIFICATION_MAX_AGE_MS } from "@/lib/pentest-scope";
import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";


export const Route = createFileRoute("/app/scan/new")({
  head: () => ({ meta: [{ title: "New scan — Defentra" }] }),
  component: () => <AuthProvider><AppShell><NewScanPage /></AppShell></AuthProvider>,
});

const placeholders: Record<TargetType, string> = {
  ip: "192.0.2.10",
  domain: "example.com",
  webapp: "https://app.example.com",
  network: "192.168.1.0/24",
  email: "you@example.com",
  sast: "https://github.com/you/your-repo",
  dast: "https://app.example.com",
};

const targetLabels: Record<TargetType, string> = {
  ip: "IP",
  domain: "Domain",
  webapp: "Web App",
  network: "Network",
  email: "Email",
  sast: "Code Scan",
  dast: "Web App Test",
};

const targetHints: Record<TargetType, string> = {
  ip: "Public IPv4 or IPv6 you own. Live TCP connect on common ports, reverse DNS, and HTTP/TLS if a web service answers. Private RFC1918 addresses cannot be reached from Defentra cloud.",
  domain: "Fully-qualified domain. Live TLS, security headers, DNS (NS/MX/SOA/CAA/DNSSEC), SPF/DKIM/DMARC, www HTTPS, and unauthenticated exposure-path checks.",
  webapp: "Full URL including https:// (custom ports allowed). Same live checks as a domain scan, against this origin. IP hosts must prove ownership with a file, header, or meta tag on that origin — DNS TXT does not apply.",
  network: "Public CIDR or range. Cloud scans the verified base IP only (private RFC1918 ranges are not reachable from Defentra).",
  email: "Public breach and paste listings for this address (XposedOrNot, and Have I Been Pwned if configured), plus SPF/DKIM/DMARC on the mailbox domain. This is not a hidden-service crawl.",
  sast: "Automated penetration testing (SAST) of source you own: Semgrep (OWASP / CI / secrets), Gitleaks, and Trivy SCA. GitHub (read clone) or ZIP. Code stays in the sandbox and is deleted within 24 hours.",
  dast: "Automated penetration testing (DAST) of a verified host with OWASP ZAP. Baseline = spider + passive. Active = OWASP Top 10 probes, rate-capped, same host only.",
};

const frameworkLabels: Record<ComplianceFramework, string> = {
  none: "None",
  cis: "CIS v8",
  nist_csf: "NIST CSF",
  pci_dss: "PCI-DSS",
  iso_27001: "ISO 27001",
};

const COSTS = SCAN_COSTS;

function NewScanPage() {
  const { user, session } = useAuth();
  const navigate = useNavigate();
  const runScanFn = useServerFn(runScan);
  const createPentestFn = useServerFn(createPentestScan);
  const getPentestConfigFn = useServerFn(getPentestConfig);
  const recordScanMetaFn = useServerFn(recordScanMeta);
  const { balance, refresh: refreshBalance } = useCreditBalance(user);
  const [targetType, setTargetType] = useState<TargetType>("domain");
  const [target, setTarget] = useState("");
  const [depth, setDepth] = useState<ScanDepth>("standard");
  const [framework, setFramework] = useState<ComplianceFramework>("none");
  const [notes, setNotes] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [sastAttested, setSastAttested] = useState(false);
  const [dastReconfirm, setDastReconfirm] = useState(false);
  const [dastActiveAck, setDastActiveAck] = useState(false);
  const [sastSource, setSastSource] = useState<"git" | "zip">("git");
  const [sastBranch, setSastBranch] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [pentestCfg, setPentestCfg] = useState<{ sastCredits: number; dastBaselineCredits: number; dastActiveCredits: number; dastActiveEnabled: boolean; zipMaxMb: number } | null>(null);

  const isNetwork = targetType === "network";
  const isPentest = targetType === "sast" || targetType === "dast";
  const cost = targetType === "sast"
    ? (pentestCfg?.sastCredits ?? COSTS.sast.standard)
    : targetType === "dast"
      ? (depth === "quick" ? (pentestCfg?.dastBaselineCredits ?? COSTS.dast.quick) : (pentestCfg?.dastActiveCredits ?? COSTS.dast.standard))
      : COSTS[targetType][depth];
  const insufficient = balance !== null && balance < cost;
  const noCredits = balance !== null && balance <= 0;

  // Ownership verification (skip for email — public breach data)
  const verifyTarget = resolveVerificationTarget(targetType, target);
  const [verifRow, setVerifRow] = useState<{
    id: string; token: string; verified_at: string | null; target_type: "domain" | "ip"; target: string; last_error?: string | null; method?: string | null;
  } | null>(null);
  const [verifLoading, setVerifLoading] = useState(false);
  const [verifChecking, setVerifChecking] = useState(false);
  const createVerificationFn = useServerFn(createVerification);
  const checkVerificationFn = useServerFn(checkVerification);
  const rotateVerificationFn = useServerFn(rotateVerificationToken);

  // Look up existing verification whenever target changes
  useEffect(() => {
    setVerifRow(null);
    if (!user || !verifyTarget) return;
    let cancelled = false;
    (async () => {
      const { data: row } = await supabase
        .from("target_verifications")
        .select("id, token, verified_at, target_type, target, last_error, method")
        .eq("user_id", user.id)
        .eq("target_type", verifyTarget.type)
        .eq("target", verifyTarget.value)
        .maybeSingle();
      if (!cancelled && row) setVerifRow(row as never);
    })();
    return () => { cancelled = true; };
  }, [user, verifyTarget?.type, verifyTarget?.value]);

  const shownVerifRow = verifRow
    && verifyTarget
    && verifRow.target === verifyTarget.value
    && verifRow.target_type === verifyTarget.type
    ? verifRow
    : null;
  const verificationStale = targetType === "dast" && !!shownVerifRow?.verified_at
    && Date.now() - Date.parse(shownVerifRow.verified_at) > VERIFICATION_MAX_AGE_MS;
  const isVerified = targetType === "sast"
    ? sastAttested
    : (!verifyTarget || (!!shownVerifRow?.verified_at && !verificationStale));

  useEffect(() => {
    getPentestConfigFn({}).then((c) => setPentestCfg(c)).catch(() => {});
  }, [getPentestConfigFn]);

  const startVerification = async () => {
    if (!user || !session || !verifyTarget) return;
    setVerifLoading(true);
    try {
      const res = await createVerificationFn({
        data: { target_type: verifyTarget.type, target: verifyTarget.value },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) { toast.error(res.error); return; }
      setVerifRow(res.verification as never);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not generate a token for this target.");
    } finally {
      setVerifLoading(false);
    }
  };

  const runVerificationCheck = async () => {
    if (!session || !shownVerifRow) return;
    setVerifChecking(true);
    try {
      const res = await checkVerificationFn({
        data: { id: shownVerifRow.id, origins: verifyTarget?.origins },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok && res.verified) {
        toast.success("Ownership verified ✓");
        setVerifRow({
          ...shownVerifRow,
          verified_at: new Date().toISOString(),
          last_error: null,
          method: "method" in res ? (res.method as string | null) : shownVerifRow.method,
        });
      } else {
        const msg = res.ok === false ? res.error : (res as { error?: string }).error ?? "Not verified yet";
        toast.error(msg, { duration: 8000 });
        setVerifRow({ ...shownVerifRow, last_error: msg });
      }
    } finally {
      setVerifChecking(false);
    }
  };

  const rotateToken = async () => {
    if (!session || !shownVerifRow) return;
    setVerifLoading(true);
    try {
      const res = await rotateVerificationFn({
        data: { id: shownVerifRow.id },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) { toast.error(res.error); return; }
      setVerifRow(res.verification as never);
      toast.success("New token generated. Re-publish it on the server, then verify.");
    } finally {
      setVerifLoading(false);
    }
  };


  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accepted) { toast.error("Please confirm the authorisation notice."); return; }
    if (!user || !session) return;
    if (targetType === "dast" && !dastReconfirm) { toast.error("Re-confirm ownership of this host."); return; }
    if (targetType === "dast" && depth !== "quick" && !dastActiveAck) { toast.error("Active Web App Tests need a second confirmation."); return; }
    if (!isVerified) { toast.error(targetType === "sast" ? "Attest that you own this code or have written authorization." : "Please verify ownership of this target before scanning."); return; }

    if (insufficient) {
      toast.error(`This scan did not start. You need ${cost} credits and have ${balance ?? 0}. Nothing was charged.`);
      navigate({ to: "/app/billing" });
      return;
    }
    const parsed = newScanSchema.safeParse({
      target_type: targetType,
      target: targetType === "sast" && sastSource === "zip" ? (zipFile?.name || "source.zip") : target,
      depth,
      notes: notes || undefined,
      compliance_framework: isNetwork ? framework : undefined,
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }

    if (!consentOpen) {
      setConsentOpen(true);
      return;
    }

    setConsentOpen(false);
    setSubmitting(true);

    if (isPentest) {
      let inbox_id: string | undefined;
      if (targetType === "sast" && sastSource === "zip") {
        if (!zipFile) { toast.error("Choose a ZIP of source you own."); setSubmitting(false); return; }
        const fd = new FormData();
        fd.append("file", zipFile);
        const up = await fetch("/api/sast/upload", {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}` },
          body: fd,
        });
        const upJson = await up.json() as { ok?: boolean; inbox_id?: string; error?: string };
        if (!upJson.ok || !upJson.inbox_id) {
          toast.error(upJson.error ?? "ZIP upload failed");
          setSubmitting(false);
          return;
        }
        inbox_id = upJson.inbox_id;
      }
      const res = await createPentestFn({
        data: {
          target_type: parsed.data.target_type as "sast" | "dast",
          target: parsed.data.target,
          depth: parsed.data.depth,
          notes: targetType === "sast" && sastBranch ? `branch:${sastBranch}` : parsed.data.notes,
          sast_attested: sastAttested,
          dast_ownership_reconfirmed: dastReconfirm,
          dast_active_ack: dastActiveAck,
          source_kind: targetType === "sast" ? (sastSource === "zip" ? "zip" : "git") : undefined,
          github_repo: targetType === "sast" && sastSource !== "zip" ? parsed.data.target : undefined,
          branch: sastBranch || undefined,
          inbox_id,
        },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) {
        toast.error(res.error);
        setSubmitting(false);
        return;
      }
      refreshBalance();
      toast.info("Job queued for the isolated worker…");
      navigate({ to: "/app/scans/$scanId", params: { scanId: (res.scan as { id: string }).id } });
      return;
    }

    const { data: created, error } = await supabase
      .from("scans")
      .insert({
        user_id: user.id,
        target: parsed.data.target,
        target_type: parsed.data.target_type,
        depth: parsed.data.depth,
        notes: parsed.data.notes ?? null,
        status: "pending",
        compliance_framework: isNetwork && framework !== "none" ? framework : null,
      } as never)
      .select()
      .single();
    if (error || !created) {
      const msg = error?.message ?? "Failed to create scan";
      if (msg.includes("INSUFFICIENT_CREDITS")) {
        toast.error("This scan did not start — you do not have enough credits. Nothing was charged.");
        await refreshBalance();
        navigate({ to: "/app/billing" });
      } else {
        toast.error(msg);
      }
      setSubmitting(false);
      return;
    }

    refreshBalance();
    toast.info(
      parsed.data.target_type === "domain" || parsed.data.target_type === "webapp"
        ? "Scan started — collecting live HTTP, TLS, and DNS evidence…"
        : isNetwork
          ? "Network audit started — analysing range with AI…"
          : "Scan started — analysing target with AI…",
    );
    navigate({ to: "/app/scans/$scanId", params: { scanId: created.id } });

    // Record requester IP / user-agent server-side for traceability (best-effort)
    recordScanMetaFn({
      data: { scanId: created.id },
      headers: { Authorization: `Bearer ${session.access_token}` },
    }).catch(() => { /* non-blocking */ });

    runScanFn({
      data: {
        scanId: created.id,
        target_type: parsed.data.target_type,
        target: parsed.data.target,
        depth: parsed.data.depth,
        notes: parsed.data.notes,
        compliance_framework: parsed.data.compliance_framework,
      },
      headers: { Authorization: `Bearer ${session.access_token}` },
    }).catch((e) => {
      const msg = e instanceof Error ? e.message : "The scan could not finish.";
      toast.error(msg.includes("INSUFFICIENT") ? "This scan did not start. Nothing was charged." : msg);
    });
  };

  return (
    <CyberPage title="New scan" subtitle="configure assessment" badge="recon · launchpad" maxWidth="max-w-3xl">
      <div
        className="flex items-start gap-3 rounded-md border p-4 text-sm backdrop-blur"
        style={{
          borderColor: "color-mix(in oklab, var(--c-amber) 40%, transparent)",
          backgroundColor: "color-mix(in oklab, var(--c-amber) 10%, transparent)",
        }}
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0" style={{ color: "var(--c-amber)" }} />
        <p className="text-foreground/90">
          Domain and web-app scans collect <strong>live evidence</strong> (HTTP headers, TLS, DNS, and unauthenticated path status) on assets you have verified. IP, network, and email scans still use AI-assisted reporting.
          Code Scan and Web App Test are automated penetration testing (SAST & DAST) of assets you own. {PENTEST_TERMS_LINE}{" "}
          {isPentest ? PENTEST_SCOPE_NOTE : SCAN_SCOPE_NOTE}
        </p>
      </div>

      <CyberCard className="mt-6" accent="var(--c-cyan)">
        <CyberCardHeader label="// new_scan.cfg" right={<><Zap className="h-3 w-3" /> live</>} />
        <form onSubmit={onSubmit} className="space-y-5 p-4 sm:p-6">
        <div>
          <label className="mb-2 block font-mono text-xs uppercase text-muted-foreground">Assessment type</label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {targetTypes.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTargetType(t)}
                className={`flex min-h-11 items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-sm font-semibold uppercase sm:px-3 ${targetType === t ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:bg-muted"}`}
              >
                {t === "network" && <Network className="h-3.5 w-3.5" />}
                {t === "email" && <Mail className="h-3.5 w-3.5" />}
                {t === "sast" && <Code2 className="h-3.5 w-3.5" />}
                {t === "dast" && <Globe2 className="h-3.5 w-3.5" />}
                {targetLabels[t]}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{targetHints[targetType]}</p>
        </div>

        {!(targetType === "sast" && sastSource === "zip") && (
        <label className="block">
          <span className="mb-1 block font-mono text-xs uppercase text-muted-foreground">{isNetwork ? "Network range" : "Target"}</span>
          <input value={target} onChange={(e) => setTarget(e.target.value)} maxLength={500} placeholder={placeholders[targetType]} inputMode={targetType === "email" ? "email" : "url"} autoCapitalize="none" autoCorrect="off" className="w-full min-h-11 rounded-md border border-input bg-background px-3 py-2 text-base outline-none focus:border-primary sm:text-sm" />
        </label>
        )}

        {targetType === "sast" && (
          <div className="space-y-3 rounded-md border border-border p-3">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setSastSource("git")} className={`min-h-11 rounded-md border text-sm ${sastSource === "git" ? "border-primary bg-primary/10" : "border-border"}`}>Git repo</button>
              <button type="button" onClick={() => setSastSource("zip")} className={`min-h-11 rounded-md border text-sm ${sastSource === "zip" ? "border-primary bg-primary/10" : "border-border"}`}>ZIP upload</button>
            </div>
            {sastSource === "git" && (
              <label className="block text-xs text-muted-foreground">
                Branch (optional)
                <input value={sastBranch} onChange={(e) => setSastBranch(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" placeholder="default branch" />
              </label>
            )}
            {sastSource === "zip" && (
              <input type="file" accept=".zip" onChange={(e) => setZipFile(e.target.files?.[0] ?? null)} className="text-sm" />
            )}
            <a href="/auth/github/start" className="text-xs text-primary hover:underline">Connect GitHub (read clone of repos you grant)</a>
          </div>
        )}

        {targetType !== "sast" && (
        <div>
          <label className="mb-2 block font-mono text-xs uppercase text-muted-foreground">{targetType === "dast" ? "Test depth" : "Scan depth"}</label>
          <div className={`grid gap-2 ${targetType === "dast" ? "grid-cols-2" : "grid-cols-3"}`}>
            {(targetType === "dast" ? (["quick", "standard"] as const) : scanDepths).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDepth(d)}
                disabled={targetType === "dast" && d !== "quick" && pentestCfg?.dastActiveEnabled === false}
                className={`min-h-11 rounded-md border px-2 py-2 text-sm font-semibold uppercase sm:px-3 ${depth === d ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:bg-muted"}`}
              >
                {targetType === "dast" ? (d === "quick" ? "Baseline" : "Active") : d}
                <span className="ml-1 text-[10px] opacity-70">{
                  targetType === "dast"
                    ? (d === "quick" ? (pentestCfg?.dastBaselineCredits ?? "…") : (pentestCfg?.dastActiveCredits ?? "…"))
                    : COSTS[targetType][d]
                }cr</span>
              </button>
            ))}
          </div>
        </div>
        )}
        {targetType === "sast" && (
          <p className="font-mono text-xs text-muted-foreground">Cost: {pentestCfg?.sastCredits ?? "…"} credits (from platform config)</p>
        )}

        {isNetwork && (
          <div>
            <label className="mb-2 block font-mono text-xs uppercase text-muted-foreground">Compliance framework (optional)</label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {complianceFrameworks.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFramework(f)}
                  className={`min-h-11 rounded-md border px-2 py-2 font-mono text-xs uppercase ${framework === f ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground hover:bg-muted"}`}
                >
                  {frameworkLabels[f]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">When set, findings are mapped to controls in the chosen framework.</p>
          </div>
        )}

        <label className="block">
          <span className="mb-1 block font-mono text-xs uppercase text-muted-foreground">Notes (optional)</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2 text-base outline-none focus:border-primary sm:text-sm" />
        </label>

        {targetType === "sast" && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={sastAttested} onChange={(e) => setSastAttested(e.target.checked)} className="mt-1" />
            <span>{SAST_ATTESTATION}. {PENTEST_TERMS_LINE}</span>
          </label>
        )}
        {targetType === "dast" && (
          <>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={dastReconfirm} onChange={(e) => setDastReconfirm(e.target.checked)} className="mt-1" />
              <span>{DAST_OWNERSHIP_ATTESTATION}. {PENTEST_TERMS_LINE}</span>
            </label>
            {depth !== "quick" && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={dastActiveAck} onChange={(e) => setDastActiveAck(e.target.checked)} className="mt-1" />
                <span>{DAST_ACTIVE_ATTESTATION}</span>
              </label>
            )}
            {verificationStale && (
              <p className="text-sm text-destructive">Verification is older than 90 days. Re-verify this host before a Web App Test can start.</p>
            )}
          </>
        )}

        {targetType !== "email" && targetType !== "sast" && (
          verifyTarget ? (
            <VerificationPanel
              verifyTarget={verifyTarget}
              scanKind={targetType}
              verifRow={shownVerifRow}
              verifLoading={verifLoading}
              verifChecking={verifChecking}
              isVerified={!!verifRow?.verified_at}
              startVerification={startVerification}
              runVerificationCheck={runVerificationCheck}
              rotateToken={rotateToken}
            />
          ) : (
            <VerificationTeaser kind={targetType} />
          )
        )}


        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1" />
          <span className="text-muted-foreground">
            I confirm I am authorised to assess this target and agree to Defentra's{" "}
            <PolicyDialog kind="terms" />{" "}and{" "}<PolicyDialog kind="privacy" />.
          </span>
        </label>

        <div className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-sm">
          <span className="text-muted-foreground">Cost</span>
          <span className="font-mono font-semibold">
            <span className={insufficient ? "text-destructive" : "text-primary"}>{cost}</span>
            <span className="text-muted-foreground"> / {balance ?? "…"} available</span>
          </span>
        </div>

        {(noCredits || insufficient) && (
          <div
            className="flex items-start gap-3 rounded-md border p-4 text-sm"
            style={{
              borderColor: "color-mix(in oklab, var(--destructive) 50%, transparent)",
              backgroundColor: "color-mix(in oklab, var(--destructive) 10%, transparent)",
            }}
          >
            <Coins className="mt-0.5 h-5 w-5 flex-shrink-0 text-destructive" />
            <div className="flex-1">
              <p className="font-semibold text-foreground">
                {noCredits ? "You're out of credits." : `Not enough credits — this scan costs ${cost}, you have ${balance}.`}
              </p>
              <p className="mt-1 text-muted-foreground">Top up to keep scanning. Credits never expire.</p>
              <Link
                to="/app/billing"
                className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-1.5 font-mono text-xs uppercase text-destructive hover:bg-destructive/20"
              >
                Purchase credits →
              </Link>
            </div>
          </div>
        )}

          <button
            disabled={submitting || insufficient || noCredits || !isVerified}
            className="w-full min-h-12 rounded-md py-3 text-sm font-semibold text-background shadow-lg transition hover:scale-[1.01] disabled:opacity-50 disabled:hover:scale-100"
            style={{
              backgroundImage: "linear-gradient(90deg, var(--c-cyan), var(--c-purple))",
              boxShadow: "0 0 30px color-mix(in oklab, var(--c-purple) 35%, transparent)",
            }}
          >
            {submitting ? "Launching…" : noCredits ? "Out of credits" : insufficient ? "Insufficient credits" : !isVerified ? "Verify target first" : isNetwork ? "Launch network audit" : "Launch scan"}
          </button>
        </form>
        <Dialog open={consentOpen} onOpenChange={setConsentOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirm this scan</DialogTitle>
              <DialogDescription>
                Credits are spent when the scan is created. Review the details once, then start.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 text-sm">
              <p><span className="text-muted-foreground">Target:</span> <span className="font-mono font-semibold">{target || "—"}</span></p>
              <p><span className="text-muted-foreground">Type:</span> {targetLabels[targetType]} · {depth}</p>
              <p><span className="text-muted-foreground">What will be checked:</span> {targetHints[targetType]} {isPentest ? (targetType === "dast" ? (depth === "quick" ? "Baseline: spider + passive only." : "Active: OWASP Top 10 probes, rate-capped, non-destructive.") : "Static analysis, secrets, and dependencies.") : SCAN_DEPTH_BLURBS[depth].summary}</p>
              <p><span className="text-muted-foreground">Credit cost:</span> <span className="font-mono font-semibold">{cost}</span> (you have {balance ?? "…"})</p>
              <p className="text-muted-foreground">{isPentest ? PENTEST_SCOPE_NOTE : SCAN_SCOPE_NOTE}</p>
              <p>{isPentest ? PENTEST_TERMS_LINE : "You already confirmed you are authorised to assess this target."}</p>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setConsentOpen(false)}>Back</Button>
              <Button
                type="button"
                disabled={submitting}
                onClick={() => {
                  void onSubmit({ preventDefault() {} } as FormEvent);
                }}
              >
                {submitting ? "Starting…" : `Confirm and spend ${cost} credits`}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CyberCard>
    </CyberPage>
  );
}

function PolicyDialog({ kind }: { kind: "terms" | "privacy" }) {
  const isTerms = kind === "terms";
  const title = isTerms ? "Terms of Service" : "Privacy Policy";
  const label = isTerms ? "Terms" : "Privacy Policy";
  const fullPath = isTerms ? "/terms" : "/privacy";

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="text-primary hover:underline">{label}</button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Summary of Defentra's {title.toLowerCase()}.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[55vh] pr-4">
          {isTerms ? <TermsSummary /> : <PrivacySummary />}
        </ScrollArea>
        <DialogFooter className="gap-2 sm:gap-2">
          <Link to={fullPath} target="_blank" className="text-sm text-primary hover:underline self-center mr-auto">
            Open full {label.toLowerCase()} ↗
          </Link>
          <DialogClose asChild>
            <Button type="button" variant="outline">Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TermsSummary() {
  return (
    <div className="space-y-3 text-sm text-muted-foreground">
      <p><strong className="text-foreground">Authorised use only.</strong> You may only scan systems you own or have explicit, documented permission to assess. Unauthorised scanning may violate computer-misuse laws.</p>
      <p><strong className="text-foreground">Evidence-based analysis.</strong> Website, domain, IP, network, and email jobs are vulnerability scanning. Code Scan and Web App Test are automated penetration testing (SAST & DAST) of authorized assets only. {PENTEST_TERMS_LINE} {SCAN_SCOPE_NOTE}</p>
      <p><strong className="text-foreground">Acceptable use.</strong> No attacks, exfiltration, denial-of-service, or disruption of third-party systems. No illegal, harmful, or abusive activity.</p>
      <p><strong className="text-foreground">Credits & billing.</strong> Scans consume credits. Purchases are non-refundable except where required by law.</p>
      <p><strong className="text-foreground">No warranty / liability cap.</strong> The service is provided "as is". Defentra is not liable for damages arising from your use of scan results.</p>
      <p><strong className="text-foreground">Account responsibility.</strong> You are responsible for activity under your account and for keeping credentials secure.</p>
    </div>
  );
}

function PrivacySummary() {
  return (
    <div className="space-y-3 text-sm text-muted-foreground">
      <p><strong className="text-foreground">What we collect.</strong> Account info (email, auth provider), scan inputs (targets, notes), scan results, billing metadata, and basic usage logs.</p>
      <p><strong className="text-foreground">How we use it.</strong> To run scans, deliver results, process payments, prevent abuse, and improve the service.</p>
      <p><strong className="text-foreground">Sharing.</strong> We don't sell your data. Limited processors (hosting, payments, AI inference) handle data on our behalf under contract.</p>
      <p><strong className="text-foreground">Retention.</strong> Scan history is retained while your account is active. You can delete scans or your account at any time.</p>
      <p><strong className="text-foreground">Your rights.</strong> Access, export, correct, or delete your data by contacting support.</p>
      <p><strong className="text-foreground">Security.</strong> Encryption in transit, role-based access, and row-level security on stored data.</p>
    </div>
  );
}
