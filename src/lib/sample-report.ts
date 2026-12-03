import type { Finding, Scan } from "@/lib/types";
import { buildScanPdf } from "@/lib/scan-pdf";

const NOW = "2026-11-01T12:00:00.000Z";
const SAMPLE_TARGET = "example website";

const sampleScan: Scan = {
  id: "00000000-sample-report-example-website",
  user_id: "sample",
  target: SAMPLE_TARGET,
  target_type: "domain",
  depth: "standard",
  status: "completed",
  risk_score: 42,
  summary:
    "This SAMPLE report is a fictional scan of an example website. Live evidence showed HTTPS working, but the site is missing HSTS and a Content-Security-Policy. SPF is present; DMARC is missing. Findings are from Defentra’s usual website checks — not a guarantee the site is secure.",
  notes: "SAMPLE",
  error_message: null,
  created_at: NOW,
  completed_at: NOW,
};

export const sampleFindings: Finding[] = [
  {
    id: "s1",
    scan_id: sampleScan.id,
    severity: "medium",
    category: "Headers",
    title: "Missing Strict-Transport-Security (HSTS)",
    description:
      "The HTTPS response did not include Strict-Transport-Security. Browsers will not remember to use HTTPS-only for this host.",
    affected_component: SAMPLE_TARGET,
    mitigation_steps: [
      "Add Strict-Transport-Security: max-age=31536000; includeSubDomains on HTTPS responses.",
      "Confirm every subdomain serves HTTPS before including includeSubDomains.",
    ],
    recommended_tools: ["curl -I"],
    refs: ["https://owasp.org/www-project-secure-headers/"],
    created_at: NOW,
  },
  {
    id: "s2",
    scan_id: sampleScan.id,
    severity: "medium",
    category: "Headers",
    title: "Missing Content-Security-Policy",
    description:
      "No Content-Security-Policy header was present. A CSP reduces the impact of injected scripts.",
    affected_component: SAMPLE_TARGET,
    mitigation_steps: [
      "Add a Content-Security-Policy that allows only the scripts and styles this site needs.",
      "Start in Report-Only mode if you need to tune it without breaking pages.",
    ],
    recommended_tools: ["CSP Evaluator"],
    refs: ["https://owasp.org/www-project-secure-headers/"],
    created_at: NOW,
  },
  {
    id: "s3",
    scan_id: sampleScan.id,
    severity: "low",
    category: "DNS",
    title: "No DMARC record",
    description:
      "DNS for the example website did not return a DMARC policy. Spoofed mail using this domain is easier to deliver.",
    affected_component: SAMPLE_TARGET,
    mitigation_steps: [
      "Publish a TXT DMARC record for the domain, starting with v=DMARC1; p=none; rua=mailto:dmarc@your-domain",
      "Move to p=quarantine or p=reject once reports look healthy.",
    ],
    recommended_tools: ["dig"],
    refs: ["https://dmarc.org/"],
    created_at: NOW,
  },
  {
    id: "s4",
    scan_id: sampleScan.id,
    severity: "info",
    category: "TLS",
    title: "HTTPS is available",
    description: "The origin answered on HTTPS with a currently valid certificate in this sample.",
    affected_component: SAMPLE_TARGET,
    mitigation_steps: ["Keep certificates renewed and disable leftover HTTP if you do not need it."],
    recommended_tools: [],
    refs: [],
    created_at: NOW,
  },
];

export function downloadSampleReportPdf() {
  const doc = buildScanPdf(sampleScan, sampleFindings, { sample: true });
  doc.save("defentra-sample-report-example-website.pdf");
}
