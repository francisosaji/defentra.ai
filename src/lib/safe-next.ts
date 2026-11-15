/** Internal path only (no protocol-relative or external URLs). */
export function safeNextPath(raw: unknown, fallback = "/app"): string {
  if (typeof raw !== "string") return fallback;
  const next = raw.trim();
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  if (next.startsWith("/login") || next.startsWith("/signup")) return fallback;
  return next.slice(0, 400);
}

export function goNext(next: string) {
  if (typeof window === "undefined") return;
  window.location.assign(safeNextPath(next));
}
