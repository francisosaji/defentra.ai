import type { ScanDepth, TargetType } from "@/lib/scan-schema";

/** Mirrors public.scan_cost() in SQL. Keep in sync with that function. */
export const SCAN_COSTS: Record<TargetType, Record<ScanDepth, number>> = {
  ip: { quick: 1, standard: 3, deep: 10 },
  domain: { quick: 1, standard: 3, deep: 10 },
  webapp: { quick: 1, standard: 3, deep: 10 },
  network: { quick: 5, standard: 15, deep: 50 },
  email: { quick: 1, standard: 2, deep: 5 },
  // Placeholders only — UI must load live amounts from getPentestConfig / platform_settings.
  sast: { quick: 15, standard: 15, deep: 15 },
  dast: { quick: 20, standard: 40, deep: 40 },
};

/** What each depth actually checks today (from scan-evidence.ts). */
export const SCAN_DEPTH_BLURBS: Record<ScanDepth, { label: string; summary: string }> = {
  quick: {
    label: "Quick",
    summary:
      "Surface checks: HTTPS and HTTP, core TLS, a small set of ports, and a few well-known paths. Skips CORS and www-host follow-up. Lowest credit cost.",
  },
  standard: {
    label: "Standard",
    summary:
      "The usual scan: TLS, security headers, cookies, CORS, DNS mail records (SPF/DKIM/DMARC), more ports, and more exposure paths.",
  },
  deep: {
    label: "Deep",
    summary:
      "Most thorough: the standard checks plus extra ports and extra exposure paths. Highest credit cost.",
  },
};

export function scanCost(type: TargetType, depth: ScanDepth): number {
  return SCAN_COSTS[type][depth];
}
