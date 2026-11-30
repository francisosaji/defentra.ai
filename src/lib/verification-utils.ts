import type { TargetType } from "@/lib/scan-schema";

export type VerifiableType = "domain" | "ip";

export type VerificationTarget = {
  type: VerifiableType;
  value: string;
  /** HTTP(S) origins Defentra will fetch when checking the token. */
  origins: string[];
};

const ipv4 = /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d?\d)$/;

function looksLikeIp(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, "");
  return ipv4.test(h) || h.includes(":");
}

function parseMaybeUrl(raw: string): URL | null {
  const t = raw.trim();
  if (!t) return null;
  const candidates = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(t) ? [t] : [`http://${t}`];
  for (const c of candidates) {
    try {
      const u = new URL(c);
      if (u.hostname) return u;
    } catch {
      /* try next */
    }
  }
  return null;
}

function uniq(list: string[]): string[] {
  return list.filter((o, i, a) => a.indexOf(o) === i);
}

function originFromUrl(u: URL): string {
  return u.origin;
}

function extraOriginsForHost(host: string, preferHttps: boolean): string[] {
  const h = host.includes(":") && !host.startsWith("[") ? `[${host}]` : host;
  const pair = [`http://${h}`, `https://${h}`];
  return preferHttps ? pair.reverse() : pair;
}

function ipTarget(host: string, origins: string[]): VerificationTarget {
  return { type: "ip", value: host.replace(/^\[|\]$/g, ""), origins: uniq(origins) };
}

/**
 * Map a scan target to the verification record that authorises it.
 * - domain → the domain itself
 * - webapp → hostname; if the host is an IP, verify as IP (including the URL port)
 * - ip → the IP itself
 * - network → the first IP of the CIDR / range
 * - email → null (breach data is public)
 */
export function resolveVerificationTarget(
  targetType: TargetType,
  target: string,
): VerificationTarget | null {
  const t = target.trim();
  if (targetType === "email" || targetType === "sast" || !t) return null;

  if (targetType === "domain") {
    const u = parseMaybeUrl(t);
    const host = (u?.hostname ?? t).replace(/^\[|\]$/g, "").toLowerCase().replace(/\.$/, "");
    if (looksLikeIp(host)) {
      return ipTarget(host, u ? [originFromUrl(u), ...extraOriginsForHost(host, u.protocol === "https:")] : extraOriginsForHost(host, false));
    }
    return {
      type: "domain",
      value: host,
      origins: uniq([...extraOriginsForHost(host, true), ...(u ? [originFromUrl(u)] : [])]),
    };
  }

  if (targetType === "webapp" || targetType === "dast") {
    const u = parseMaybeUrl(t);
    if (!u) return null;
    const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (looksLikeIp(host)) {
      return ipTarget(host, [originFromUrl(u), ...extraOriginsForHost(host, u.protocol === "https:")]);
    }
    return {
      type: "domain",
      value: host,
      origins: uniq([originFromUrl(u), ...extraOriginsForHost(host, true)]),
    };
  }

  if (targetType === "ip") {
    const u = parseMaybeUrl(t);
    if (u && looksLikeIp(u.hostname)) {
      return ipTarget(u.hostname, [originFromUrl(u), ...extraOriginsForHost(u.hostname, u.protocol === "https:")]);
    }
    const value = t.replace(/^\[|\]$/g, "");
    return ipTarget(value, extraOriginsForHost(value, false));
  }

  if (targetType === "network") {
    const cidrOrRange = t.split("/")[0].split("-")[0].trim();
    const u = parseMaybeUrl(cidrOrRange);
    const base = (u?.hostname ?? cidrOrRange).replace(/^\[|\]$/g, "");
    return ipTarget(base, extraOriginsForHost(base, false));
  }

  return null;
}

export function verificationFileName() {
  return "defentra-verification.txt";
}

export function verificationWellKnownPath() {
  return "/.well-known/defentra-verification.txt";
}

export function dnsRecordHost(domain: string) {
  return `_defentra-verification.${domain}`;
}

export function expectedTokenLine(token: string) {
  return `defentra-verification=${token}`;
}

export function proofFileUrls(origins: string[]): string[] {
  const paths = [`/${verificationFileName()}`, verificationWellKnownPath()];
  const urls: string[] = [];
  for (const origin of origins) {
    for (const path of paths) urls.push(`${origin.replace(/\/$/, "")}${path}`);
  }
  return urls;
}

export function tokenMatches(haystack: string, token: string): boolean {
  const expected = expectedTokenLine(token);
  const t = haystack.trim();
  return t === expected || t === token || t.includes(expected) || t.includes(token);
}
