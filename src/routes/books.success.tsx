import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { clearCart } from "@/lib/books-cart";
import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/books/success")({
  head: () =>
    pageHead({
      title: "Order confirmed — Defentra Books",
      description: "Thank you for your book purchase from Francis Osaji / Defentra.",
      path: "/books/success",
    }),
  component: BooksSuccessPage,
});

function BooksSuccessPage() {
  useEffect(() => {
    clearCart();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-lg rounded-3xl border-2 border-[var(--toon-ink)] bg-card p-8 text-center shadow-[6px_6px_0_var(--toon-ink)]">
          <CheckCircle2 className="mx-auto h-12 w-12 text-accent" />
          <h1 className="mt-4 font-display text-3xl font-bold text-foreground">Order confirmed</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Thanks for your PDF ebook order. Stripe will send your payment receipt. After we confirm
            payment, we’ll email a download link to the address you used at checkout (usually within
            24 hours). Questions?{" "}
            <a className="font-semibold text-primary hover:underline" href="mailto:support@defentra.ai">
              support@defentra.ai
            </a>
            .
          </p>
          <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link to="/books" className="toon-btn bg-primary px-5 py-3 text-primary-foreground">
              Back to bookshelf
            </Link>
            <Link
              to="/"
              className="rounded-2xl border-2 border-[var(--toon-ink)] px-5 py-3 text-sm font-semibold hover:bg-secondary"
            >
              Home
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
