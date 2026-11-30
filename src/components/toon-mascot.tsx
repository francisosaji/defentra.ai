import type { CSSProperties } from "react";

export const toonCardStyle: CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: ".75rem",
};

/** Friendly shield buddy used in the header, hero, and empty states. */
export function ToonMascot({ className = "h-16 w-16", wave = false }: { className?: string; wave?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 96 96" fill="none" aria-hidden="true">
      <ellipse cx="48" cy="88" rx="22" ry="5" fill="currentColor" opacity="0.12" />
      <path
        d="M48 8c14 10 28 12 32 12v28c0 22-18 34-32 40C34 82 16 70 16 48V20c4 0 18-2 32-12Z"
        fill="var(--toon-face)"
        stroke="var(--toon-ink)"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M48 18c8 6 16 8 20 8v18c0 14-10 22-20 26-10-4-20-12-20-26V26c4 0 12-2 20-8Z" fill="var(--toon-shine)" />
      <circle cx="36" cy="42" r="6" fill="white" stroke="var(--toon-ink)" strokeWidth="2.5" />
      <circle cx="60" cy="42" r="6" fill="white" stroke="var(--toon-ink)" strokeWidth="2.5" />
      <circle cx="37.5" cy="43" r="2.4" fill="var(--toon-ink)" />
      <circle cx="61.5" cy="43" r="2.4" fill="var(--toon-ink)" />
      <path d="M40 58c3 5 13 5 16 0" stroke="var(--toon-ink)" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="28" cy="52" r="3.2" fill="#FF8A7A" />
      <circle cx="68" cy="52" r="3.2" fill="#FF8A7A" />
      {wave ? (
        <g className="origin-[86px_36px] animate-toon-wave">
          <path d="M78 40c8-10 14-6 10 2" stroke="var(--toon-ink)" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="88" cy="30" r="6" fill="var(--toon-face)" stroke="var(--toon-ink)" strokeWidth="3" />
        </g>
      ) : null}
    </svg>
  );
}

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2 whitespace-nowrap font-semibold tracking-tight">
      <img
        src="/defentra-theme-mark.png"
        alt=""
        width={compact ? 24 : 32}
        height={compact ? 30 : 40}
        className="shrink-0 object-contain"
      />
      <span>Defentra <span className="text-[var(--brand-orange)]">AI</span></span>
    </span>
  );
}
