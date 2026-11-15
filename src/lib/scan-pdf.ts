import jsPDF from "jspdf";
import type { Scan, Finding, Severity } from "./types";
import { SCAN_SCOPE_NOTE } from "@/lib/scan-scope";
import { PENTEST_SCOPE_NOTE } from "@/lib/pentest-scope";

const SEV_ORDER: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
const SEV_COLORS: Record<Severity, [number, number, number]> = {
  critical: [220, 38, 38],
  high: [234, 88, 12],
  medium: [202, 138, 4],
  low: [22, 163, 74],
  info: [37, 99, 235],
};

export function riskLabel(score: number | null): { label: string; description: string } {
  if (score == null) return { label: "Unknown", description: "Risk has not yet been calculated for this scan." };
  if (score >= 80) return { label: "Critical", description: "Severe exposure. Immediate action required to prevent likely compromise." };
  if (score >= 60) return { label: "High", description: "Significant weaknesses found. Prioritise remediation this week." };
  if (score >= 40) return { label: "Medium", description: "Moderate risk. Address findings as part of normal patch cycles." };
  if (score >= 20) return { label: "Low", description: "Minor issues detected. Monitor and harden where convenient." };
  return { label: "Minimal", description: "No meaningful risk surfaced by this scan." };
}

export function buildScanPdf(scan: Scan, findings: Finding[], opts?: { sample?: boolean }) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;
  let y = margin;

  const ensureSpace = (h: number) => {
    if (y + h > pageH - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const text = (
    str: string,
    textOpts: { size?: number; bold?: boolean; color?: [number, number, number]; gap?: number; indent?: number } = {},
  ) => {
    const { size = 10, bold = false, color = [30, 30, 30], gap = 4, indent = 0 } = textOpts;
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(str, pageW - margin * 2 - indent);
    for (const line of lines) {
      ensureSpace(size + 2);
      doc.text(line, margin + indent, y);
      y += size + 2;
    }
    y += gap;
  };

  const hr = () => {
    ensureSpace(10);
    doc.setDrawColor(220);
    doc.line(margin, y, pageW - margin, y);
    y += 10;
  };

  doc.setFillColor(13, 20, 24);
  doc.rect(0, 0, pageW, 70, "F");
  doc.setTextColor(34, 211, 238);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("DEFENTRA", margin, 38);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(34, 211, 238);
  doc.text("defentra.ai", pageW - margin, 38, { align: "right" });
  doc.setTextColor(180);
  const pentest = scan.target_type === "sast" || scan.target_type === "dast";
  doc.text(
    opts?.sample
      ? "SAMPLE vulnerability scan report"
      : pentest
        ? "Automated penetration test report (SAST/DAST)"
        : "Vulnerability scan report",
    margin,
    56,
  );
  y = 100;

  text("Target", { size: 9, bold: true, color: [120, 120, 120] });
  text(scan.target, { size: 16, bold: true, gap: 2 });
  text(`${scan.target_type.toUpperCase()} · ${scan.depth} scan · ${new Date(scan.created_at).toLocaleString()}`, {
    size: 9,
    color: [120, 120, 120],
    gap: 12,
  });

  const risk = riskLabel(scan.risk_score);
  text("Risk Assessment", { size: 12, bold: true });
  text(`Score: ${scan.risk_score ?? "—"} / 100  —  ${risk.label}`, { size: 11, bold: true, gap: 2 });
  text(risk.description, { size: 10, color: [60, 60, 60] });

  const counts: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  findings.forEach((f) => counts[f.severity]++);
  text("Findings Breakdown", { size: 12, bold: true });
  (Object.keys(counts) as Severity[]).forEach((sev) => {
    ensureSpace(16);
    doc.setFillColor(...SEV_COLORS[sev]);
    doc.rect(margin, y - 8, 8, 8, "F");
    doc.setTextColor(40);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`${sev.toUpperCase()}: ${counts[sev]}`, margin + 16, y);
    y += 14;
  });
  y += 6;

  if (scan.summary) {
    hr();
    text("Executive Summary", { size: 12, bold: true });
    text(scan.summary, { size: 10, color: [50, 50, 50] });
  }

  hr();
  text("Scope", { size: 12, bold: true });
  text(pentest ? PENTEST_SCOPE_NOTE : SCAN_SCOPE_NOTE, { size: 10, color: [60, 60, 60] });
  if (pentest) {
    text(scan.target_type === "sast" ? "SAST — Code Scan" : "DAST — Web App Test", { size: 11, bold: true, gap: 4 });
  }

  hr();
  text("Detailed Findings", { size: 14, bold: true, gap: 8 });

  const sorted = [...findings].sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity]);
  if (sorted.length === 0) {
    text("No findings recorded for this scan.", { size: 10, color: [120, 120, 120] });
  }

  sorted.forEach((f, idx) => {
    ensureSpace(60);
    const c = SEV_COLORS[f.severity];
    doc.setFillColor(...c);
    doc.rect(margin, y - 10, 60, 14, "F");
    doc.setTextColor(255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(f.severity.toUpperCase(), margin + 4, y);
    doc.setTextColor(120);
    doc.setFont("helvetica", "normal");
    doc.text(f.category, margin + 70, y);
    y += 14;

    text(`${idx + 1}. ${f.title}`, { size: 12, bold: true, gap: 2 });
    if (f.affected_component) {
      text(`Affected: ${f.affected_component}`, { size: 9, color: [120, 120, 120] });
    }
    if (f.engine_name || f.rule_id || f.cwe_id || f.owasp_category) {
      text(
        [f.engine_name && `Engine: ${f.engine_name}`, f.rule_id && `Rule: ${f.rule_id}`, f.cwe_id && f.cwe_id, f.owasp_category, f.cvss_vector && `CVSS ${f.cvss_vector}${f.cvss_score != null ? ` (${f.cvss_score})` : ""}`].filter(Boolean).join(" · "),
        { size: 8, color: [100, 100, 100] },
      );
    }
    if (f.location?.path) {
      text(`Location: ${f.location.path}${f.location.line ? `:${f.location.line}` : ""}`, { size: 8, color: [100, 100, 100] });
      if (f.location.snippet) text(f.location.snippet, { size: 8, color: [80, 80, 80], indent: 8 });
    }
    if (f.location?.url) {
      text(`URL: ${f.location.url}${f.location.parameter ? `  param=${f.location.parameter}` : ""}`, { size: 8, color: [100, 100, 100] });
      if (f.location.evidence) text(f.location.evidence, { size: 8, color: [80, 80, 80], indent: 8 });
    }
    text("What it means:", { size: 10, bold: true, gap: 2 });
    text(f.description, { size: 10, color: [50, 50, 50] });

    if (f.mitigation_steps?.length) {
      text("How to fix it:", { size: 10, bold: true, color: [22, 101, 52], gap: 2 });
      f.mitigation_steps.forEach((m, i) => text(`${i + 1}. ${m}`, { size: 10, color: [50, 50, 50], indent: 12, gap: 2 }));
    }
    if (f.recommended_tools?.length) {
      text(`Tools: ${f.recommended_tools.join(", ")}`, { size: 9, color: [80, 80, 80] });
    }
    if (f.refs?.length) {
      text(`References: ${f.refs.join(" | ")}`, { size: 8, color: [120, 120, 120] });
    }
    y += 6;
    hr();
  });

  stampDefentraWatermark(doc, {
    sample: !!opts?.sample,
    footer: opts?.sample
      ? "Defentra SAMPLE report · not a live scan"
      : pentest
        ? "Defentra automated penetration test (SAST/DAST)"
        : "Defentra vulnerability scan report",
  });

  return doc;
}

function stampDefentraWatermark(
  doc: jsPDF,
  marks: { sample: boolean; footer: string },
) {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const pageCount = doc.getNumberOfPages();
  const gstate = typeof doc.GState === "function" ? new doc.GState({ opacity: 0.12 }) : null;

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    if (gstate && typeof doc.saveGraphicsState === "function") {
      doc.saveGraphicsState();
      doc.setGState(gstate);
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(28);
    doc.setTextColor(170, 170, 185);
    for (let wy = 110; wy < pageH - 36; wy += 150) {
      for (let wx = 56; wx < pageW - 40; wx += 210) {
        doc.text("defentra.ai", wx, wy, { angle: 32 });
      }
    }
    if (gstate && typeof doc.restoreGraphicsState === "function") {
      doc.restoreGraphicsState();
    }

    if (marks.sample) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(52);
      doc.setTextColor(220, 160, 160);
      doc.text("SAMPLE", pageW / 2, pageH / 2, { align: "center", angle: 32 });
    }

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(150);
    doc.text(`${marks.footer} · Page ${i} of ${pageCount}`, 48, pageH - 20);
    doc.text("defentra.ai", pageW / 2, pageH - 20, { align: "center" });
    doc.text(new Date().toLocaleString(), pageW - 48, pageH - 20, { align: "right" });
  }
}

export function downloadScanPdf(scan: Scan, findings: Finding[]) {
  const doc = buildScanPdf(scan, findings);
  const safeTarget = scan.target.replace(/[^a-z0-9.-]/gi, "_").slice(0, 40);
  doc.save(`defentra-scan-${safeTarget}-${scan.id.slice(0, 8)}.pdf`);
}
