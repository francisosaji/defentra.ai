import { useEffect, useState } from "react";
import { Copy, Download, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { TargetType } from "@/lib/scan-schema";
import {
  dnsRecordHost,
  expectedTokenLine,
  proofFileUrls,
  type VerificationTarget,
  verificationFileName,
  verificationWellKnownPath,
} from "@/lib/verification-utils";

export type VerifRow = {
  id: string;
  token: string;
  verified_at: string | null;
  target_type: "domain" | "ip";
  target: string;
  last_error?: string | null;
  method?: string | null;
};

type Tab = "file" | "dns" | "meta";

function CopyBtn({ value }: { value: string }) {
  return (
    <button
      type="button"
      aria-label="Copy"
      onClick={() => { navigator.clipboard.writeText(value); toast.success("Copied"); }}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border hover:bg-muted"
    >
      <Copy className="h-4 w-4" />
    </button>
  );
}

function CodeBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <div className="font-mono text-[11px] uppercase text-muted-foreground">{label}</div>
      <div className="flex items-start gap-2">
        <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap break-all rounded-md border border-border bg-background p-2 font-mono text-xs">{value}</pre>
        <CopyBtn value={value} />
      </div>
    </div>
  );
}

function methodLabel(method?: string | null) {
  if (method === "dns_txt") return "DNS TXT";
  if (method === "http_file") return "token file";
  if (method === "http_header") return "HTTP header";
  if (method === "html_meta") return "HTML meta tag";
  return "ownership token";
}

function introFor(scanKind: TargetType | undefined, type: VerificationTarget["type"]) {
  if (scanKind === "network") {
    return "Network scans are blocked until this token is live on the first public IP of the range (the network base). Embed it on that host via cPanel, nginx, Apache, IIS, or your app, then click Verify.";
  }
  if (scanKind === "webapp" && type === "ip") {
    return "This web app is an IP origin (including any custom port). DNS TXT cannot prove an IP. Publish a file, header, or meta tag on that same origin, then click Verify.";
  }
  if (type === "ip") {
    return "IP scans stay blocked until this token is live on the host. Embed it on the server you control (cPanel, reverse proxy, or app), then click Verify. DNS TXT cannot prove an IP.";
  }
  return "Domain scans stay blocked until this token is live. Add a DNS TXT record (cPanel Zone Editor / Cloudflare) or publish a file, header, or meta tag on the site, then click Verify.";
}

export function VerificationTeaser({ kind }: { kind: TargetType }) {
  const noun =
    kind === "network" ? "CIDR or IP range" :
    kind === "webapp" ? "full URL" :
    kind === "ip" ? "IP address" :
    "domain";
  return (
    <div className="rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
      <div className="flex items-start gap-2">
        <ShieldCheck className="mt-0.5 h-4 w-4 text-primary" />
        <div>
          <p className="font-semibold text-foreground">Ownership token required</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Enter a {noun} you own. Defentra will generate a token to embed on that server, cPanel, or network host. Scans of IPs, networks, and servers you have not proven stay disabled.
          </p>
        </div>
      </div>
    </div>
  );
}

export function VerificationPanel({
  verifyTarget,
  scanKind,
  verifRow,
  verifLoading,
  verifChecking,
  isVerified,
  startVerification,
  runVerificationCheck,
  rotateToken,
}: {
  verifyTarget: VerificationTarget;
  scanKind?: TargetType;
  verifRow: VerifRow | null;
  verifLoading: boolean;
  verifChecking: boolean;
  isVerified: boolean;
  startVerification: () => Promise<void>;
  runVerificationCheck: () => Promise<void>;
  rotateToken?: () => Promise<void>;
}) {
  const [tab, setTab] = useState<Tab>(verifyTarget.type === "ip" ? "file" : "dns");
  useEffect(() => {
    setTab(verifyTarget.type === "ip" ? "file" : "dns");
  }, [verifyTarget.type, verifyTarget.value]);
  const expected = verifRow ? expectedTokenLine(verifRow.token) : "";
  const primaryOrigin = verifyTarget.origins[0] ?? (verifyTarget.type === "ip" ? `http://${verifyTarget.value}` : `https://${verifyTarget.value}`);
  const fileUrl = `${primaryOrigin.replace(/\/$/, "")}/${verificationFileName()}`;
  const wellKnownUrl = `${primaryOrigin.replace(/\/$/, "")}${verificationWellKnownPath()}`;
  const dnsHost = dnsRecordHost(verifyTarget.value);
  const checkUrls = proofFileUrls(verifyTarget.origins).slice(0, 4);

  const downloadFile = () => {
    const blob = new Blob([`${expected}\n`], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = verificationFileName();
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (isVerified) {
    return (
      <div
        className="flex flex-wrap items-center gap-2 rounded-md border p-3 text-sm"
        style={{
          borderColor: "color-mix(in oklab, var(--c-green, #22c55e) 40%, transparent)",
          backgroundColor: "color-mix(in oklab, var(--c-green, #22c55e) 10%, transparent)",
        }}
      >
        <ShieldCheck className="h-4 w-4" style={{ color: "var(--c-green, #22c55e)" }} />
        <span className="flex-1 text-foreground/90">
          Ownership verified for <span className="font-mono break-all">{verifyTarget.value}</span>
          {verifRow?.method ? <span className="text-muted-foreground"> via {methodLabel(verifRow.method)}</span> : null}
        </span>
        {rotateToken && (
          <button
            type="button"
            onClick={rotateToken}
            className="min-h-11 rounded-md border border-border bg-background px-3 text-xs font-semibold"
          >
            Rotate token
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
      <div className="mb-3 flex items-start gap-2">
        <ShieldCheck className="mt-0.5 h-4 w-4 text-primary" />
        <div className="flex-1">
          <p className="font-semibold text-foreground">
            Prove you own <span className="font-mono break-all">{verifyTarget.value}</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{introFor(scanKind, verifyTarget.type)}</p>
        </div>
      </div>

      <ol className="mb-4 grid gap-2 text-[11px] uppercase tracking-wide text-muted-foreground sm:grid-cols-3">
        <li className="rounded-md border border-border bg-background px-2 py-1.5">1. Generate token</li>
        <li className="rounded-md border border-border bg-background px-2 py-1.5">2. Embed on the host</li>
        <li className="rounded-md border border-border bg-background px-2 py-1.5">3. Verify, then scan</li>
      </ol>

      {!verifRow ? (
        <button
          type="button"
          onClick={startVerification}
          disabled={verifLoading}
          className="min-h-11 rounded-md bg-primary px-3 py-2 font-mono text-xs uppercase text-primary-foreground disabled:opacity-50"
        >
          {verifLoading ? "Generating…" : "Generate verification token"}
        </button>
      ) : (
        <div className="space-y-4">
          <CodeBlock label="Token (file contents / TXT value)" value={expected} />

          <div className="flex flex-wrap gap-2">
            {(["file", ...(verifyTarget.type === "domain" ? ["dns" as const] : []), "meta"] as Tab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`min-h-11 rounded-md border px-3 text-xs font-semibold uppercase ${
                  tab === t ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground"
                }`}
              >
                {t === "file" ? "File / cPanel" : t === "dns" ? "DNS TXT" : "Header or meta"}
              </button>
            ))}
          </div>

          {tab === "dns" && verifyTarget.type === "domain" && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                In cPanel → Zone Editor (or Cloudflare / Route 53), add a TXT record. DNS can take a few minutes to appear.
              </p>
              <CodeBlock label="Host / name" value={dnsHost} />
              <CodeBlock label="Type" value="TXT" />
              <CodeBlock label="Value" value={expected} />
            </div>
          )}

          {tab === "file" && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Publish a plain-text file Defentra can fetch from this host. For a Node/Python app on a custom port
                (for example :5000), put the file on that same origin — not only ports 80/443.
              </p>
              <CodeBlock label="URL Defentra will check first" value={fileUrl} />
              <CodeBlock label="Also accepted" value={wellKnownUrl} />
              <button
                type="button"
                onClick={downloadFile}
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-background px-3 text-xs font-semibold"
              >
                <Download className="h-4 w-4" /> Download {verificationFileName()}
              </button>
              <details className="rounded-md border border-border bg-background p-3">
                <summary className="cursor-pointer font-semibold">cPanel / public_html</summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
                  <li>Open File Manager → public_html (or the document root for this vhost).</li>
                  <li>Upload the downloaded file as <span className="font-mono">{verificationFileName()}</span>.</li>
                  <li>Open {fileUrl} in a browser and confirm the token is the only content.</li>
                </ol>
              </details>
              <details className="rounded-md border border-border bg-background p-3">
                <summary className="cursor-pointer font-semibold">Nginx</summary>
                <CodeBlock
                  label="server snippet"
                  value={`location = /${verificationFileName()} {\n  default_type text/plain;\n  return 200 "${expected}\\n";\n}\nlocation = /.well-known/${verificationFileName()} {\n  default_type text/plain;\n  return 200 "${expected}\\n";\n}`}
                />
              </details>
              <details className="rounded-md border border-border bg-background p-3">
                <summary className="cursor-pointer font-semibold">Apache</summary>
                <CodeBlock
                  label="docroot file"
                  value={`# Place ${verificationFileName()} in the site document root\n# with contents:\n${expected}`}
                />
              </details>
              <details className="rounded-md border border-border bg-background p-3">
                <summary className="cursor-pointer font-semibold">Node / Express</summary>
                <CodeBlock
                  label="route"
                  value={`app.get("/${verificationFileName()}", (_req, res) => {\n  res.type("text/plain").send("${expected}\\n");\n});`}
                />
              </details>
              <details className="rounded-md border border-border bg-background p-3">
                <summary className="cursor-pointer font-semibold">Python / Flask</summary>
                <CodeBlock
                  label="route"
                  value={`@app.get("/${verificationFileName()}")\ndef defentra_proof():\n    return "${expected}\\n", 200, {"Content-Type": "text/plain"}`}
                />
              </details>
              <details className="rounded-md border border-border bg-background p-3">
                <summary className="cursor-pointer font-semibold">IIS</summary>
                <p className="mt-2 text-xs text-muted-foreground">
                  Place <span className="font-mono">{verificationFileName()}</span> in the site root and add a MIME type for <span className="font-mono">.txt</span> if needed so it serves as <span className="font-mono">text/plain</span>.
                </p>
              </details>
            </div>
          )}

          {tab === "meta" && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                If you cannot add a file, send a response header on the homepage, or a meta tag in HTML. Defentra checks the same origins listed below.
              </p>
              <CodeBlock label="HTTP header" value={`X-Defentra-Verification: ${expected}`} />
              <CodeBlock
                label="HTML head"
                value={`<meta name="defentra-verification" content="${expected}">`}
              />
            </div>
          )}

          {verifRow.last_error && (
            <p className="break-all rounded-md border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive">
              Last check: {verifRow.last_error}
            </p>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={runVerificationCheck}
              disabled={verifChecking}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md bg-primary px-3 font-mono text-xs uppercase text-primary-foreground disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${verifChecking ? "animate-spin" : ""}`} />
              {verifChecking ? "Checking…" : "Verify now"}
            </button>
            {rotateToken && (
              <button
                type="button"
                onClick={rotateToken}
                className="inline-flex min-h-11 items-center justify-center rounded-md border border-border px-3 text-xs font-semibold"
              >
                New token
              </button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Checks {checkUrls.join(", ")}
            {verifyTarget.origins.length > 1 ? " and the other listed origins." : "."}
          </p>
        </div>
      )}
    </div>
  );
}
