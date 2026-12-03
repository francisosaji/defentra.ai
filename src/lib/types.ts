export type Severity = "critical" | "high" | "medium" | "low" | "info";
export type ScanStatus = "pending" | "running" | "completed" | "failed" | "stopped";
export type TargetType = "ip" | "domain" | "webapp" | "network" | "email" | "sast" | "dast";
export type FindingStatus = "open" | "fixed" | "false_positive" | "accepted_risk";
export type ScanDepth = "quick" | "standard" | "deep";

export interface Scan {
  id: string;
  user_id: string;
  target: string;
  target_type: TargetType;
  depth: ScanDepth;
  status: ScanStatus;
  risk_score: number | null;
  summary: string | null;
  notes: string | null;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
  compliance_framework?: string | null;
}

export interface Finding {
  id: string;
  scan_id: string;
  severity: Severity;
  category: string;
  title: string;
  description: string;
  affected_component: string | null;
  mitigation_steps: string[];
  recommended_tools: string[];
  refs: string[];
  created_at: string;
  engine_name?: string | null;
  rule_id?: string | null;
  cwe_id?: string | null;
  owasp_category?: string | null;
  cvss_vector?: string | null;
  cvss_score?: number | null;
  location?: {
    path?: string;
    line?: number;
    snippet?: string;
    url?: string;
    parameter?: string;
    method?: string;
    evidence?: string;
  } | null;
  finding_status?: FindingStatus;
  fingerprint?: string | null;
  source_engines?: string[] | null;
}
