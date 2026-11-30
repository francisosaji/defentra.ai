import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listSupportTickets, updateSupportTicket } from "@/lib/support-tickets.functions";
import { MessageSquare, Mail, ExternalLink, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/tickets")({
  head: () => ({ meta: [{ title: "Support Tickets — Defentra Admin" }] }),
  component: TicketsPage,
});

type Msg = { role: "user" | "assistant"; content: string };
type Ticket = {
  id: string;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  transcript: Msg[];
  status: "open" | "in_progress" | "resolved" | "closed";
  user_id: string | null;
  page_url: string | null;
  admin_notes: string | null;
  created_at: string;
};

const STATUS_COLORS: Record<string, string> = {
  open: "bg-amber-500/15 text-amber-500 border-amber-500/30",
  in_progress: "bg-blue-500/15 text-blue-500 border-blue-500/30",
  resolved: "bg-green-500/15 text-green-500 border-green-500/30",
  closed: "bg-muted text-muted-foreground border-border",
};

function TicketsPage() {
  const list = useServerFn(listSupportTickets);
  const update = useServerFn(updateSupportTicket);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await list({ data: { status: filter } });
      setTickets(res.tickets as unknown as Ticket[]);
    } catch (e: any) {
      toast.error(e?.message || "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filter]);

  const setStatus = async (id: string, status: Ticket["status"]) => {
    try {
      await update({ data: { id, status } });
      toast.success(`Marked ${status.replace("_", " ")}`);
      load();
    } catch (e: any) {
      toast.error(e?.message || "Update failed");
    }
  };

  return (
    <div className="space-y-4 font-mono">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold"><MessageSquare className="h-5 w-5 text-primary" /> Support Tickets</h1>
          <p className="text-xs text-muted-foreground">Level 3 escalations from the AI chat widget.</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
        >
          <option value="all">All</option>
          <option value="open">Open</option>
          <option value="in_progress">In progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {loading ? (
        <div className="text-sm text-muted-foreground">Loading tickets…</div>
      ) : tickets.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No tickets {filter !== "all" ? `with status "${filter}"` : "yet"}.
        </div>
      ) : (
        <div className="space-y-2">
          {tickets.map((t) => {
            const isOpen = expanded === t.id;
            return (
              <div key={t.id} className="rounded-md border border-border bg-card">
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : t.id)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/30"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {isOpen ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">
                        {t.subject || t.message.slice(0, 80)}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {t.name} · {t.email} · {new Date(t.created_at).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] uppercase ${STATUS_COLORS[t.status]}`}>
                    {t.status.replace("_", " ")}
                  </span>
                </button>

                {isOpen && (
                  <div className="space-y-4 border-t border-border p-4 text-sm">
                    <div>
                      <div className="mb-1 text-xs uppercase text-muted-foreground">Message</div>
                      <p className="whitespace-pre-wrap rounded-md bg-muted/30 p-3">{t.message}</p>
                    </div>

                    {t.page_url && (
                      <div className="text-xs">
                        <span className="text-muted-foreground">Submitted from: </span>
                        <a href={t.page_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                          {t.page_url} <ExternalLink className="inline h-3 w-3" />
                        </a>
                      </div>
                    )}

                    {t.transcript && t.transcript.length > 0 && (
                      <div>
                        <div className="mb-1 text-xs uppercase text-muted-foreground">AI chat transcript</div>
                        <div className="max-h-72 space-y-2 overflow-y-auto rounded-md border border-border bg-background p-3">
                          {t.transcript.map((m, i) => (
                            <div key={i} className={`text-xs ${m.role === "user" ? "text-foreground" : "text-muted-foreground"}`}>
                              <span className="font-semibold">{m.role === "user" ? "User" : "AI"}:</span>{" "}
                              <span className="whitespace-pre-wrap">{m.content}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`mailto:${t.email}?subject=${encodeURIComponent("Re: " + (t.subject || "Your Defentra support request"))}`}
                        className="flex items-center gap-1 rounded-md border border-border bg-primary/10 px-3 py-1.5 text-xs text-primary hover:bg-primary/20"
                      >
                        <Mail className="h-3 w-3" /> Reply by email
                      </a>
                      {(["in_progress", "resolved", "closed"] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setStatus(t.id, s)}
                          disabled={t.status === s}
                          className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-40"
                        >
                          Mark {s.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
