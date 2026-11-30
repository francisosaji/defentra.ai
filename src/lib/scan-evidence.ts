import type { ScanDepth, TargetType } from "@/lib/scan-schema";

const FETCH_MS = 8000;
const BODY_CAP = 48_000;
const MAX_REDIRECTS = 4;

export type HeaderMap = Record<string, string>;

export type HttpEvidence = {
  url: string;
  ok: boolean;
  status: number | null;
  redirected_to?: string;
  error?: string;
  headers: HeaderMap;
  cookies: string[];
  body_snippet: string;
  content_type: string | null;
};

export type TlsEvidence = {
  attempted: boolean;
  error?: string;
  protocol?: string | null;
  cipher?: string | null;
  authorized?: boolean;
  authorization_error?: string;
  subject_cn?: string;
  san?: string[];
  issuer?: string;
  valid_from?: string;
  valid_to?: string;
  days_until_expiry?: number | null;
  host_mismatch?: boolean;
};

export type DnsRecordSet = {
  A: string[];
  AAAA: string[];
  MX: string[];
  NS: string[];
  TXT: string[];
  CAA: string[];
  SOA: string[];
  CNAME: string[];
  DS: string[];
  PTR: string[];
  errors: string[];
};

export type PathProbe = {
  path: string;
  status: number | null;
  content_type: string | null;
  bytes: number | null;
  looks_sensitive: boolean;
  error?: string;
};

export type PortProbe = {
  port: number;
  open: boolean;
  error?: string;
};

export type WebEvidence = {
  collected_at: string;
  target_type: TargetType;
  target: string;
  hostname: string;
  origin: string;
  depth: ScanDepth;
  blocked?: string;
  scope_note?: string;
  resolved_ipv4: string[];
  resolved_ipv6: string[];
  dns: DnsRecordSet;
  dmarc: string[];
  dkim_selectors: Array<{ selector: string; records: string[] }>;
  www_https: HttpEvidence | null;
  ptr: string[];
  http: HttpEvidence | null;
  https: HttpEvidence | null;
  tls: TlsEvidence | null;
  cors_acao: string | null;
  cors_acac: string | null;
  path_probes: PathProbe[];
  port_probes: PortProbe[];
  script_srcs: string[];
};

function timeoutSignal(ms: number): AbortSignal {
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms);
  return ctrl.signal;
}

function lowerHeaders(h: Headers): HeaderMap {
  const out: HeaderMap = {};
  h.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

export function isDisallowedIpv4(ip: string): boolean {
  const p = ip.split(".").map((x) => Number(x));
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const n = ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3];
  const inRange = (base: [number, number, number, number], bits: number) => {
    const b = ((base[0] << 24) >>> 0) + (base[1] << 16) + (base[2] << 8) + base[3];
    const mask = bits === 0 ? 0 : (~((2 ** (32 - bits)) - 1)) >>> 0;
    return (n & mask) === (b & mask);
  };
  return (
    inRange([0, 0, 0, 0], 8) ||
    inRange([10, 0, 0, 0], 8) ||
    inRange([127, 0, 0, 0], 8) ||
    inRange([169, 254, 0, 0], 16) ||
    inRange([172, 16, 0, 0], 12) ||
    inRange([192, 168, 0, 0], 16) ||
    inRange([224, 0, 0, 0], 4) ||
    inRange([100, 64, 0, 0], 10)
  );
}

export function isDisallowedIpv6(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v === "::1" || v === "0:0:0:0:0:0:0:1") return true;
  if (v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isDisallowedIpv4(mapped[1]);
  return false;
}

function hostForUrl(hostname: string): string {
  return hostname.includes(":") ? `[${hostname}]` : hostname;
}

function hostnameFromTarget(targetType: TargetType, target: string): { hostname: string; httpsUrl: string; httpUrl: string } | null {
  try {
    if (targetType === "webapp") {
      const u = new URL(target);
      if (!/^https?:$/.test(u.protocol)) return null;
      return {
        hostname: u.hostname.toLowerCase(),
        httpsUrl: u.protocol === "https:" ? u.toString() : `https://${u.host}${u.pathname}${u.search}`,
        httpUrl: u.protocol === "http:" ? u.toString() : `http://${u.host}${u.pathname}${u.search}`,
      };
    }
    if (targetType === "ip" || targetType === "network") {
      const hostname = target.trim();
      if (!hostname) return null;
      const h = hostForUrl(hostname);
      return {
        hostname,
        httpsUrl: `https://${h}/`,
        httpUrl: `http://${h}/`,
      };
    }
    const hostname = target.trim().toLowerCase().replace(/\.$/, "");
    if (!hostname) return null;
    return {
      hostname,
      httpsUrl: `https://${hostname}/`,
      httpUrl: `http://${hostname}/`,
    };
  } catch {
    return null;
  }
}

export function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".local") || h === "metadata.google.internal") return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return isDisallowedIpv4(h);
  if (h.includes(":")) return isDisallowedIpv6(h);
  return false;
}

async function doh(name: string, type: string): Promise<string[]> {
  const qs = `name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`;
  const endpoints = [
    `https://cloudflare-dns.com/dns-query?${qs}`,
    `https://dns.google/resolve?${qs}`,
  ];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/dns-json" },
        signal: timeoutSignal(FETCH_MS),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { Answer?: Array<{ data?: string; type?: number }> };
      const answers = json.Answer ?? [];
      const values = answers
        .map((a) => (typeof a.data === "string" ? a.data.replace(/^"|"$/g, "").replace(/\\"/g, '"') : ""))
        .filter(Boolean);
      return values;
    } catch {
      /* try next resolver */
    }
  }
  return [];
}

async function collectDns(hostname: string): Promise<DnsRecordSet> {
  const errors: string[] = [];
  const grab = async (type: string) => {
    try {
      return await doh(hostname, type);
    } catch (e) {
      errors.push(`${type}: ${e instanceof Error ? e.message : "lookup failed"}`);
      return [] as string[];
    }
  };
  const [A, AAAA, MX, NS, TXT, CAA, SOA, CNAME, DS] = await Promise.all([
    grab("A"),
    grab("AAAA"),
    grab("MX"),
    grab("NS"),
    grab("TXT"),
    grab("CAA"),
    grab("SOA"),
    grab("CNAME"),
    grab("DS"),
  ]);
  return { A, AAAA, MX, NS, TXT, CAA, SOA, CNAME, DS, PTR: [], errors };
}

function emptyDns(errors: string[] = []): DnsRecordSet {
  return { A: [], AAAA: [], MX: [], NS: [], TXT: [], CAA: [], SOA: [], CNAME: [], DS: [], PTR: [], errors };
}

function ptrZone(ip: string): string | null {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) {
    return `${ip.split(".").reverse().join(".")}.in-addr.arpa`;
  }
  return null;
}

async function collectPtr(ip: string): Promise<string[]> {
  const zone = ptrZone(ip);
  if (!zone) return [];
  return doh(zone, "PTR");
}

async function readBody(res: Response): Promise<string> {
  const buf = await res.arrayBuffer();
  const slice = buf.byteLength > BODY_CAP ? buf.slice(0, BODY_CAP) : buf;
  return new TextDecoder("utf-8", { fatal: false }).decode(slice);
}

function looksSensitive(path: string, body: string, contentType: string | null): boolean {
  const p = path.toLowerCase();
  if (p.includes(".env") && /^(?:export\s+)?[A-Z0-9_]+=/m.test(body)) return true;
  if (p.includes(".git/head") && /^ref:/m.test(body)) return true;
  if (p.includes(".git/config") && /\[core\]/.test(body)) return true;
  if (p.includes("phpinfo") && /phpinfo\(\)/i.test(body)) return true;
  if (p.includes("actuator") && (body.includes("java.version") || body.includes('"beans"'))) return true;
  if ((p.includes("swagger") || p.includes("openapi")) && (body.includes('"paths"') || body.includes("openapi") || body.includes("swagger"))) {
    return true;
  }
  if (p.includes("wp-json") && p.includes("users") && (body.includes('"slug"') || body.includes('"name"'))) return true;
  if (p.includes(".svn") && /dir|svn/.test(body)) return true;
  if (p.includes("telescope") && /telescope|laravel/i.test(body)) return true;
  if (p.endsWith("config.json") && /["']?(api[_-]?key|password|secret)["']?\s*:/i.test(body)) return true;
  if (contentType?.includes("application/zip") || contentType?.includes("octet-stream")) {
    if (p.includes("backup") || p.endsWith(".zip") || p.endsWith(".sql")) return true;
  }
  return false;
}

async function fetchOnce(url: string): Promise<{ res: Response; headers: HeaderMap } | { error: string }> {
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "manual",
      signal: timeoutSignal(FETCH_MS),
      headers: {
        Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
        "User-Agent": "DefentraEvidence/1.0 (authorized asset scan)",
      },
    });
    return { res, headers: lowerHeaders(res.headers) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "request failed" };
  }
}

function locationUrl(current: string, location: string | undefined): string | null {
  if (!location) return null;
  try {
    return new URL(location, current).toString();
  } catch {
    return null;
  }
}

async function fetchNoFollow(url: string): Promise<HttpEvidence> {
  const got = await fetchOnce(url);
  if ("error" in got) {
    return { url, ok: false, status: null, error: got.error, headers: {}, cookies: [], body_snippet: "", content_type: null };
  }
  const { res, headers } = got;
  const loc = locationUrl(url, headers.location);
  return {
    url,
    ok: res.ok,
    status: res.status,
    redirected_to: loc ?? undefined,
    headers,
    cookies: [],
    body_snippet: "",
    content_type: headers["content-type"] ?? null,
  };
}

async function fetchFollow(startUrl: string): Promise<HttpEvidence> {
  let url = startUrl;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const got = await fetchOnce(url);
    if ("error" in got) {
      return { url, ok: false, status: null, error: got.error, headers: {}, cookies: [], body_snippet: "", content_type: null };
    }
    const { res, headers } = got;
    const loc = locationUrl(url, headers.location);
    if (res.status >= 300 && res.status < 400 && loc) {
      try {
        const nextHost = new URL(loc).hostname;
        if (isBlockedHostname(nextHost)) {
          return {
            url,
            ok: false,
            status: res.status,
            redirected_to: loc,
            error: "Redirect to a private, local, or reserved address was blocked.",
            headers,
            cookies: [],
            body_snippet: "",
            content_type: headers["content-type"] ?? null,
          };
        }
      } catch {
        /* ignore */
      }
      url = loc;
      continue;
    }
    let body = "";
    try {
      body = await readBody(res);
    } catch {
      body = "";
    }
    const setCookie = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : headers["set-cookie"] ? [headers["set-cookie"]] : [];
    return {
      url,
      ok: res.ok,
      status: res.status,
      redirected_to: url !== startUrl ? url : undefined,
      headers,
      cookies: setCookie.slice(0, 20),
      body_snippet: body,
      content_type: headers["content-type"] ?? null,
    };
  }
  return {
    url,
    ok: false,
    status: null,
    error: "Too many redirects",
    headers: {},
    cookies: [],
    body_snippet: "",
    content_type: null,
  };
}

async function inspectTls(hostname: string): Promise<TlsEvidence> {
  try {
    const tls = await import("node:tls");
    return await new Promise((resolve) => {
      const socket = tls.connect(
        {
          host: hostname,
          port: 443,
          servername: hostname,
          rejectUnauthorized: false,
          timeout: FETCH_MS,
        },
        () => {
          const cert = socket.getPeerCertificate();
          const protocol = socket.getProtocol();
          const cipher = socket.getCipher();
          const validTo = cert?.valid_to ? new Date(cert.valid_to) : null;
          const days =
            validTo && !Number.isNaN(validTo.getTime())
              ? Math.round((validTo.getTime() - Date.now()) / 86_400_000)
              : null;
          const cn = typeof cert?.subject?.CN === "string" ? cert.subject.CN : undefined;
          const sanRaw = typeof cert?.subjectaltname === "string" ? cert.subjectaltname : "";
          const san = sanRaw
            .split(",")
            .map((s) => s.trim().replace(/^DNS:/i, ""))
            .filter(Boolean);
          const names = [cn, ...san].filter(Boolean) as string[];
          const hostMismatch = names.length > 0 && !names.some((n) => n === hostname || (n.startsWith("*.") && hostname.endsWith(n.slice(1))));
          const result: TlsEvidence = {
            attempted: true,
            protocol,
            cipher: cipher?.name,
            authorized: socket.authorized,
            authorization_error: socket.authorizationError ? String(socket.authorizationError) : undefined,
            subject_cn: cn,
            san,
            issuer: [cert?.issuer?.O, cert?.issuer?.CN].flat().filter((x): x is string => typeof x === "string")[0],
            valid_from: cert?.valid_from,
            valid_to: cert?.valid_to,
            days_until_expiry: days,
            host_mismatch: hostMismatch,
          };
          socket.end();
          resolve(result);
        },
      );
      socket.on("error", (err) => resolve({ attempted: true, error: err.message }));
      socket.on("timeout", () => {
        socket.destroy();
        resolve({ attempted: true, error: "TLS handshake timed out" });
      });
    });
  } catch (e) {
    return {
      attempted: false,
      error: e instanceof Error ? e.message : "TLS inspection is not available in this runtime",
    };
  }
}

function portList(depth: ScanDepth, forIp: boolean): number[] {
  const quick = [80, 443];
  const standard = [22, 25, 53, 587, 993, 995, 8080, 8443];
  const deep = [21, 23, 110, 143, 389, 445, 465, 636, 3389, 3306, 5432, 5900, 6379, 8081, 9200, 11211, 27017];
  const ipExtra = forIp ? [161, 1883, 2375, 6443, 10250] : [];
  if (depth === "quick") return forIp ? [...quick, 22] : quick;
  if (depth === "standard") return [...quick, ...standard, ...(forIp ? [3389, 3306] : [])];
  return [...new Set([...quick, ...standard, ...deep, ...ipExtra])];
}

async function probeTcp(host: string, port: number): Promise<PortProbe> {
  try {
    const net = await import("node:net");
    return await new Promise((resolve) => {
      const socket = net.connect({ host, port, timeout: 2500 }, () => {
        socket.destroy();
        resolve({ port, open: true });
      });
      socket.on("timeout", () => {
        socket.destroy();
        resolve({ port, open: false, error: "timeout" });
      });
      socket.on("error", (err) => resolve({ port, open: false, error: err.message }));
    });
  } catch (e) {
    return { port, open: false, error: e instanceof Error ? e.message : "TCP probe unavailable in this runtime" };
  }
}

async function probePorts(host: string, depth: ScanDepth, forIp: boolean): Promise<PortProbe[]> {
  const ports = portList(depth, forIp);
  const out: PortProbe[] = [];
  for (const port of ports) {
    out.push(await probeTcp(host, port));
  }
  return out;
}

function pathList(depth: ScanDepth): string[] {
  const quick = ["/.well-known/security.txt", "/security.txt", "/robots.txt"];
  const standard = [
    "/.env",
    "/.git/HEAD",
    "/.git/config",
    "/server-status",
    "/swagger.json",
    "/openapi.json",
    "/api-docs",
    "/graphql",
  ];
  const deep = [
    "/actuator",
    "/actuator/health",
    "/actuator/env",
    "/phpinfo.php",
    "/wp-login.php",
    "/wp-json/wp/v2/users",
    "/server-info",
    "/.svn/entries",
    "/.DS_Store",
    "/config.json",
    "/web.config",
    "/debug/default/view",
    "/telescope",
  ];
  if (depth === "quick") return quick;
  if (depth === "standard") return [...quick, ...standard];
  return [...quick, ...standard, ...deep];
}

async function probePaths(origin: string, depth: ScanDepth): Promise<PathProbe[]> {
  const paths = pathList(depth);
  const probes = await Promise.all(
    paths.map(async (path) => {
      try {
        const res = await fetch(`${origin}${path}`, {
          method: "GET",
          redirect: "manual",
          signal: timeoutSignal(FETCH_MS),
          headers: { "User-Agent": "DefentraEvidence/1.0 (authorized asset scan)", Accept: "*/*" },
        });
        const headers = lowerHeaders(res.headers);
        const ct = headers["content-type"] ?? null;
        let body = "";
        try {
          body = await readBody(res);
        } catch {
          body = "";
        }
        const sensitive = res.status === 200 && looksSensitive(path, body, ct);
        return {
          path,
          status: res.status,
          content_type: ct,
          bytes: body.length,
          looks_sensitive: sensitive,
        } satisfies PathProbe;
      } catch (e) {
        return {
          path,
          status: null,
          content_type: null,
          bytes: null,
          looks_sensitive: false,
          error: e instanceof Error ? e.message : "probe failed",
        } satisfies PathProbe;
      }
    }),
  );
  return probes;
}

function extractScriptSrcs(html: string): string[] {
  const out: string[] = [];
  const re = /<script[^>]+src=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) && out.length < 40) {
    out.push(m[1]);
  }
  return out;
}

async function probeCors(url: string): Promise<{ acao: string | null; acac: string | null }> {
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "manual",
      signal: timeoutSignal(FETCH_MS),
      headers: {
        Origin: "https://unauthorized.invalid",
        "User-Agent": "DefentraEvidence/1.0 (authorized asset scan)",
      },
    });
    return {
      acao: res.headers.get("access-control-allow-origin"),
      acac: res.headers.get("access-control-allow-credentials"),
    };
  } catch {
    return { acao: null, acac: null };
  }
}

const DKIM_SELECTORS = ["google", "selector1", "selector2", "default", "k1", "s1", "s2", "dkim"];

export async function collectMailAuth(domain: string): Promise<{
  domain: string;
  dns: DnsRecordSet;
  dmarc: string[];
  dkim_selectors: Array<{ selector: string; records: string[] }>;
} | { blocked: string; domain: string }> {
  const hostname = domain.trim().toLowerCase().replace(/\.$/, "");
  if (!hostname || isBlockedHostname(hostname)) {
    return { blocked: "Mail-domain DNS lookup skipped for a private or reserved name.", domain: hostname };
  }
  const dns = await collectDns(hostname);
  const [dmarc, dkim_selectors] = await Promise.all([
    doh(`_dmarc.${hostname}`, "TXT"),
    Promise.all(
      DKIM_SELECTORS.map(async (selector) => ({
        selector,
        records: await doh(`${selector}._domainkey.${hostname}`, "TXT"),
      })),
    ),
  ]);
  return {
    domain: hostname,
    dns,
    dmarc,
    dkim_selectors: dkim_selectors.filter((d) => d.records.length > 0),
  };
}

export async function collectWebEvidence(
  input: {
    target_type: TargetType;
    target: string;
    depth: ScanDepth;
  },
  onProgress?: (stage: string) => void | Promise<void>,
): Promise<WebEvidence> {
  const parsed = hostnameFromTarget(input.target_type, input.target);
  const collected_at = new Date().toISOString();
  if (!parsed) {
    return {
      collected_at,
      target_type: input.target_type,
      target: input.target,
      hostname: "",
      origin: "",
      depth: input.depth,
      blocked: "Could not parse hostname from target.",
      resolved_ipv4: [],
      resolved_ipv6: [],
      dns: emptyDns(),
      dmarc: [],
      dkim_selectors: [],
      www_https: null,
      ptr: [],
      http: null,
      https: null,
      tls: null,
      cors_acao: null,
      cors_acac: null,
      path_probes: [],
      port_probes: [],
      script_srcs: [],
    };
  }

  const { hostname, httpsUrl, httpUrl } = parsed;
  await onProgress?.("Checking whether this host can be scanned…");
  if (isBlockedHostname(hostname)) {
    return emptyBlocked(input, hostname, collected_at, "Private, local, or reserved addresses are not scanned from Defentra cloud.");
  }

  const isIpTarget = input.target_type === "ip" || input.target_type === "network" || /^\d+\.\d+\.\d+\.\d+$/.test(hostname) || hostname.includes(":");

  let dns: DnsRecordSet = emptyDns();
  let resolved_ipv4: string[] = [];
  let resolved_ipv6: string[] = [];
  let ptr: string[] = [];

  await onProgress?.(isIpTarget ? "Looking up reverse DNS…" : "Looking up DNS records…");
  if (isIpTarget) {
    if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) resolved_ipv4 = [hostname];
    else resolved_ipv6 = [hostname];
    ptr = resolved_ipv4[0] ? await collectPtr(resolved_ipv4[0]) : [];
    dns = { ...emptyDns(), PTR: ptr };
  } else {
    dns = await collectDns(hostname);
    resolved_ipv4 = dns.A.filter((ip) => /^\d+\.\d+\.\d+\.\d+$/.test(ip));
    resolved_ipv6 = dns.AAAA;
    if (resolved_ipv4.some(isDisallowedIpv4) || resolved_ipv6.some(isDisallowedIpv6)) {
      return emptyBlocked(input, hostname, collected_at, "Target resolves to a private or reserved address. Scan blocked.");
    }
    if (resolved_ipv4[0]) {
      ptr = await collectPtr(resolved_ipv4[0]);
      dns = { ...dns, PTR: ptr };
    }
  }

  await onProgress?.("Checking TLS, HTTP, and open ports…");
  const origin = `https://${hostForUrl(hostname)}`;
  const tlsHost = hostname;
  const wwwUrl = !isIpTarget && !hostname.startsWith("www.") ? `https://www.${hostname}/` : null;
  const [dmarc, dkim_selectors, https, http, tls, port_probes, www_https] = await Promise.all([
    isIpTarget ? Promise.resolve([] as string[]) : doh(`_dmarc.${hostname}`, "TXT"),
    isIpTarget
      ? Promise.resolve([] as Array<{ selector: string; records: string[] }>)
      : Promise.all(
          DKIM_SELECTORS.map(async (selector) => ({
            selector,
            records: await doh(`${selector}._domainkey.${hostname}`, "TXT"),
          })),
        ),
    fetchFollow(httpsUrl),
    fetchNoFollow(httpUrl),
    inspectTls(tlsHost),
    probePorts(hostname, input.depth, isIpTarget),
    wwwUrl && input.depth !== "quick" ? fetchFollow(wwwUrl) : Promise.resolve(null),
  ]);

  const page = https.ok || https.status ? https : http;
  const corsUrl = page?.url ?? httpsUrl;
  await onProgress?.(input.depth === "quick" ? "Checking well-known paths…" : "Checking headers, CORS, and well-known paths…");
  const cors = input.depth === "quick" ? { acao: null, acac: null } : await probeCors(corsUrl);
  const path_probes = await probePaths(origin, input.depth);
  const script_srcs = page?.body_snippet ? extractScriptSrcs(page.body_snippet) : [];

  return {
    collected_at,
    target_type: input.target_type,
    target: input.target,
    hostname,
    origin,
    depth: input.depth,
    resolved_ipv4,
    resolved_ipv6,
    dns,
    dmarc,
    dkim_selectors: dkim_selectors.filter((d) => d.records.length > 0),
    www_https,
    ptr,
    http,
    https,
    tls,
    cors_acao: cors.acao,
    cors_acac: cors.acac,
    path_probes,
    port_probes,
    script_srcs,
  };
}

/** Network scans check only the verified base IP, not every host in the CIDR. */
export async function collectScanEvidence(
  input: {
    target_type: TargetType;
    target: string;
    depth: ScanDepth;
  },
  onProgress?: (stage: string) => void | Promise<void>,
): Promise<WebEvidence> {
  if (input.target_type !== "network") {
    return collectWebEvidence(input, onProgress);
  }
  const base = input.target.split("/")[0].split("-")[0].trim();
  const ev = await collectWebEvidence(
    {
      target_type: "ip",
      target: base,
      depth: input.depth,
    },
    onProgress,
  );
  return {
    ...ev,
    target_type: "network",
    target: input.target,
    scope_note: `Only the verified base host ${base} was checked. Defentra cloud does not enumerate every address in ${input.target}.`,
  };
}

function emptyBlocked(
  input: { target_type: TargetType; target: string; depth: ScanDepth },
  hostname: string,
  collected_at: string,
  blocked: string,
): WebEvidence {
  return {
    collected_at,
    target_type: input.target_type,
    target: input.target,
    hostname,
    origin: hostname ? `https://${hostForUrl(hostname)}` : "",
    depth: input.depth,
    blocked,
    resolved_ipv4: [],
    resolved_ipv6: [],
    dns: emptyDns(),
    dmarc: [],
    dkim_selectors: [],
    www_https: null,
    ptr: [],
    http: null,
    https: null,
    tls: null,
    cors_acao: null,
    cors_acac: null,
    path_probes: [],
    port_probes: [],
    script_srcs: [],
  };
}

/** Compact JSON for AI triage — no full HTML bodies. */
export function evidenceDigest(ev: WebEvidence): Record<string, unknown> {
  const shrinkHttp = (h: HttpEvidence | null) =>
    h
      ? {
          url: h.url,
          ok: h.ok,
          status: h.status,
          redirected_to: h.redirected_to,
          error: h.error,
          headers: h.headers,
          cookies: h.cookies.map((c) => c.split(";")[0] + (c.toLowerCase().includes("httponly") ? "; HttpOnly" : "") + (c.toLowerCase().includes("secure") ? "; Secure" : "") + (/samesite/i.test(c) ? "; SameSite" : "")),
          content_type: h.content_type,
          body_bytes: h.body_snippet.length,
        }
      : null;
  return {
    collected_at: ev.collected_at,
    hostname: ev.hostname,
    depth: ev.depth,
    blocked: ev.blocked,
    scope_note: ev.scope_note,
    resolved_ipv4: ev.resolved_ipv4,
    resolved_ipv6: ev.resolved_ipv6,
    dns: {
      A: ev.dns.A,
      AAAA: ev.dns.AAAA,
      MX: ev.dns.MX,
      NS: ev.dns.NS,
      TXT: ev.dns.TXT,
      CAA: ev.dns.CAA,
      SOA: ev.dns.SOA,
      CNAME: ev.dns.CNAME,
      DS: ev.dns.DS,
      PTR: ev.dns.PTR,
      spf: ev.dns.TXT.filter((t) => /v=spf1/i.test(t)),
    },
    dmarc: ev.dmarc,
    dkim_selectors: ev.dkim_selectors,
    www_https: ev.www_https
      ? { url: ev.www_https.url, ok: ev.www_https.ok, status: ev.www_https.status, error: ev.www_https.error }
      : null,
    ptr: ev.ptr,
    http: shrinkHttp(ev.http),
    https: shrinkHttp(ev.https),
    tls: ev.tls,
    cors_acao: ev.cors_acao,
    cors_acac: ev.cors_acac,
    path_probes: ev.path_probes,
    port_probes: ev.port_probes,
    script_srcs: ev.script_srcs,
  };
}
