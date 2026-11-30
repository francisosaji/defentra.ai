import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { BookOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteBookstoreBook, listBookstoreBooks, upsertBookstoreBook } from "@/lib/admin.functions";
import { formatBookPrice, slugifyBookId } from "@/lib/books-catalog";

export const Route = createFileRoute("/admin/books")({
  component: AdminBooksPage,
});

type AdminBook = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  author: string;
  category: "ai" | "cybersecurity" | "leadership";
  format: "ebook" | "paperback";
  price_cents: number;
  pages: number;
  year: number;
  blurb: string | null;
  topics: string[] | null;
  cover_from: string;
  cover_to: string;
  cover_ink: string;
  cover_image_url: string | null;
  featured: boolean;
  active: boolean;
  sort_order: number;
};

const empty: Partial<AdminBook> = {
  id: "",
  slug: "",
  title: "",
  subtitle: "",
  author: "Francis Osaji, PhD, MBA, CISM",
  category: "ai",
  format: "ebook",
  price_cents: 1999,
  pages: 120,
  year: new Date().getFullYear(),
  blurb: "",
  topics: [],
  cover_from: "#1a2744",
  cover_to: "#3d5a99",
  cover_ink: "#eef3ff",
  cover_image_url: "",
  featured: false,
  active: true,
  sort_order: 100,
};

function AdminBooksPage() {
  const load = useServerFn(listBookstoreBooks);
  const remove = useServerFn(deleteBookstoreBook);
  const [books, setBooks] = useState<AdminBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<AdminBook> | null>(null);

  const refresh = () => {
    setLoading(true);
    load()
      .then((r) => {
        setBooks((r.books ?? []) as AdminBook[]);
        setLoading(false);
      })
      .catch((e) => {
        toast.error(e?.message ?? "Failed to load books");
        setLoading(false);
      });
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <div>
          <h2 className="font-mono text-sm font-semibold">// books ({books.length})</h2>
          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
            Add titles and set prices — changes show on{" "}
            <a className="text-primary hover:underline" href="/books" target="_blank" rel="noreferrer">
              /books
            </a>
          </p>
        </div>
        <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
          <DialogTrigger asChild>
            <Button size="sm" onClick={() => setEditing({ ...empty })}>
              <Plus className="mr-1 h-4 w-4" /> New book
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                {editing?.id && books.some((b) => b.id === editing.id) ? "Edit book" : "New book"}
              </DialogTitle>
            </DialogHeader>
            {editing && (
              <BookForm
                initial={editing}
                isExisting={!!editing.id && books.some((b) => b.id === editing.id)}
                onSaved={() => {
                  setEditing(null);
                  refresh();
                }}
              />
            )}
          </DialogContent>
        </Dialog>
      </div>

      <div className="p-4">
        {loading ? (
          <div className="py-8 text-center font-mono text-sm text-muted-foreground">Loading…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="border-b border-border text-left font-mono text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Price</th>
                  <th className="py-2 pr-3">Sort</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {books.map((b) => (
                  <tr key={b.id} className="border-b border-border/40">
                    <td className="py-3 pr-3">
                      <div className="font-medium">{b.title}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">{b.id}</div>
                    </td>
                    <td className="py-3 pr-3 font-mono text-xs">{b.category}</td>
                    <td className="py-3 pr-3 font-mono">
                      {formatBookPrice(b.price_cents)}
                      <div className="text-[10px] text-muted-foreground">{b.price_cents}¢</div>
                    </td>
                    <td className="py-3 pr-3 font-mono text-xs">{b.sort_order}</td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-xs ${
                          b.active ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {b.active ? "active" : "hidden"}
                      </span>
                      {b.featured && (
                        <span className="ml-1 rounded-md bg-accent/20 px-2 py-0.5 font-mono text-[10px]">
                          featured
                        </span>
                      )}
                    </td>
                    <td className="py-3">
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="secondary" onClick={() => setEditing(b)}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            if (!confirm(`Delete “${b.title}”? This cannot be undone.`)) return;
                            try {
                              await remove({ data: { id: b.id } });
                              toast.success("Deleted");
                              refresh();
                            } catch (e: any) {
                              toast.error(e?.message ?? "Failed");
                            }
                          }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {books.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center font-mono text-muted-foreground">
                      No books yet. Add your first title.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function BookForm({
  initial,
  isExisting,
  onSaved,
}: {
  initial: Partial<AdminBook>;
  isExisting: boolean;
  onSaved: () => void;
}) {
  const save = useServerFn(upsertBookstoreBook);
  const [v, setV] = useState({
    previous_id: initial.id || undefined,
    id: initial.id ?? "",
    slug: initial.slug ?? "",
    title: initial.title ?? "",
    subtitle: initial.subtitle ?? "",
    author: initial.author ?? "Francis Osaji, PhD, MBA, CISM",
    category: (initial.category ?? "ai") as AdminBook["category"],
    format: (initial.format ?? "ebook") as AdminBook["format"],
    price_cents: initial.price_cents ?? 1999,
    pages: initial.pages ?? 120,
    year: initial.year ?? new Date().getFullYear(),
    blurb: initial.blurb ?? "",
    topics: (initial.topics ?? []).join(", "),
    cover_from: initial.cover_from ?? "#1a2744",
    cover_to: initial.cover_to ?? "#3d5a99",
    cover_ink: initial.cover_ink ?? "#eef3ff",
    cover_image_url: initial.cover_image_url ?? "",
    featured: initial.featured ?? false,
    active: initial.active ?? true,
    sort_order: initial.sort_order ?? 100,
  });
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const id = (v.id || slugifyBookId(v.title)).trim();
          if (!id) {
            toast.error("Id / slug is required");
            return;
          }
          await save({
            data: {
              previous_id: isExisting ? v.previous_id : undefined,
              id,
              slug: (v.slug || id).trim(),
              title: v.title,
              subtitle: v.subtitle || null,
              author: v.author,
              category: v.category,
              format: v.format,
              price_cents: Number(v.price_cents),
              pages: Number(v.pages),
              year: Number(v.year),
              blurb: v.blurb || null,
              topics: v.topics
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean),
              cover_from: v.cover_from,
              cover_to: v.cover_to,
              cover_ink: v.cover_ink,
              cover_image_url: v.cover_image_url || null,
              featured: v.featured,
              active: v.active,
              sort_order: Number(v.sort_order),
            },
          });
          toast.success("Book saved");
          onSaved();
        } catch (err: any) {
          toast.error(err?.message ?? "Failed to save");
        } finally {
          setBusy(false);
        }
      }}
      className="space-y-3"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Title *</Label>
          <Input
            required
            value={v.title}
            onChange={(e) => {
              const title = e.target.value;
              setV((prev) => ({
                ...prev,
                title,
                id: isExisting ? prev.id : slugifyBookId(title),
                slug: isExisting ? prev.slug : slugifyBookId(title),
              }));
            }}
          />
        </div>
        <div>
          <Label>Price (cents) *</Label>
          <Input
            type="number"
            min={0}
            required
            value={v.price_cents}
            onChange={(e) => setV({ ...v, price_cents: e.target.value as any })}
          />
          <p className="mt-1 font-mono text-[10px] text-muted-foreground">
            = {formatBookPrice(Number(v.price_cents) || 0)}
          </p>
        </div>
      </div>

      <div>
        <Label>Subtitle</Label>
        <Input value={v.subtitle} onChange={(e) => setV({ ...v, subtitle: e.target.value })} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Id (slug) *</Label>
          <Input
            required
            value={v.id}
            disabled={isExisting}
            onChange={(e) => setV({ ...v, id: slugifyBookId(e.target.value) })}
          />
          <p className="mt-1 font-mono text-[10px] text-muted-foreground">
            Stable cart / checkout id. Locked after create.
          </p>
        </div>
        <div>
          <Label>Author</Label>
          <Input value={v.author} onChange={(e) => setV({ ...v, author: e.target.value })} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Label>Category</Label>
          <select
            value={v.category}
            onChange={(e) => setV({ ...v, category: e.target.value as AdminBook["category"] })}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="ai">AI</option>
            <option value="cybersecurity">Cybersecurity</option>
            <option value="leadership">Leadership</option>
          </select>
        </div>
        <div>
          <Label>Format</Label>
          <select
            value={v.format}
            onChange={(e) => setV({ ...v, format: e.target.value as AdminBook["format"] })}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="ebook">Ebook</option>
            <option value="paperback">Paperback</option>
          </select>
        </div>
        <div>
          <Label>Sort order</Label>
          <Input
            type="number"
            value={v.sort_order}
            onChange={(e) => setV({ ...v, sort_order: e.target.value as any })}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Label>Pages</Label>
          <Input type="number" min={0} value={v.pages} onChange={(e) => setV({ ...v, pages: e.target.value as any })} />
        </div>
        <div>
          <Label>Year</Label>
          <Input type="number" value={v.year} onChange={(e) => setV({ ...v, year: e.target.value as any })} />
        </div>
        <div className="flex flex-col justify-end gap-2 pb-1">
          <label className="flex items-center gap-2 font-mono text-xs">
            <input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
            Active on /books
          </label>
          <label className="flex items-center gap-2 font-mono text-xs">
            <input
              type="checkbox"
              checked={v.featured}
              onChange={(e) => setV({ ...v, featured: e.target.checked })}
            />
            Featured
          </label>
        </div>
      </div>

      <div>
        <Label>Blurb</Label>
        <Textarea rows={3} value={v.blurb} onChange={(e) => setV({ ...v, blurb: e.target.value })} />
      </div>

      <div>
        <Label>Topics (comma-separated)</Label>
        <Input
          value={v.topics}
          onChange={(e) => setV({ ...v, topics: e.target.value })}
          placeholder="LLM threats, Governance"
        />
      </div>

      <div>
        <Label>Cover image URL</Label>
        <Input
          value={v.cover_image_url}
          onChange={(e) => setV({ ...v, cover_image_url: e.target.value })}
          placeholder="/books/your-cover.jpg"
        />
        <p className="mt-1 font-mono text-[10px] text-muted-foreground">
          Public path or full URL. PDF files stay private — emailed after payment.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Label>Cover from</Label>
          <Input value={v.cover_from} onChange={(e) => setV({ ...v, cover_from: e.target.value })} />
        </div>
        <div>
          <Label>Cover to</Label>
          <Input value={v.cover_to} onChange={(e) => setV({ ...v, cover_to: e.target.value })} />
        </div>
        <div>
          <Label>Cover ink</Label>
          <Input value={v.cover_ink} onChange={(e) => setV({ ...v, cover_ink: e.target.value })} />
        </div>
      </div>

      <DialogFooter>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save book"}
        </Button>
      </DialogFooter>
    </form>
  );
}
