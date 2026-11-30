import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  FALLBACK_BOOKS,
  mapBookstoreRow,
  type Book,
  type BookstoreBookRow,
} from "@/lib/books-catalog";
import { PUBLIC_APP_URL } from "@/lib/env";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { createStripeClient, getStripeErrorMessage, type StripeEnv } from "@/lib/stripe.server";

async function loadActiveBooksFromDb(): Promise<Book[]> {
  const db = supabaseAdmin as any;
  const { data, error } = await db
    .from("bookstore_books")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true })
    .order("title", { ascending: true });
  if (error) throw new Error(error.message);
  return ((data ?? []) as BookstoreBookRow[]).map(mapBookstoreRow);
}

async function loadBookByIdFromDb(id: string): Promise<Book | null> {
  const db = supabaseAdmin as any;
  const { data, error } = await db
    .from("bookstore_books")
    .select("*")
    .eq("id", id)
    .eq("active", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapBookstoreRow(data as BookstoreBookRow) : null;
}

export const listPublicBooks = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ books: Book[]; source: "db" | "fallback" }> => {
    try {
      const books = await loadActiveBooksFromDb();
      if (books.length === 0) return { books: FALLBACK_BOOKS, source: "fallback" };
      return { books, source: "db" };
    } catch {
      return { books: FALLBACK_BOOKS, source: "fallback" };
    }
  },
);

const cartItemSchema = z.object({
  bookId: z.string().min(1).max(80),
  qty: z.number().int().min(1).max(20),
});

const checkoutSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(20),
  environment: z.enum(["sandbox", "live"]),
  successUrl: z.string().url().max(500),
  cancelUrl: z.string().url().max(500),
  customerEmail: z.string().email().max(255).optional(),
});

export const createBooksCheckoutSession = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => checkoutSchema.parse(input))
  .handler(async ({ data }): Promise<{ url: string } | { error: string }> => {
    try {
      // Re-price server-side from DB (fallback catalog if table missing).
      let catalog: Book[] = [];
      try {
        catalog = await loadActiveBooksFromDb();
      } catch {
        catalog = FALLBACK_BOOKS;
      }
      if (catalog.length === 0) catalog = FALLBACK_BOOKS;
      const known = new Map(catalog.map((b) => [b.id, b]));

      const line_items: {
        quantity: number;
        price_data: {
          currency: "usd";
          unit_amount: number;
          product_data: { name: string; description: string; metadata: Record<string, string> };
        };
      }[] = [];

      let totalUnits = 0;
      for (const item of data.items) {
        let book = known.get(item.bookId) ?? null;
        if (!book) {
          try {
            book = await loadBookByIdFromDb(item.bookId);
          } catch {
            book = FALLBACK_BOOKS.find((b) => b.id === item.bookId) ?? null;
          }
        }
        if (!book) throw new Error(`Unknown book: ${item.bookId}`);
        totalUnits += item.qty;
        if (totalUnits > 40) throw new Error("Cart is too large");
        line_items.push({
          quantity: item.qty,
          price_data: {
            currency: "usd",
            unit_amount: book.priceCents,
            product_data: {
              name: book.title,
              description: `PDF ebook · ${book.author} · Download link emailed after payment`,
              metadata: { bookId: book.id, slug: book.slug, kind: "defentra_book" },
            },
          },
        });
      }

      const stripe = createStripeClient(data.environment as StripeEnv);
      const origin = PUBLIC_APP_URL;

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items,
        success_url: data.successUrl.includes("{CHECKOUT_SESSION_ID}")
          ? data.successUrl
          : `${origin}/books/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: data.cancelUrl || `${origin}/books?cancelled=1`,
        ...(data.customerEmail ? { customer_email: data.customerEmail } : {}),
        billing_address_collection: "auto",
        allow_promotion_codes: true,
        metadata: {
          kind: "defentra_books",
          bookIds: data.items.map((i) => i.bookId).join(","),
        },
        payment_intent_data: {
          description: "Defentra Books — Francis Osaji",
          metadata: { kind: "defentra_books" },
        },
      });

      if (!session.url) return { error: "Stripe did not return a checkout URL" };
      return { url: session.url };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });
