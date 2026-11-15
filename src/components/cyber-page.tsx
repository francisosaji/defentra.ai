import type { ReactNode } from "react";
import { toonCardStyle } from "@/components/toon-mascot";

export function CyberPage({
  title,
  subtitle,
  badge,
  actions,
  children,
  maxWidth = "max-w-6xl",
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: ReactNode;
  children: ReactNode;
  maxWidth?: string;
}) {
  return (
    <div className="relative min-h-[calc(100vh-1px)]">
      <div className={`relative mx-auto ${maxWidth} px-3 py-6 sm:px-4 sm:py-8`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0">
            {badge && (
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border-2 border-[var(--toon-ink)] bg-secondary px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-secondary-foreground">
                <span className="h-2 w-2 rounded-full bg-accent" />
                {badge}
              </div>
            )}
            <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{title}</h1>
            {subtitle && <p className="text-sm font-medium text-muted-foreground">{subtitle}</p>}
          </div>
          {actions && <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">{actions}</div>}
        </div>

        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function CyberCard({
  children,
  className = "",
  accent = "var(--cyber-cyan)",
}: {
  children: ReactNode;
  className?: string;
  accent?: string;
}) {
  return (
    <div className={`toon-card overflow-hidden ${className}`} style={toonCardStyle}>
      <div className="h-2" style={{ background: accent }} />
      {children}
    </div>
  );
}

export function CyberCardHeader({
  label,
  right,
}: {
  label: string;
  right?: ReactNode;
  accent?: string;
}) {
  return (
    <div className="flex items-center justify-between border-b-2 border-[var(--toon-ink)] px-5 py-3 text-sm font-bold">
      <span className="font-display text-foreground">{label.replace(/^\/\/\s*/, "")}</span>
      {right && <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">{right}</span>}
    </div>
  );
}

export function cyberButtonStyle(): React.CSSProperties {
  return {};
}

export const cyberButtonClass =
  "toon-btn bg-primary px-5 py-2.5 text-sm text-primary-foreground";
