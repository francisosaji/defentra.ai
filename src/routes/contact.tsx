import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { toast } from "sonner";

import { pageHead } from "@/lib/site-meta";

export const Route = createFileRoute("/contact")({
  head: () =>
    pageHead({
      title: "Contact — Defentra",
      description: "Get in touch with the Defentra team.",
      path: "/contact",
    }),
  component: ContactPage,
});

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  message: z.string().trim().min(10).max(2000),
});

function ContactPage() {
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = schema.safeParse({
      name: fd.get("name"),
      email: fd.get("email"),
      message: fd.get("message"),
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setSubmitting(true);
    setTimeout(() => {
      toast.success("Thanks — we'll be in touch soon.");
      (e.target as HTMLFormElement).reset();
      setSubmitting(false);
    }, 600);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b border-border">
          <div className="mx-auto max-w-3xl px-4 py-10 sm:py-20">
            <p className="font-mono text-sm text-primary">// contact</p>
            <h1 className="mt-2 font-display text-3xl font-bold text-foreground sm:text-4xl">Talk to us</h1>
            <p className="mt-4 text-muted-foreground">Questions about Defentra, enterprise pricing, or partnership? Drop us a line.</p>
            <p className="mt-2 font-mono text-sm text-primary">Phone: (+1)-317-389-3134</p>
          </div>
        </section>
        <section>
          <div className="mx-auto max-w-3xl px-4 py-12">
            <form onSubmit={onSubmit} className="space-y-5 rounded-lg border border-border bg-card p-6">
              <div>
                <label className="mb-1 block font-mono text-xs uppercase tracking-wide text-muted-foreground">Name</label>
                <input name="name" required maxLength={100} className="w-full min-h-11 rounded-md border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary" />
              </div>
              <div>
                <label className="mb-1 block font-mono text-xs uppercase tracking-wide text-muted-foreground">Email</label>
                <input name="email" type="email" required maxLength={255} className="w-full min-h-11 rounded-md border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary" />
              </div>
              <div>
                <label className="mb-1 block font-mono text-xs uppercase tracking-wide text-muted-foreground">Message</label>
                <textarea name="message" required rows={6} maxLength={2000} className="w-full rounded-md border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary" />
              </div>
              <button disabled={submitting} type="submit" className="min-h-11 w-full rounded-md bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 sm:w-auto">
                {submitting ? "Sending…" : "Send message"}
              </button>
            </form>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
