"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CornerDownRight, EyeOff, MessageSquareReply, Phone, PhoneOff, ThumbsUp, Trash2, Undo2, UserRound } from "lucide-react";
import { alertDialog, confirmDialog } from "./DialogHost";
import type { AdminComment, CommentStatus } from "@/lib/admin/comment-types";
import { SITES } from "@/lib/admin/sites";

const TABS: { id: CommentStatus; label: string; empty: string }[] = [
  { id: "pending", label: "Waiting for approval", empty: "Nothing waiting. New comments show up here first." },
  { id: "approved", label: "Published", empty: "No published comments yet." },
  { id: "rejected", label: "Hidden", empty: "No hidden comments." },
];

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });

export default function CommentsManager({ initial }: { initial: AdminComment[] }) {
  const router = useRouter();
  const [comments, setComments] = useState(initial);
  const [tab, setTab] = useState<CommentStatus>(initial.some((c) => c.status === "pending") || !initial.length ? "pending" : "approved");
  const [answering, setAnswering] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const shown = comments.filter((c) => c.status === tab);
  const put = (c: AdminComment) => setComments((list) => list.map((x) => (x.id === c.id ? c : x)));

  async function call(id: string, url: string, init: RequestInit, failTitle: string) {
    setBusy(id);
    try {
      const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Please check your connection and try again.");
      router.refresh(); // updates the counter in the menu
      return data;
    } catch (e) {
      await alertDialog({ title: failTitle, message: (e as Error).message });
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function setStatus(c: AdminComment, status: CommentStatus) {
    const data = await call(c.id, `/api/admin/comments/${c.id}`, { method: "PATCH", body: JSON.stringify({ status }) }, "Couldn't update the comment");
    if (data?.comment) put(data.comment);
  }

  async function sendAnswer(c: AdminComment) {
    const data = await call(c.id, `/api/admin/comments/${c.id}/reply`, { method: "POST", body: JSON.stringify({ body: answer }) }, "Couldn't post your answer");
    if (data?.comment) {
      put(data.comment);
      setAnswering(null);
      setAnswer("");
    }
  }

  async function remove(c: AdminComment) {
    const ok = await confirmDialog({
      title: "Delete this comment for good?",
      message: <p>The comment from <b className="text-[var(--a-text)]">{c.name}</b> and any answers to it will be deleted. Their lead stays in Leads.</p>,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    const data = await call(c.id, `/api/admin/comments/${c.id}`, { method: "DELETE" }, "Couldn't delete it");
    if (data) setComments((list) => list.filter((x) => x.id !== c.id));
  }

  async function removeAnswer(c: AdminComment, replyId: string) {
    const ok = await confirmDialog({ title: "Delete your answer?", message: "It disappears from the websites right away.", confirmLabel: "Delete", tone: "danger" });
    if (!ok) return;
    const data = await call(c.id, `/api/admin/comments/${replyId}`, { method: "DELETE" }, "Couldn't delete it");
    if (data) put({ ...c, replies: c.replies.filter((r) => r.id !== replyId) });
  }

  return (
    <div>
      <header>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight">Comments</h1>
        <p className="mt-1 text-[var(--a-muted)] max-w-2xl">
          Comments from all three websites. Nothing shows on a website until you approve it. Answering a comment publishes it with your answer. Everyone who
          comments is also saved in <Link href="/admin/leads" className="underline underline-offset-2">Leads</Link>.
        </p>
      </header>

      <div className="mt-6 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="inline-flex gap-1 rounded-xl bg-white border border-[var(--a-line)] p-1">
          {TABS.map((t) => {
            const n = comments.filter((c) => c.status === t.id).length;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 rounded-lg px-3 h-9 text-sm font-medium whitespace-nowrap ${
                  tab === t.id ? "bg-[var(--a-navy)] text-white" : "text-[var(--a-muted)] hover:text-[var(--a-text)] hover:bg-[var(--a-hover)]"
                }`}
              >
                {t.label}
                <span className={`text-xs tabular-nums ${tab === t.id ? "text-white/70" : t.id === "pending" && n ? "text-[var(--a-accent)] font-semibold" : "text-[var(--a-faint)]"}`}>{n}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {shown.length === 0 && <p className="a-card py-14 px-6 text-center text-[var(--a-muted)]">{TABS.find((t) => t.id === tab)!.empty}</p>}
        {shown.map((c) => {
          const site = SITES[c.site];
          return (
            <article key={c.id} className={`a-card p-4 sm:p-5 ${busy === c.id ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-semibold">{c.name}</span>
                <span className="inline-flex items-center gap-1.5 text-xs text-[var(--a-muted)]">
                  <span className="h-2 w-2 rounded-full" style={{ background: site.color }} />
                  {site.short}
                </span>
                <span className="text-xs text-[var(--a-faint)]">{when(c.createdAt)}</span>
                {c.likes > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--a-muted)]">
                    <ThumbsUp size={12} /> {c.likes}
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                {c.email && (
                  <a href={`mailto:${c.email}`} className="text-[var(--a-muted)] hover:text-[var(--a-text)] break-all">
                    {c.email}
                  </a>
                )}
                {c.phone &&
                  (c.contactOk ? (
                    <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 text-[var(--a-good)] font-medium">
                      <Phone size={13} /> {c.phone} · OK to call/text
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[var(--a-muted)]" title="They didn't tick “OK to call or text”. Reply by email first.">
                      <PhoneOff size={13} /> {c.phone} · email first
                    </span>
                  ))}
                {c.leadId && (
                  <Link href={`/admin/leads?q=${encodeURIComponent(c.email)}`} className="inline-flex items-center gap-1 text-[var(--a-muted)] hover:text-[var(--a-text)]">
                    <UserRound size={13} /> Lead
                  </Link>
                )}
              </div>

              <p className="mt-2 text-sm text-[var(--a-muted)]">
                On{" "}
                <a href={site.postUrl(c.postSlug)} target="_blank" rel="noreferrer" className="font-medium text-[var(--a-text)] hover:underline">
                  {c.postTitle}
                </a>
              </p>
              {c.parentName && (
                <p className="mt-1 text-sm text-[var(--a-muted)] flex gap-1.5">
                  <CornerDownRight size={15} className="shrink-0 mt-0.5" />
                  <span className="min-w-0">
                    Replying to <b className="font-medium text-[var(--a-text)]">{c.parentName}</b>: <span className="italic line-clamp-1">&ldquo;{c.parentBody}&rdquo;</span>
                  </span>
                </p>
              )}

              <p className="mt-3 whitespace-pre-line break-words text-[15px] leading-relaxed">{c.body}</p>

              {c.replies.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {c.replies.map((r) => (
                    <li key={r.id} className="rounded-lg bg-[var(--a-hover)] px-3.5 py-2.5 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium">Your answer · <span className="font-normal text-[var(--a-faint)]">{when(r.createdAt)}{r.by ? ` · by ${r.by}` : ""}</span></span>
                        <button className="text-[var(--a-faint)] hover:text-[var(--a-bad)]" aria-label="Delete your answer" onClick={() => removeAnswer(c, r.id)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <p className="mt-1 whitespace-pre-line break-words">{r.body}</p>
                    </li>
                  ))}
                </ul>
              )}

              {answering === c.id ? (
                <div className="mt-4">
                  <label className="block text-sm font-medium mb-1.5" htmlFor={`answer-${c.id}`}>
                    Your answer (shown as {"Lara Gabriele, REALTOR®"})
                  </label>
                  <textarea
                    id={`answer-${c.id}`}
                    className="a-input min-h-28 py-2.5"
                    maxLength={3000}
                    autoFocus
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    <button className="a-btn a-btn-ghost h-9" onClick={() => (setAnswering(null), setAnswer(""))}>
                      Cancel
                    </button>
                    <button className="a-btn a-btn-primary h-9" disabled={busy === c.id || answer.trim().length < 2} onClick={() => sendAnswer(c)}>
                      {c.status === "approved" ? "Publish answer" : "Approve & publish answer"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2">
                  {c.status !== "approved" && (
                    <button className="a-btn a-btn-primary h-9" disabled={busy === c.id} onClick={() => setStatus(c, "approved")}>
                      <Check size={15} /> Approve
                    </button>
                  )}
                  {c.status !== "rejected" && (
                    <button className="a-btn a-btn-ghost h-9" disabled={busy === c.id} onClick={() => (setAnswering(c.id), setAnswer(""))}>
                      <MessageSquareReply size={15} /> Answer
                    </button>
                  )}
                  {c.status === "approved" && (
                    <button className="a-btn a-btn-ghost h-9" disabled={busy === c.id} onClick={() => setStatus(c, "pending")}>
                      <Undo2 size={15} /> Unpublish
                    </button>
                  )}
                  {c.status !== "rejected" && (
                    <button className="a-btn a-btn-ghost h-9" disabled={busy === c.id} onClick={() => setStatus(c, "rejected")}>
                      <EyeOff size={15} /> Hide
                    </button>
                  )}
                  {c.status === "rejected" && (
                    <button className="a-btn a-btn-ghost h-9 text-[var(--a-bad)]" disabled={busy === c.id} onClick={() => remove(c)}>
                      <Trash2 size={15} /> Delete for good
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
