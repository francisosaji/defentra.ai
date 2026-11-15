import { z } from "zod";

export const vulnScanTypes = ["ip", "domain", "webapp", "network", "email"] as const;
export const pentestScanTypes = ["sast", "dast"] as const;
export const targetTypes = ["ip", "domain", "webapp", "network", "email", "sast", "dast"] as const;
export type TargetType = (typeof targetTypes)[number];

export const scanDepths = ["quick", "standard", "deep"] as const;
export type ScanDepth = (typeof scanDepths)[number];

export const complianceFrameworks = ["none", "cis", "nist_csf", "pci_dss", "iso_27001"] as const;
export type ComplianceFramework = (typeof complianceFrameworks)[number];

const ipv4 = /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d?\d)$/;
const ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|::([0-9a-fA-F]{1,4}:){0,6}[0-9a-fA-F]{0,4})$/;
const domain = /^(?=.{1,253}$)([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
const email = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const cidrV4 = /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\/(?:[0-9]|[12]\d|3[0-2])$/;
const ipRange = /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d?\d)-(?:(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d?\d)$/;

export const newScanSchema = z
  .object({
    target_type: z.enum(targetTypes),
    target: z.string().trim().min(1).max(500),
    depth: z.enum(scanDepths),
    notes: z.string().max(1000).optional(),
    compliance_framework: z.enum(complianceFrameworks).optional(),
  })
  .superRefine((val, ctx) => {
    const t = val.target;
    if (val.target_type === "ip") {
      if (!ipv4.test(t) && !ipv6.test(t)) {
        ctx.addIssue({ code: "custom", path: ["target"], message: "Enter a valid IPv4 or IPv6 address." });
      }
    } else if (val.target_type === "domain") {
      if (!domain.test(t)) {
        ctx.addIssue({ code: "custom", path: ["target"], message: "Enter a valid domain (e.g. example.com)." });
      }
    } else if (val.target_type === "webapp") {
      try {
        const u = new URL(t);
        if (!/^https?:$/.test(u.protocol)) throw new Error();
      } catch {
        ctx.addIssue({ code: "custom", path: ["target"], message: "Enter a valid URL (https://example.com/path)." });
      }
    } else if (val.target_type === "network") {
      if (!cidrV4.test(t) && !ipRange.test(t)) {
        ctx.addIssue({ code: "custom", path: ["target"], message: "Enter a CIDR block (192.168.1.0/24) or range (192.168.1.10-192.168.1.50)." });
      }
    } else if (val.target_type === "email") {
      if (!email.test(t) || t.length > 254) {
        ctx.addIssue({ code: "custom", path: ["target"], message: "Enter a valid email address (e.g. you@example.com)." });
      }
    } else if (val.target_type === "dast") {
      try {
        const u = new URL(t);
        if (!/^https?:$/.test(u.protocol)) throw new Error();
      } catch {
        ctx.addIssue({ code: "custom", path: ["target"], message: "Enter a valid URL on a host you have verified (https://app.example.com)." });
      }
    } else if (val.target_type === "sast") {
      if (t.length < 2) {
        ctx.addIssue({ code: "custom", path: ["target"], message: "Choose a repository or ZIP you own." });
      }
    }
  });

export type NewScanInput = z.infer<typeof newScanSchema>;
