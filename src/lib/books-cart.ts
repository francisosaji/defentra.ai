import type { Book } from "@/lib/books-catalog";

const STORAGE_KEY = "defentra-books-cart-v1";

export type CartLine = {
  bookId: string;
  qty: number;
};

export type CartSnapshot = {
  lines: CartLine[];
};

function readRaw(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartSnapshot;
    if (!parsed || !Array.isArray(parsed.lines)) return [];
    return parsed.lines
      .filter((l) => typeof l?.bookId === "string" && Number.isInteger(l.qty) && l.qty > 0)
      .map((l) => ({ bookId: l.bookId, qty: Math.min(20, l.qty) }));
  } catch {
    return [];
  }
}

function writeRaw(lines: CartLine[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines } satisfies CartSnapshot));
  window.dispatchEvent(new CustomEvent("defentra-books-cart"));
}

export function getCartLines(): CartLine[] {
  return readRaw();
}

export function getCartCount(): number {
  return readRaw().reduce((n, l) => n + l.qty, 0);
}

export function addToCart(bookId: string, qty = 1) {
  const lines = readRaw();
  const existing = lines.find((l) => l.bookId === bookId);
  if (existing) existing.qty = Math.min(20, existing.qty + qty);
  else lines.push({ bookId, qty: Math.min(20, qty) });
  writeRaw(lines);
}

export function setCartQty(bookId: string, qty: number) {
  const lines = readRaw().filter((l) => l.bookId !== bookId);
  if (qty > 0) lines.push({ bookId, qty: Math.min(20, qty) });
  writeRaw(lines);
}

export function removeFromCart(bookId: string) {
  writeRaw(readRaw().filter((l) => l.bookId !== bookId));
}

export function clearCart() {
  writeRaw([]);
}

export type ResolvedCartLine = {
  book: Book;
  qty: number;
  lineCents: number;
};

export function resolveCart(
  lines = readRaw(),
  catalog: Book[] = [],
): { items: ResolvedCartLine[]; totalCents: number } {
  const byId = new Map(catalog.map((b) => [b.id, b]));
  const items: ResolvedCartLine[] = [];
  for (const line of lines) {
    const book = byId.get(line.bookId);
    if (!book) continue;
    items.push({ book, qty: line.qty, lineCents: book.priceCents * line.qty });
  }
  const totalCents = items.reduce((n, i) => n + i.lineCents, 0);
  return { items, totalCents };
}
