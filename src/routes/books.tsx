import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BookOpen, Check, Link2, Minus, Plus, Share2, ShoppingCart, Trash2, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  FALLBACK_BOOKS,
  BOOK_CATEGORY_LABEL,
  type Book,
  type BookCategory,
  formatBookPrice,
} from "@/lib/books-catalog";
import { SITE_ORIGIN } from "@/lib/site-meta";
import {
  addToCart,
  clearCart,
  getCartCount,
  getCartLines,
  removeFromCart,
  resolveCart,
  setCartQty,
} from "@/lib/books-cart";
import { createBooksCheckoutSession, listPublicBooks } from "@/lib/books.functions";
import { isStripeConfigured, getStripeEnvironment } from "@/lib/stripe";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/books")({
  head: () =>
    pageHead({
      title: "Books — AI & Cybersecurity by Francis Osaji | Defentra",
      description:
        "Browse and buy AI security and cybersecurity books by Francis Osaji, PhD. Add titles to your cart and checkout securely.",
      path: "/books",
    }),
  component: BooksPage,
});

type Filter = "all" | BookCategory;

function BooksPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const [cartOpen, setCartOpen] = useState(false);
  const [cartTick, setCartTick] = useState(0);
  const [checkingOut, setCheckingOut] = useState(false);
  const [catalog, setCatalog] = useState<Book[]>(FALLBACK_BOOKS);
  const [catalogLoading, setCatalogLoading] = useState(true);

  useEffect(() => {
    const bump = () => setCartTick((n) => n + 1);
    window.addEventListener("defentra-books-cart", bump);
    window.addEventListener("storage", bump);
    return () => {
      window.removeEventListener("defentra-books-cart", bump);
      window.removeEventListener("storage", bump);
    };
  }, []);

  useEffect(() => {
    let active = true;
    listPublicBooks()
      .then((r) => {
        if (!active) return;
        setCatalog(r.books?.length ? r.books : FALLBACK_BOOKS);
      })
      .catch(() => {
        if (!active) return;
        setCatalog(FALLBACK_BOOKS);
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("cancelled") === "1") {
      toast.message("Checkout cancelled — your cart is still here.");
      window.history.replaceState({}, "", "/books");
    }
  }, []);

  useEffect(() => {
    if (catalogLoading) return;
    const params = new URLSearchParams(window.location.search);
    const bookKey = params.get("book") || window.location.hash.replace(/^#book-?/, "");
    if (!bookKey) return;
    const el = document.getElementById(`book-${bookKey}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-primary");
      window.setTimeout(() => el.classList.remove("ring-2", "ring-primary"), 2400);
    }
  }, [catalogLoading, catalog]);

  const cartCount = useMemo(() => getCartCount(), [cartTick]);
  const { items: cartItems, totalCents } = useMemo(
    () => resolveCart(getCartLines(), catalog),
    [cartTick, catalog],
  );

  const visible = useMemo(
    () => (filter === "all" ? catalog : catalog.filter((b) => b.category === filter)),
    [filter, catalog],
  );

  const onAdd = (book: Book) => {
    addToCart(book.id);
    setCartTick((n) => n + 1);
    toast.success(`Added “${book.title}” to cart`);
    setCartOpen(true);
  };

  const checkout = async () => {
    if (!cartItems.length) {
      toast.error("Your cart is empty.");
      return;
    }
    if (!isStripeConfigured()) {
      toast.error("Card checkout is not connected yet. Email support@defentra.ai to order.");
      return;
    }
    setCheckingOut(true);
    try {
      const origin = window.location.origin;
      const result = await createBooksCheckoutSession({
        data: {
          items: cartItems.map((i) => ({ bookId: i.book.id, qty: i.qty })),
          environment: getStripeEnvironment(),
          successUrl: `${origin}/books/success?session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl: `${origin}/books?cancelled=1`,
        },
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      window.location.assign(result.url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Checkout failed");
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden border-b-2 border-[var(--toon-ink)]">
          <div
            className="pointer-events-none absolute inset-0 opacity-90"
            style={{
              background:
                "radial-gradient(ellipse 80% 60% at 10% 0%, color-mix(in oklab, var(--primary) 22%, transparent), transparent 55%), radial-gradient(ellipse 70% 50% at 90% 20%, color-mix(in oklab, var(--accent) 18%, transparent), transparent 50%), linear-gradient(180deg, color-mix(in oklab, var(--secondary) 55%, transparent), transparent)",
            }}
          />
          <div className="relative mx-auto flex max-w-7xl flex-col gap-6 px-4 py-12 sm:flex-row sm:items-end sm:justify-between sm:py-16">
            <div className="max-w-2xl">
              <p className="text-sm font-bold text-primary">Francis Osaji · Bookstore</p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
                Books
              </h1>
              <p className="mt-3 rounded-2xl border-2 border-[var(--toon-ink)] bg-card/80 px-4 py-3 text-sm text-foreground">
                All titles are <span className="font-bold">PDF ebooks</span>. No physical shipping —
                once your order is paid, we’ll email you a secure download link (usually within 24 hours).
              </p>
            </div>
            <CartButton count={cartCount} open={cartOpen} onOpenChange={setCartOpen}>
              <CartPanel
                items={cartItems}
                totalCents={totalCents}
                checkingOut={checkingOut}
                onQty={(id, qty) => {
                  setCartQty(id, qty);
                  setCartTick((n) => n + 1);
                }}
                onRemove={(id) => {
                  removeFromCart(id);
                  setCartTick((n) => n + 1);
                }}
                onClear={() => {
                  clearCart();
                  setCartTick((n) => n + 1);
                }}
                onCheckout={checkout}
              />
            </CartButton>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", "All titles"],
                ["ai", BOOK_CATEGORY_LABEL.ai],
                ["cybersecurity", BOOK_CATEGORY_LABEL.cybersecurity],
                ["leadership", BOOK_CATEGORY_LABEL.leadership],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full border-2 border-[var(--toon-ink)] px-4 py-2 text-sm font-semibold transition-colors ${
                  filter === key
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-foreground hover:bg-secondary"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {catalogLoading ? (
            <p className="mt-10 text-center text-sm text-muted-foreground">Loading bookshelf…</p>
          ) : (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((book) => (
                <BookCard key={book.id} book={book} onAdd={() => onAdd(book)} />
              ))}
              {visible.length === 0 && (
                <p className="col-span-full text-center text-sm text-muted-foreground">
                  No books in this category yet.
                </p>
              )}
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function CartButton({
  count,
  open,
  onOpenChange,
  children,
}: {
  count: number;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="toon-btn relative inline-flex items-center gap-2 bg-primary px-4 py-3 text-sm text-primary-foreground"
        >
          <ShoppingCart className="h-4 w-4" />
          Cart
          {count > 0 && (
            <span className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-[var(--toon-ink)] bg-accent px-1 text-xs font-bold text-accent-foreground">
              {count}
            </span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col p-0 sm:max-w-md">
        {children}
      </SheetContent>
    </Sheet>
  );
}

function CartPanel({
  items,
  totalCents,
  checkingOut,
  onQty,
  onRemove,
  onClear,
  onCheckout,
}: {
  items: ReturnType<typeof resolveCart>["items"];
  totalCents: number;
  checkingOut: boolean;
  onQty: (bookId: string, qty: number) => void;
  onRemove: (bookId: string) => void;
  onClear: () => void;
  onCheckout: () => void;
}) {
  return (
    <>
      <SheetHeader className="border-b-2 border-[var(--toon-ink)] px-5 py-4 text-left">
        <SheetTitle className="flex items-center gap-2 font-display">
          <ShoppingCart className="h-5 w-5" /> Your cart
        </SheetTitle>
      </SheetHeader>
      <div className="flex-1 overflow-y-auto p-4">
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center text-muted-foreground">
            <BookOpen className="h-10 w-10 opacity-50" />
            <p className="text-sm font-semibold">Your shelf cart is empty.</p>
            <p className="text-xs">Add a title from the bookshelf to get started.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map(({ book, qty, lineCents }) => (
              <li
                key={book.id}
                className="rounded-2xl border-2 border-[var(--toon-ink)] bg-card p-3"
              >
                <div className="flex gap-3">
                  <MiniCover book={book} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-foreground">{book.title}</p>
                    <p className="text-xs text-muted-foreground">{formatBookPrice(book.priceCents)} each</p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[var(--toon-ink)] bg-secondary"
                        onClick={() => onQty(book.id, qty - 1)}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{qty}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[var(--toon-ink)] bg-secondary"
                        onClick={() => onQty(book.id, qty + 1)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove"
                        className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground hover:text-destructive"
                        onClick={() => onRemove(book.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm font-bold text-foreground">{formatBookPrice(lineCents)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="border-t-2 border-[var(--toon-ink)] p-4">
        <div className="mb-3 flex items-center justify-between text-sm">
          <span className="font-semibold text-muted-foreground">Total</span>
          <span className="font-display text-xl font-bold text-foreground">
            {formatBookPrice(totalCents)}
          </span>
        </div>
        <button
          type="button"
          disabled={!items.length || checkingOut}
          onClick={onCheckout}
          className="toon-btn w-full bg-primary py-3 text-primary-foreground disabled:opacity-50"
        >
          {checkingOut ? "Opening checkout…" : "Buy now — Stripe checkout"}
        </button>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="mt-2 flex w-full items-center justify-center gap-1 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" /> Clear cart
          </button>
        )}
        <p className="mt-2 text-center text-[11px] leading-relaxed text-muted-foreground">
          PDF ebooks · Secure card payment · Download link emailed after payment is received
        </p>
      </div>
    </>
  );
}

function bookShareUrl(book: Book): string {
  return `${SITE_ORIGIN}/books?book=${encodeURIComponent(book.slug || book.id)}`;
}

function bookShareText(book: Book): string {
  return `${book.title} by ${book.author} — PDF ebook on Defentra`;
}

function BookCard({ book, onAdd }: { book: Book; onAdd: () => void }) {
  return (
    <article
      id={`book-${book.slug || book.id}`}
      className="group flex flex-col overflow-hidden rounded-3xl border-2 border-[var(--toon-ink)] bg-card shadow-[4px_4px_0_var(--toon-ink)] transition-transform hover:-translate-y-0.5"
    >
      <div className="relative flex gap-4 border-b-2 border-[var(--toon-ink)] bg-secondary/40 p-4">
        <BookCover book={book} />
        <div className="min-w-0 flex-1 self-center">
          <p className="text-[10px] font-bold uppercase tracking-wide text-primary">
            {BOOK_CATEGORY_LABEL[book.category]}
          </p>
          <h2 className="mt-1 font-display text-lg font-bold leading-snug text-foreground">
            {book.title}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{book.subtitle}</p>
          <p className="mt-1.5 text-xs font-semibold text-foreground">{book.author}</p>
          <Link
            to="/francis-osaji"
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
          >
            <UserRound className="h-3.5 w-3.5" aria-hidden />
            About author
          </Link>
          {book.featured && (
            <span className="mt-2 inline-block rounded-full bg-accent/30 px-2 py-0.5 text-[10px] font-bold text-accent-foreground">
              Featured
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-sm leading-relaxed text-muted-foreground">{book.blurb}</p>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {book.topics.map((t) => (
            <li
              key={t}
              className="rounded-full border border-border bg-secondary/60 px-2 py-0.5 text-[10px] font-semibold text-foreground"
            >
              {t}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div>
            <p className="font-display text-2xl font-bold text-foreground">
              {formatBookPrice(book.priceCents)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              PDF ebook
              {book.pages > 0 ? ` · ${book.pages} pages` : ""}
              {book.year ? ` · ${book.year}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onAdd}
            className="toon-btn inline-flex items-center gap-1.5 bg-primary px-3 py-2.5 text-sm text-primary-foreground"
          >
            <ShoppingCart className="h-4 w-4" /> Add
          </button>
        </div>
        <BookShareBar book={book} />
      </div>
    </article>
  );
}

function BookShareBar({ book }: { book: Book }) {
  const [copied, setCopied] = useState(false);
  const url = bookShareUrl(book);
  const text = bookShareText(book);

  const openShare = (href: string) => {
    window.open(href, "_blank", "noopener,noreferrer,width=640,height=720");
  };

  const copyForInstagram = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied — paste it in Instagram");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  const nativeShare = async () => {
    if (!navigator.share) {
      await copyForInstagram();
      return;
    }
    try {
      await navigator.share({ title: book.title, text, url });
    } catch {
      /* user cancelled */
    }
  };

  const btn =
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border-2 border-[var(--toon-ink)] bg-secondary/70 px-2.5 text-[11px] font-bold text-foreground transition-colors hover:bg-secondary";

  return (
    <div className="mt-4 border-t border-border pt-3">
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        <Share2 className="h-3.5 w-3.5" /> Share this book
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={btn}
          aria-label="Share on Facebook"
          onClick={() =>
            openShare(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`)
          }
        >
          <BrandFacebook /> Facebook
        </button>
        <button
          type="button"
          className={btn}
          aria-label="Share on LinkedIn"
          onClick={() =>
            openShare(
              `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
            )
          }
        >
          <BrandLinkedIn /> LinkedIn
        </button>
        <button
          type="button"
          className={btn}
          aria-label="Share on X"
          onClick={() =>
            openShare(
              `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
            )
          }
        >
          <BrandX /> X
        </button>
        <button type="button" className={btn} aria-label="Copy link for Instagram" onClick={copyForInstagram}>
          {copied ? <Check className="h-3.5 w-3.5" /> : <BrandInstagram />}
          {copied ? "Copied" : "Instagram"}
        </button>
        <button type="button" className={btn} aria-label="Copy book link" onClick={copyForInstagram}>
          <Link2 className="h-3.5 w-3.5" /> Link
        </button>
        {"share" in navigator && (
          <button type="button" className={btn} aria-label="More share options" onClick={nativeShare}>
            <Share2 className="h-3.5 w-3.5" /> More
          </button>
        )}
      </div>
      <p className="mt-2 text-[10px] text-muted-foreground">
        Instagram has no web share popup — we copy the book link so you can paste it in a post or story.
      </p>
    </div>
  );
}

function BrandFacebook() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden fill="currentColor">
      <path d="M14 8h2V5h-2c-2.2 0-4 1.8-4 4v2H8v3h2v7h3v-7h2.2l.8-3H13V9c0-.6.4-1 1-1z" />
    </svg>
  );
}

function BrandLinkedIn() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden fill="currentColor">
      <path d="M6.5 9.5H4V20h2.5V9.5zM5.2 4A1.5 1.5 0 1 0 5.2 7a1.5 1.5 0 0 0 0-3zM20 20h-2.5v-5.4c0-1.5-.5-2.5-1.8-2.5-1 0-1.5.7-1.8 1.3-.1.2-.1.6-.1.9V20H11V9.5h2.4v1.4c.4-.7 1.3-1.7 3.2-1.7 2.3 0 4 1.5 4 4.8V20z" />
    </svg>
  );
}

function BrandX() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden fill="currentColor">
      <path d="M17.5 3h2.7l-5.9 6.7L22 21h-5.7l-4.5-5.9L6.5 21H3.8l6.3-7.2L2 3h5.8l4 5.4L17.5 3zm-1 16.2h1.5L7.6 4.7H6L16.5 19.2z" />
    </svg>
  );
}

function BrandInstagram() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function BookCover({ book }: { book: Book }) {
  if (book.coverImageUrl) {
    return (
      <img
        src={book.coverImageUrl}
        alt=""
        className="h-44 w-[7.25rem] shrink-0 rounded-md border-2 border-[var(--toon-ink)] object-cover shadow-[3px_3px_0_rgba(0,0,0,0.25)] transition-transform group-hover:rotate-[-2deg]"
      />
    );
  }
  return (
    <div
      className="relative h-40 w-[6.5rem] shrink-0 overflow-hidden rounded-r-md rounded-l-sm border-2 border-[var(--toon-ink)] shadow-[3px_3px_0_rgba(0,0,0,0.25)] transition-transform group-hover:rotate-[-2deg]"
      style={{
        background: `linear-gradient(145deg, ${book.cover.from}, ${book.cover.to})`,
        color: book.cover.ink,
      }}
      aria-hidden
    >
      <div className="absolute inset-y-0 left-0 w-2 bg-black/25" />
      <div className="flex h-full flex-col justify-between p-2.5 pl-3.5">
        <p className="text-[9px] font-bold uppercase tracking-wider opacity-80">Defentra</p>
        <div>
          <p className="font-display text-[13px] font-bold leading-tight">{book.title}</p>
          <p className="mt-1 text-[8px] opacity-80">Osaji</p>
        </div>
      </div>
    </div>
  );
}

function MiniCover({ book }: { book: Book }) {
  if (book.coverImageUrl) {
    return (
      <img
        src={book.coverImageUrl}
        alt=""
        className="h-14 w-10 shrink-0 rounded-sm border border-[var(--toon-ink)] object-cover"
      />
    );
  }
  return (
    <div
      className="h-14 w-10 shrink-0 rounded-sm border border-[var(--toon-ink)]"
      style={{ background: `linear-gradient(145deg, ${book.cover.from}, ${book.cover.to})` }}
      aria-hidden
    />
  );
}
