import type { Severity } from "@/lib/types";
import type { WebEvidence } from "@/lib/scan-evidence";

export type DerivedFinding = {
  title: string;
  severity: Severity;
  category: string;
  description: string;
  affected_component: string;
  mitigation_steps: string[];
  recommended_tools: string[];
  references: string[];
};

const SEV_SCORE: Record<Severity, number> = {
  critical: 28,
  high: 16,
  medium: 8,
  low: 3,
  info: 0,
};

export function riskFromFindings(findings: DerivedFinding[]): number {
  const raw = findings.reduce((sum, f) => sum + SEV_SCORE[f.severity], 0);
  return Math.max(0, Math.min(100, raw));
}

function header(ev: WebEvidence, name: string): string | undefined {
  const page = ev.https?.headers ?? ev.http?.headers ?? {};
  return page[name.toLowerCase()];
}

function spfRecords(ev: WebEvidence): string[] {
  return ev.dns.TXT.filter((t) => /v=spf1/i.test(t));
}

export function findingsFromWebEvidence(ev: WebEvidence): DerivedFinding[] {
  if (ev.blocked) {
    return [
      {
        title: "Scan blocked before evidence collection",
        severity: "info",
        category: "Safety",
        description: ev.blocked,
        affected_component: ev.hostname || ev.target,
        mitigation_steps: ["Confirm the target is a public asset you own, then retry."],
        recommended_tools: [],
        references: [],
      },
    ];
  }

  const findings: DerivedFinding[] = [];
  const https = ev.https;
  const http = ev.http;
  const tls = ev.tls;
  const isIpLike =
    ev.target_type === "ip" ||
    ev.target_type === "network" ||
    /^\d+\.\d+\.\d+\.\d+$/.test(ev.hostname) ||
    ev.hostname.includes(":");

  if (ev.scope_note) {
    findings.push({
      title: "Network scope limited to verified host",
      severity: "info",
      category: "Evidence",
      description: ev.scope_note,
      affected_component: ev.target,
      mitigation_steps: [
        "Verify and scan additional public hosts individually if you need coverage beyond the base address.",
      ],
      recommended_tools: [],
      references: [],
    });
  }

  if (!https?.ok && https?.error && !http?.ok) {
    findings.push({
      title: "Host did not respond over HTTP or HTTPS",
      severity: "medium",
      category: "Availability",
      description: `Live fetches failed. HTTPS: ${https?.error ?? "n/a"}. HTTP: ${http?.error ?? "n/a"}. DNS A records: ${ev.resolved_ipv4.join(", ") || "none"}.`,
      affected_component: ev.hostname,
      mitigation_steps: [
        "Confirm the hostname points at a live origin.",
        "Allow HTTPS from Defentra’s scanner IP if a firewall is in front of the site.",
      ],
      recommended_tools: ["curl"],
      references: [],
    });
  }

  if (http?.ok && https?.error && https.status == null) {
    findings.push({
      title: "Site is reachable over HTTP but not HTTPS",
      severity: "high",
      category: "Cryptographic Failures",
      description: `HTTP responded (${http.status}) while HTTPS failed (${https?.error ?? https?.status ?? "no response"}). Traffic to this host can be intercepted.`,
      affected_component: ev.hostname,
      mitigation_steps: [
        "Terminate TLS on the origin or load balancer and redirect HTTP to HTTPS.",
        "Install a valid public certificate for this hostname.",
      ],
      recommended_tools: ["curl", "SSL Labs"],
      references: ["OWASP A02:2021 – Cryptographic Failures"],
    });
  }

  const redirectedToHttps = !!http?.redirected_to?.startsWith("https:");
  const httpAlive = http?.status != null && http.status > 0 && http.status < 400;
  if (httpAlive && !redirectedToHttps && https?.ok) {
    findings.push({
      title: "HTTP origin does not redirect to HTTPS",
      severity: "high",
      category: "Cryptographic Failures",
      description: `http://${ev.hostname} responded with status ${http.status} and did not redirect to HTTPS. Users who type the non-TLS URL stay on plaintext.`,
      affected_component: http.url,
      mitigation_steps: [
        "Redirect all HTTP requests to HTTPS with 301/308.",
        "Enable HSTS after the redirect is in place.",
      ],
      recommended_tools: ["curl", "Mozilla Observatory"],
      references: ["OWASP A02:2021 – Cryptographic Failures", "https://owasp.org/Top10/A02_2021-Cryptographic_Failures/"],
    });
  }

  if (tls?.attempted && !tls.error) {
    const proto = (tls.protocol ?? "").toLowerCase();
    if (proto.includes("tlsv1") && !proto.includes("tlsv1.2") && !proto.includes("tlsv1.3")) {
      findings.push({
        title: "Deprecated TLS protocol negotiated",
        severity: "high",
        category: "Cryptographic Failures",
        description: `The TLS handshake negotiated ${tls.protocol}. TLS 1.0/1.1 are deprecated and should be disabled.`,
        affected_component: `${ev.hostname}:443`,
        mitigation_steps: [
          "Disable TLS 1.0 and 1.1 on the load balancer or web server.",
          "Prefer TLS 1.3 and a modern cipher suite.",
        ],
        recommended_tools: ["testssl.sh", "SSL Labs"],
        references: ["OWASP A02:2021 – Cryptographic Failures"],
      });
    }
    if (tls.days_until_expiry != null && tls.days_until_expiry < 0) {
      findings.push({
        title: "TLS certificate is expired",
        severity: "critical",
        category: "Cryptographic Failures",
        description: `Certificate valid_to is ${tls.valid_to}. Browsers will block or warn on this host.`,
        affected_component: ev.hostname,
        mitigation_steps: ["Replace the certificate immediately and automate renewal (e.g. ACME)."],
        recommended_tools: ["certbot", "SSL Labs"],
        references: ["OWASP A02:2021 – Cryptographic Failures"],
      });
    } else if (tls.days_until_expiry != null && tls.days_until_expiry <= 14) {
      findings.push({
        title: "TLS certificate expires within 14 days",
        severity: "high",
        category: "Cryptographic Failures",
        description: `Certificate expires ${tls.valid_to} (${tls.days_until_expiry} days).`,
        affected_component: ev.hostname,
        mitigation_steps: ["Renew the certificate and confirm auto-renewal is working."],
        recommended_tools: ["certbot"],
        references: ["OWASP A02:2021 – Cryptographic Failures"],
      });
    }
    if (tls.authorized === false) {
      findings.push({
        title: "TLS certificate is not trusted",
        severity: "high",
        category: "Cryptographic Failures",
        description: `Handshake completed but the certificate chain was not trusted (${tls.authorization_error ?? "unspecified"}). Issuer: ${tls.issuer ?? "unknown"}.`,
        affected_component: ev.hostname,
        mitigation_steps: ["Install a certificate from a public CA with the full chain."],
        recommended_tools: ["openssl", "SSL Labs"],
        references: ["OWASP A02:2021 – Cryptographic Failures"],
      });
    }
    if (tls.host_mismatch) {
      findings.push({
        title: "TLS certificate name does not match host",
        severity: "high",
        category: "Cryptographic Failures",
        description: `Certificate CN/SAN (${[tls.subject_cn, ...(tls.san ?? [])].filter(Boolean).join(", ") || "none"}) does not include ${ev.hostname}.`,
        affected_component: ev.hostname,
        mitigation_steps: ["Reissue the certificate with the correct hostname and any required SANs."],
        recommended_tools: ["SSL Labs"],
        references: ["OWASP A02:2021 – Cryptographic Failures"],
      });
    }
  }

  const hsts = header(ev, "strict-transport-security");
  if (https?.ok && !hsts) {
    findings.push({
      title: "Missing Strict-Transport-Security header",
      severity: "medium",
      category: "Security Misconfiguration",
      description: "HTTPS responses did not include HSTS, so browsers will not force future visits over TLS.",
      affected_component: https.url,
      mitigation_steps: ["Send Strict-Transport-Security: max-age=15552000; includeSubDomains", "Add preload only after all subdomains speak HTTPS."],
      recommended_tools: ["Mozilla Observatory", "securityheaders.com"],
      references: ["OWASP A05:2021 – Security Misconfiguration", "https://owasp.org/Top10/A05_2021-Security_Misconfiguration/"],
    });
  } else if (hsts) {
    const age = Number(/max-age=(\d+)/i.exec(hsts)?.[1] ?? 0);
    if (age > 0 && age < 15_552_000) {
      findings.push({
        title: "HSTS max-age is shorter than 180 days",
        severity: "low",
        category: "Security Misconfiguration",
        description: `Observed HSTS header: ${hsts}`,
        affected_component: ev.https?.url ?? ev.hostname,
        mitigation_steps: ["Raise max-age to at least 15552000 (180 days)."],
        recommended_tools: ["Mozilla Observatory"],
        references: ["OWASP A05:2021 – Security Misconfiguration"],
      });
    }
  }

  const csp = header(ev, "content-security-policy");
  if (https?.ok && !csp) {
    findings.push({
      title: "Missing Content-Security-Policy header",
      severity: "medium",
      category: "Security Misconfiguration",
      description: "No CSP was observed. CSP reduces impact of XSS by restricting script and object sources.",
      affected_component: https.url,
      mitigation_steps: [
        "Add a Content-Security-Policy starting with default-src 'self'.",
        "Avoid unsafe-inline and unsafe-eval; use nonces or hashes for required inline scripts.",
      ],
      recommended_tools: ["Google CSP Evaluator"],
      references: ["OWASP A05:2021 – Security Misconfiguration", "OWASP A03:2021 – Injection"],
    });
  } else if (csp && /unsafe-inline|unsafe-eval/i.test(csp) && !/nonce-|sha(256|384|512)-/.test(csp)) {
    findings.push({
      title: "Content-Security-Policy allows unsafe-inline or unsafe-eval",
      severity: "low",
      category: "Security Misconfiguration",
      description: `Observed CSP: ${csp.slice(0, 500)}`,
      affected_component: ev.https?.url ?? ev.hostname,
      mitigation_steps: ["Replace unsafe-inline/unsafe-eval with nonces or hashes."],
      recommended_tools: ["Google CSP Evaluator"],
      references: ["OWASP A05:2021 – Security Misconfiguration"],
    });
  }

  const xfo = header(ev, "x-frame-options");
  const frameAncestors = csp && /frame-ancestors/i.test(csp);
  if (https?.ok && !xfo && !frameAncestors) {
    findings.push({
      title: "Clickjacking protection not observed",
      severity: "medium",
      category: "Security Misconfiguration",
      description: "No X-Frame-Options header and no CSP frame-ancestors directive were present.",
      affected_component: https.url,
      mitigation_steps: ["Set Content-Security-Policy: frame-ancestors 'self' (preferred) or X-Frame-Options: DENY."],
      recommended_tools: ["Mozilla Observatory"],
      references: ["OWASP A05:2021 – Security Misconfiguration"],
    });
  }

  if (https?.ok && (header(ev, "x-content-type-options") ?? "").toLowerCase() !== "nosniff") {
    findings.push({
      title: "Missing X-Content-Type-Options: nosniff",
      severity: "low",
      category: "Security Misconfiguration",
      description: "Without nosniff, browsers may MIME-sniff responses and treat non-script resources as script.",
      affected_component: https.url,
      mitigation_steps: ["Add X-Content-Type-Options: nosniff on all responses."],
      recommended_tools: ["Mozilla Observatory"],
      references: ["OWASP A05:2021 – Security Misconfiguration"],
    });
  }

  if (https?.ok && !header(ev, "referrer-policy")) {
    findings.push({
      title: "Missing Referrer-Policy header",
      severity: "low",
      category: "Security Misconfiguration",
      description: "No Referrer-Policy was sent, so the full URL may leak in the Referer header on outbound links.",
      affected_component: https.url,
      mitigation_steps: ["Send Referrer-Policy: strict-origin-when-cross-origin or stricter."],
      recommended_tools: ["Mozilla Observatory"],
      references: ["OWASP A05:2021 – Security Misconfiguration"],
    });
  }

  if (https?.ok && !header(ev, "permissions-policy")) {
    findings.push({
      title: "Missing Permissions-Policy header",
      severity: "info",
      category: "Security Misconfiguration",
      description: "Permissions-Policy was not observed. This header limits powerful browser features (camera, geolocation, payment).",
      affected_component: https.url,
      mitigation_steps: ["Add a Permissions-Policy that disables unused powerful features."],
      recommended_tools: ["Mozilla Observatory"],
      references: ["OWASP A05:2021 – Security Misconfiguration"],
    });
  }

  const server = header(ev, "server");
  if (server && /\/\d|\d+\.\d+/.test(server)) {
    findings.push({
      title: "Server header discloses software version",
      severity: "low",
      category: "Security Misconfiguration",
      description: `Observed Server header: ${server}`,
      affected_component: ev.https?.url ?? ev.hostname,
      mitigation_steps: ["Remove version tokens from Server and X-Powered-By headers."],
      recommended_tools: ["curl"],
      references: ["OWASP A05:2021 – Security Misconfiguration"],
    });
  }

  const cookies = ev.https?.cookies?.length ? ev.https.cookies : ev.http?.cookies ?? [];
  for (const raw of cookies.slice(0, 8)) {
    const name = raw.split("=")[0] ?? "cookie";
    const lower = raw.toLowerCase();
    const missing: string[] = [];
    if (!lower.includes("secure")) missing.push("Secure");
    if (!lower.includes("httponly")) missing.push("HttpOnly");
    if (!/samesite/i.test(raw)) missing.push("SameSite");
    if (missing.length) {
      findings.push({
        title: `Cookie "${name}" missing ${missing.join(", ")}`,
        severity: missing.includes("Secure") ? "medium" : "low",
        category: "Identification and Authentication Failures",
        description: `A Set-Cookie header was observed without ${missing.join(", ")}. Flags were checked on the live response; the cookie value is not stored in this report.`,
        affected_component: name,
        mitigation_steps: [
          "Set Secure on every cookie used over HTTPS.",
          "Set HttpOnly on session cookies so JavaScript cannot read them.",
          "Set SameSite=Lax or Strict unless a documented cross-site flow needs None (which also requires Secure).",
        ],
        recommended_tools: ["browser DevTools"],
        references: ["OWASP A07:2021 – Identification and Authentication Failures"],
      });
    }
  }

  if (ev.cors_acao === "*" && (ev.cors_acac ?? "").toLowerCase() === "true") {
    findings.push({
      title: "CORS allows any origin with credentials",
      severity: "high",
      category: "API Security",
      description: "Access-Control-Allow-Origin: * was returned together with Access-Control-Allow-Credentials: true on a request that sent a foreign Origin.",
      affected_component: ev.https?.url ?? ev.origin,
      mitigation_steps: [
        "Never combine wildcard ACAO with credentials.",
        "Reflect only an explicit allow-list of origins.",
      ],
      recommended_tools: ["curl"],
      references: ["OWASP API8:2023 – Security Misconfiguration", "OWASP A05:2021 – Security Misconfiguration"],
    });
  } else if (ev.cors_acao === "*") {
    findings.push({
      title: "CORS Access-Control-Allow-Origin is wildcard",
      severity: "low",
      category: "API Security",
      description: "The origin https://unauthorized.invalid received Access-Control-Allow-Origin: *. This is acceptable only for truly public, non-credentialed resources.",
      affected_component: ev.https?.url ?? ev.origin,
      mitigation_steps: ["If the API is authenticated or tenant-scoped, replace * with an explicit origin allow-list."],
      recommended_tools: ["curl"],
      references: ["OWASP API8:2023 – Security Misconfiguration"],
    });
  } else if (ev.cors_acao === "https://unauthorized.invalid") {
    findings.push({
      title: "CORS reflects an untrusted Origin",
      severity: "high",
      category: "API Security",
      description: "The server reflected Origin https://unauthorized.invalid in Access-Control-Allow-Origin. Any website may be able to read responses in the browser.",
      affected_component: ev.https?.url ?? ev.origin,
      mitigation_steps: ["Allow-list trusted origins instead of echoing the request Origin."],
      recommended_tools: ["curl"],
      references: ["OWASP API8:2023 – Security Misconfiguration", "OWASP API1:2023 – Broken Object Level Authorization"],
    });
  }

  const RISKY_PORTS: Record<number, { title: string; severity: Severity; why: string }> = {
    21: { title: "FTP (TCP/21) accepted a connection", severity: "high", why: "FTP is unencrypted and often exposes credentials." },
    23: { title: "Telnet (TCP/23) accepted a connection", severity: "high", why: "Telnet sends credentials in plaintext." },
    3389: { title: "RDP (TCP/3389) is reachable on the public internet", severity: "high", why: "Exposed RDP is a common brute-force and ransomware entry point." },
    3306: { title: "MySQL (TCP/3306) accepted a connection", severity: "high", why: "Database ports should not be reachable from the public internet." },
    5432: { title: "PostgreSQL (TCP/5432) accepted a connection", severity: "high", why: "Database ports should not be reachable from the public internet." },
    6379: { title: "Redis (TCP/6379) accepted a connection", severity: "high", why: "Redis without a private network boundary is frequently abused." },
    9200: { title: "Elasticsearch-style port (TCP/9200) accepted a connection", severity: "high", why: "Search/cluster ports should stay on a private network." },
    27017: { title: "MongoDB (TCP/27017) accepted a connection", severity: "high", why: "Database ports should not be reachable from the public internet." },
    22: { title: "SSH (TCP/22) is reachable on the public internet", severity: "low", why: "SSH on the internet is common but should be limited by firewall, keys, and rate limits." },
    445: { title: "SMB (TCP/445) is reachable on the public internet", severity: "high", why: "Public SMB is a frequent ransomware and worm path." },
    389: { title: "LDAP (TCP/389) accepted a connection", severity: "medium", why: "Directory services should not be reachable from the public internet without a VPN." },
    636: { title: "LDAPS (TCP/636) accepted a connection", severity: "medium", why: "Directory services should stay on a private network." },
    5900: { title: "VNC-style port (TCP/5900) accepted a connection", severity: "high", why: "Remote desktop services on the public internet are routinely brute-forced." },
    11211: { title: "Memcached (TCP/11211) accepted a connection", severity: "high", why: "Memcached on the internet is often abused for amplification and data exposure." },
    2375: { title: "Docker API-style port (TCP/2375) accepted a connection", severity: "critical", why: "An unauthenticated Docker API on the public internet can lead to full host takeover." },
    6443: { title: "Kubernetes API-style port (TCP/6443) accepted a connection", severity: "medium", why: "Cluster APIs should not be open to the whole internet." },
    10250: { title: "Kubelet-style port (TCP/10250) accepted a connection", severity: "high", why: "Kubelet ports belong on a private node network." },
  };

  for (const p of ev.port_probes ?? []) {
    if (!p.open) continue;
    const meta = RISKY_PORTS[p.port];
    if (!meta) continue;
    findings.push({
      title: meta.title,
      severity: meta.severity,
      category: "Network",
      description: `${meta.why} A TCP connect to ${ev.hostname}:${p.port} completed. No banner was grabbed and no credentials were sent.`,
      affected_component: `${ev.hostname}:${p.port}`,
      mitigation_steps: [
        "Restrict this port to trusted networks or a VPN with a host firewall or security group.",
        "Disable the service if it is not required on this host.",
      ],
      recommended_tools: ["host firewall", "cloud security groups"],
      references: ["OWASP A05:2021 – Security Misconfiguration"],
    });
  }

  const spf = spfRecords(ev);
  if (!isIpLike && spf.length === 0) {
    findings.push({
      title: "No SPF record found",
      severity: "medium",
      category: "DNS & Email Auth",
      description: `No TXT record starting with v=spf1 was found on ${ev.hostname}. Receivers cannot tell which hosts may send mail for this domain.`,
      affected_component: ev.hostname,
      mitigation_steps: ["Publish a TXT SPF record (for example v=spf1 include:_spf.google.com ~all) that lists your mail senders."],
      recommended_tools: ["dig", "MXToolbox"],
      references: ["https://datatracker.ietf.org/doc/html/rfc7208"],
    });
  } else if (spf.some((r) => /\+all\b/i.test(r))) {
    findings.push({
      title: "SPF record ends with +all",
      severity: "high",
      category: "DNS & Email Auth",
      description: `Observed SPF: ${spf.join(" | ")}. +all authorises every host to send mail as this domain.`,
      affected_component: ev.hostname,
      mitigation_steps: ["Change +all to ~all (soft fail) or -all (fail) after listing legitimate senders."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc7208"],
    });
  }

  if (!isIpLike && ev.dmarc.length === 0) {
    findings.push({
      title: "No DMARC record found",
      severity: "medium",
      category: "DNS & Email Auth",
      description: `No TXT record on _dmarc.${ev.hostname}. Spoofed mail is harder for receivers to reject or quarantine.`,
      affected_component: `_dmarc.${ev.hostname}`,
      mitigation_steps: [
        "Publish v=DMARC1; p=none; rua=mailto:dmarc@your-domain and review reports.",
        "Move p=none to quarantine or reject once SPF/DKIM are aligned.",
      ],
      recommended_tools: ["dig", "dmarcian"],
      references: ["https://datatracker.ietf.org/doc/html/rfc7489"],
    });
  } else if (ev.dmarc.some((r) => /p\s*=\s*none/i.test(r))) {
    findings.push({
      title: "DMARC policy is p=none",
      severity: "low",
      category: "DNS & Email Auth",
      description: `Observed DMARC: ${ev.dmarc.join(" | ")}. p=none monitors only; receivers will not quarantine or reject failures.`,
      affected_component: `_dmarc.${ev.hostname}`,
      mitigation_steps: ["After reviewing aggregate reports, raise the policy to quarantine then reject."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc7489"],
    });
  }

  if (!isIpLike && ev.dkim_selectors.length === 0) {
    findings.push({
      title: "No common DKIM selector found",
      severity: "info",
      category: "DNS & Email Auth",
      description: "Checked google, selector1, selector2, default, k1, s1, s2, and dkim under _domainkey. None returned TXT records. Your provider may use a custom selector.",
      affected_component: `_domainkey.${ev.hostname}`,
      mitigation_steps: ["Confirm DKIM in your mail provider and publish the selector they specify."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc6376"],
    });
  }

  if (!isIpLike && ev.dns.NS.length === 0) {
    findings.push({
      title: "No NS records found",
      severity: "medium",
      category: "DNS & Email Auth",
      description: `Public resolvers returned no NS records for ${ev.hostname}. The zone may be misdelegated or the name may not be a registered zone apex.`,
      affected_component: ev.hostname,
      mitigation_steps: ["Confirm the domain is delegated at the registrar with at least two nameservers."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc1035"],
    });
  }

  if (!isIpLike && ev.dns.MX.length === 0 && ev.target_type === "domain") {
    findings.push({
      title: "No MX records found",
      severity: "info",
      category: "DNS & Email Auth",
      description: `${ev.hostname} has no MX records. Mail to this domain may bounce or fall back to the A/AAAA record.`,
      affected_component: ev.hostname,
      mitigation_steps: ["If you send or receive mail on this domain, publish MX records for your provider."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc5321"],
    });
  }

  if (!isIpLike && ev.dns.DS.length === 0) {
    findings.push({
      title: "No DNSSEC DS record found",
      severity: "info",
      category: "DNS & Email Auth",
      description: `Resolvers did not return a DS record for ${ev.hostname}. DNSSEC is optional but it stops cache-poisoning of this zone at validating resolvers.`,
      affected_component: ev.hostname,
      mitigation_steps: ["Enable DNSSEC at the registrar if your DNS host supports it, then publish DS records."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc4034"],
    });
  }

  if (isIpLike && ev.ptr.length === 0 && ev.resolved_ipv4.length > 0) {
    findings.push({
      title: "No reverse DNS (PTR) record",
      severity: "info",
      category: "Network",
      description: `${ev.hostname} has no PTR record. Mail and some partner systems treat missing reverse DNS as a hygiene issue.`,
      affected_component: ev.hostname,
      mitigation_steps: ["Ask the IP provider to publish a PTR that matches the hostname you use on this address."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc1912"],
    });
  } else if (isIpLike && ev.ptr.length > 0) {
    findings.push({
      title: "Reverse DNS observed",
      severity: "info",
      category: "Evidence",
      description: `PTR for ${ev.hostname}: ${ev.ptr.join(", ")}.`,
      affected_component: ev.hostname,
      mitigation_steps: ["Keep PTR aligned with the A/AAAA name used in TLS and mail."],
      recommended_tools: [],
      references: [],
    });
  }

  if (ev.www_https && ev.https?.ok && ev.www_https.status == null && ev.www_https.error) {
    findings.push({
      title: "www hostname did not respond over HTTPS",
      severity: "low",
      category: "Availability",
      description: `Apex ${ev.hostname} answered HTTPS, but www.${ev.hostname} failed (${ev.www_https.error}). Users who type www may see errors.`,
      affected_component: `www.${ev.hostname}`,
      mitigation_steps: ["Add a www A/CNAME (or redirect) and terminate TLS for that name."],
      recommended_tools: ["curl"],
      references: [],
    });
  }

  if (!isIpLike && ev.dns.CAA.length === 0) {
    findings.push({
      title: "No CAA record found",
      severity: "info",
      category: "DNS & Email Auth",
      description: "CAA records tell public CAs which organisations may issue certificates for this domain.",
      affected_component: ev.hostname,
      mitigation_steps: ["Add a CAA record for your chosen CA, e.g. 0 issue \"letsencrypt.org\"."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc8659"],
    });
  }

  for (const probe of ev.path_probes) {
    if (probe.status !== 200) continue;
    const p = probe.path.toLowerCase();
    if (p.includes(".env") && probe.looks_sensitive) {
      findings.push({
        title: "Exposed environment file at /.env",
        severity: "critical",
        category: "Security Misconfiguration",
        description: `${ev.origin}${probe.path} returned HTTP 200 and the body matched environment-file syntax. Secrets may be downloadable. File contents are not included in this report.`,
        affected_component: `${ev.origin}${probe.path}`,
        mitigation_steps: [
          "Remove the file from the web root immediately and rotate every credential it contained.",
          "Block dotfiles at the reverse proxy.",
        ],
        recommended_tools: ["curl"],
        references: ["OWASP A05:2021 – Security Misconfiguration", "OWASP API8:2023 – Security Misconfiguration"],
      });
    } else if (p.includes(".git/") && probe.looks_sensitive) {
      findings.push({
        title: "Git metadata is publicly readable",
        severity: "high",
        category: "Security Misconfiguration",
        description: `${ev.origin}${probe.path} returned HTTP 200 with Git content. Source and history may be reconstructable.`,
        affected_component: `${ev.origin}${probe.path}`,
        mitigation_steps: ["Deny web access to .git and deploy from a clean artefact, not a working tree."],
        recommended_tools: ["curl"],
        references: ["OWASP A05:2021 – Security Misconfiguration"],
      });
    } else if ((p.includes("swagger") || p.includes("openapi") || p.includes("api-docs")) && probe.looks_sensitive) {
      findings.push({
        title: "API schema document is publicly reachable",
        severity: "medium",
        category: "API Security",
        description: `${ev.origin}${probe.path} returned HTTP 200 with an OpenAPI/Swagger-style document. This helps inventory APIs but should not be public in production unless intentional.`,
        affected_component: `${ev.origin}${probe.path}`,
        mitigation_steps: ["Restrict schema endpoints to authenticated operators or a private network."],
        recommended_tools: ["curl"],
        references: ["OWASP API9:2023 – Improper Inventory Management"],
      });
    } else if (p.includes("actuator") && probe.looks_sensitive) {
      findings.push({
        title: "Spring Actuator endpoint is exposed",
        severity: "high",
        category: "Security Misconfiguration",
        description: `${ev.origin}${probe.path} returned HTTP 200 with actuator-style content.`,
        affected_component: `${ev.origin}${probe.path}`,
        mitigation_steps: ["Disable unused actuators and require authentication for the rest."],
        recommended_tools: ["curl"],
        references: ["OWASP A05:2021 – Security Misconfiguration", "OWASP API8:2023 – Security Misconfiguration"],
      });
    } else if (p.includes("phpinfo") && probe.looks_sensitive) {
      findings.push({
        title: "phpinfo() page is publicly reachable",
        severity: "high",
        category: "Security Misconfiguration",
        description: `${ev.origin}${probe.path} returned HTTP 200 and included phpinfo output.`,
        affected_component: `${ev.origin}${probe.path}`,
        mitigation_steps: ["Delete phpinfo scripts from production hosts."],
        recommended_tools: ["curl"],
        references: ["OWASP A05:2021 – Security Misconfiguration"],
      });
    } else if (p.includes("server-status") || p.includes("server-info")) {
      findings.push({
        title: "Server status page is reachable",
        severity: "medium",
        category: "Security Misconfiguration",
        description: `${ev.origin}${probe.path} returned HTTP ${probe.status}.`,
        affected_component: `${ev.origin}${probe.path}`,
        mitigation_steps: ["Restrict Apache/Nginx status pages to localhost or an admin network."],
        recommended_tools: ["curl"],
        references: ["OWASP A05:2021 – Security Misconfiguration"],
      });
    } else if (p.includes("wp-json") && p.includes("users") && probe.looks_sensitive) {
      findings.push({
        title: "WordPress user listing API is public",
        severity: "medium",
        category: "API Security",
        description: `${ev.origin}${probe.path} returned HTTP 200 with user-listing JSON. This is a public REST inventory signal; no credentials were used.`,
        affected_component: `${ev.origin}${probe.path}`,
        mitigation_steps: ["Disable unauthenticated user enumeration in WordPress or restrict /wp-json/wp/v2/users."],
        recommended_tools: ["curl"],
        references: ["OWASP API9:2023 – Improper Inventory Management"],
      });
    } else if (p.includes("telescope") && probe.looks_sensitive) {
      findings.push({
        title: "Laravel Telescope appears publicly reachable",
        severity: "high",
        category: "Security Misconfiguration",
        description: `${ev.origin}${probe.path} returned HTTP 200 with Telescope-style content.`,
        affected_component: `${ev.origin}${probe.path}`,
        mitigation_steps: ["Disable Telescope in production or require authentication and a private network."],
        recommended_tools: ["curl"],
        references: ["OWASP A05:2021 – Security Misconfiguration"],
      });
    } else if (p.includes("graphql") && probe.status === 200) {
      findings.push({
        title: "GraphQL endpoint responds on GET",
        severity: "info",
        category: "API Security",
        description: `${ev.origin}${probe.path} returned HTTP 200. This is an inventory signal only; no introspection query was sent.`,
        affected_component: `${ev.origin}${probe.path}`,
        mitigation_steps: ["Disable introspection in production and require authentication if the API is private."],
        recommended_tools: ["curl"],
        references: ["OWASP API9:2023 – Improper Inventory Management"],
      });
    }
  }

  const html = ev.https?.body_snippet || ev.http?.body_snippet || "";
  if ((ev.https?.url ?? "").startsWith("https:") && /src=["']http:\/\//i.test(html)) {
    findings.push({
      title: "Mixed content: HTTP resource on an HTTPS page",
      severity: "medium",
      category: "Cryptographic Failures",
      description: "The HTML snippet from the HTTPS response includes at least one http:// script or similar src. Browsers may block it or load it in plaintext.",
      affected_component: ev.https?.url ?? ev.hostname,
      mitigation_steps: ["Serve all scripts, styles, and media over HTTPS (or protocol-relative URLs)."],
      recommended_tools: ["browser DevTools"],
      references: ["OWASP A02:2021 – Cryptographic Failures"],
    });
  }

  const oldLibs: Array<{ re: RegExp; title: string; detail: string }> = [
    { re: /jquery[-.](1|2)\./i, title: "Likely outdated jQuery 1.x/2.x referenced", detail: "jQuery 1.x and 2.x are end-of-life." },
    { re: /angular\.js/i, title: "AngularJS (1.x) script referenced", detail: "AngularJS is end-of-life and no longer receives security updates." },
  ];
  for (const lib of oldLibs) {
    const hit = ev.script_srcs.find((s) => lib.re.test(s));
    if (hit) {
      findings.push({
        title: lib.title,
        severity: "medium",
        category: "Vulnerable and Outdated Components",
        description: `${lib.detail} Observed script src: ${hit}`,
        affected_component: hit,
        mitigation_steps: ["Upgrade to a maintained library version and remove the legacy script."],
        recommended_tools: ["npm audit", "osv-scanner"],
        references: ["OWASP A06:2021 – Vulnerable and Outdated Components"],
      });
    }
  }

  if (https?.ok) {
    findings.push({
      title: "Live HTTPS evidence collected",
      severity: "info",
      category: "Evidence",
      description: `Fetched ${https.url} (status ${https.status}). TLS protocol ${tls?.protocol ?? "not inspected in this runtime"}${tls?.cipher ? `, cipher ${tls.cipher}` : ""}. Headers observed: ${Object.keys(https.headers).sort().join(", ") || "none"}.`,
      affected_component: https.url,
      mitigation_steps: ["Keep this snapshot with the report as proof the check was live, not simulated."],
      recommended_tools: [],
      references: [],
    });
  }

  const seen = new Set<string>();
  return findings.filter((f) => {
    if (seen.has(f.title)) return false;
    seen.add(f.title);
    return true;
  });
}

export function summaryFromFindings(ev: WebEvidence, findings: DerivedFinding[]): string {
  const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const f of findings) counts[f.severity]++;
  const issues = findings.filter((f) => f.severity !== "info");
  const top = issues.slice(0, 5).map((f) => `${f.severity}: ${f.title}`);
  return [
    `Defentra collected live HTTP, TLS, and DNS evidence for ${ev.hostname || ev.target} (${ev.depth} depth) at ${ev.collected_at}.`,
    ev.blocked ? ev.blocked : `Resolved IPv4: ${ev.resolved_ipv4.join(", ") || "none"}. HTTPS status: ${ev.https?.status ?? "n/a"}.`,
    ev.scope_note ? ev.scope_note : "",
    `Findings: ${counts.critical} critical, ${counts.high} high, ${counts.medium} medium, ${counts.low} low, ${counts.info} info.`,
    top.length ? `Highest-priority items: ${top.join("; ")}.` : "No configuration issues were derived from the collected evidence.",
    "This report is limited to observed surface evidence (headers, certificates, DNS, TCP connect on selected ports, and unauthenticated path status). It does not include exploit attempts or injection payloads.",
  ]
    .filter(Boolean)
    .join(" ");
}

export type BreachIntelInput = {
  source: string;
  found: boolean;
  breaches: Array<{ name: string; date?: string; data_classes?: string[]; description?: string }>;
  pastes?: Array<{ source?: string; date?: string; title?: string }>;
  notes?: string;
};

export type MailAuthSnapshot = {
  domain: string;
  blocked?: string;
  mx: string[];
  spf: string[];
  dmarc: string[];
  dkim_selectors: string[];
};

export function findingsFromMailAuth(email: string, mail: MailAuthSnapshot): DerivedFinding[] {
  const findings: DerivedFinding[] = [];
  if (mail.blocked) {
    findings.push({
      title: "Mailbox-domain DNS lookup skipped",
      severity: "info",
      category: "DNS & Email Auth",
      description: mail.blocked,
      affected_component: mail.domain || email,
      mitigation_steps: [],
      recommended_tools: [],
      references: [],
    });
    return findings;
  }

  if (mail.mx.length === 0) {
    findings.push({
      title: `No MX records on mailbox domain ${mail.domain}`,
      severity: "medium",
      category: "DNS & Email Auth",
      description: `${email} uses domain ${mail.domain}, which has no MX records in public DNS.`,
      affected_component: mail.domain,
      mitigation_steps: ["Publish MX records for the provider that receives mail for this domain."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc5321"],
    });
  }

  if (mail.spf.length === 0) {
    findings.push({
      title: `No SPF record on ${mail.domain}`,
      severity: "medium",
      category: "DNS & Email Auth",
      description: "Receivers cannot tell which hosts may send mail as this domain, which makes spoofing easier.",
      affected_component: mail.domain,
      mitigation_steps: ["Publish a v=spf1 TXT record that lists your mail senders and ends with ~all or -all."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc7208"],
    });
  } else if (mail.spf.some((r) => /\+all\b/i.test(r))) {
    findings.push({
      title: `SPF on ${mail.domain} uses +all`,
      severity: "high",
      category: "DNS & Email Auth",
      description: `Observed SPF: ${mail.spf.join(" | ")}`,
      affected_component: mail.domain,
      mitigation_steps: ["Replace +all with ~all or -all after listing legitimate senders."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc7208"],
    });
  }

  if (mail.dmarc.length === 0) {
    findings.push({
      title: `No DMARC record on ${mail.domain}`,
      severity: "medium",
      category: "DNS & Email Auth",
      description: `No TXT record on _dmarc.${mail.domain}.`,
      affected_component: `_dmarc.${mail.domain}`,
      mitigation_steps: ["Publish v=DMARC1 with a rua mailbox, starting at p=none then moving to quarantine/reject."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc7489"],
    });
  }

  if (mail.dkim_selectors.length === 0) {
    findings.push({
      title: `No common DKIM selector on ${mail.domain}`,
      severity: "info",
      category: "DNS & Email Auth",
      description: "Checked common selectors under _domainkey. Your provider may use a custom name.",
      affected_component: `_domainkey.${mail.domain}`,
      mitigation_steps: ["Confirm DKIM in the mailbox provider and publish the selector they specify."],
      recommended_tools: ["dig"],
      references: ["https://datatracker.ietf.org/doc/html/rfc6376"],
    });
  }

  return findings;
}

export function findingsFromBreachIntel(email: string, intel: BreachIntelInput): DerivedFinding[] {
  const findings: DerivedFinding[] = [];
  if (intel.notes && !intel.found) {
    findings.push({
      title: "Breach lookup could not be completed",
      severity: "info",
      category: "Email Exposure",
      description: intel.notes,
      affected_component: email,
      mitigation_steps: ["Retry the scan. If it keeps failing, try again later."],
      recommended_tools: [],
      references: [],
    });
  }

  if (!intel.found) {
    findings.push({
      title: "No known public breach or paste exposure",
      severity: "info",
      category: "Email Exposure",
      description: `${intel.source} did not return known breaches or paste listings for ${email}. This is not a guarantee of privacy — unreported dumps exist.`,
      affected_component: email,
      mitigation_steps: [
        "Use a unique passphrase and a password manager.",
        "Enable an authenticator app or hardware key (not SMS) on the mailbox.",
        "Re-check this address after any suspected phishing incident.",
      ],
      recommended_tools: ["password manager"],
      references: [],
    });
  }

  for (const b of intel.breaches.slice(0, 30)) {
    const classes = b.data_classes?.length ? b.data_classes.join(", ") : "unspecified data classes";
    const passwordish = (b.data_classes ?? []).some((c) => /pass/i.test(c));
    findings.push({
      title: `Listed in breach: ${b.name}`,
      severity: passwordish ? "high" : "medium",
      category: "Email Exposure",
      description: `${intel.source} lists ${email} in ${b.name}${b.date ? ` (${b.date})` : ""}. Reported leaked data: ${classes}.${b.description ? ` ${b.description.slice(0, 400)}` : ""}`,
      affected_component: email,
      mitigation_steps: [
        "Change the password on that service to a unique 16+ character passphrase.",
        "If the mailbox provider itself was in the breach, reset the email password first, then downstream accounts.",
        "Enable MFA with an authenticator app or hardware key and revoke old sessions.",
      ],
      recommended_tools: ["password manager", "haveibeenpwned.com"],
      references: [intel.source],
    });
  }

  for (const p of (intel.pastes ?? []).slice(0, 10)) {
    findings.push({
      title: p.title ?? "Paste-site exposure",
      severity: "medium",
      category: "Email Exposure",
      description: `${p.title ?? "Paste listing"}${p.source ? ` on ${p.source}` : ""}${p.date ? ` (${p.date})` : ""}.`,
      affected_component: email,
      mitigation_steps: [
        "Assume the address is in circulation for phishing and credential stuffing.",
        "Enable MFA and watch for forwarding-rule changes on the mailbox.",
      ],
      recommended_tools: ["password manager"],
      references: [intel.source],
    });
  }

  return findings;
}

export function summaryFromBreachIntel(email: string, intel: BreachIntelInput, findings: DerivedFinding[]): string {
  const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const f of findings) counts[f.severity]++;
  return [
    `Defentra queried ${intel.source} for ${email}.`,
    intel.found
      ? `Known exposure: ${intel.breaches.length} breach record(s)${intel.pastes?.length ? `, ${intel.pastes.length} paste listing(s)` : ""}.`
      : "No known public breach or paste exposure was returned.",
    `Findings: ${counts.critical} critical, ${counts.high} high, ${counts.medium} medium, ${counts.low} low, ${counts.info} info.`,
    "This check uses public breach-intelligence APIs (and optional Have I Been Pwned if configured). It does not log into accounts or crawl hidden services.",
  ].join(" ");
}
