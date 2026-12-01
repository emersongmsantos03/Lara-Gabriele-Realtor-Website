"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, MessageSquare, ThumbsUp, X } from "lucide-react";
import { COMMENT_MAX, CONTACT_CONSENT, type PublicComment } from "@/lib/admin/comment-types";

const SITE = "pacific";
const REMEMBER = "pfr-commenter";

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });

const count = (list: PublicComment[]) => list.reduce((n, c) => n + 1 + c.replies.length, 0);

/** Comments under a blog post: approved comments, 👍, replies and the comment form. */
export default function Comments({ slug, initial }: { slug: string; initial: PublicComment[] }) {
  const [comments, setComments] = useState(initial);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const total = count(comments);

  async function like(id: string) {
    const flip = (list: PublicComment[]): PublicComment[] =>
      list.map((c) =>
        c.id === id ? { ...c, liked: !c.liked, likes: c.likes + (c.liked ? -1 : 1) } : { ...c, replies: flip(c.replies) },
      );
    setComments(flip); // optimistic
    try {
      const res = await fetch(`/api/comments/${id}/like`, { method: "POST" });
      if (!res.ok) throw new Error();
      const { likes, liked } = (await res.json()) as { likes: number; liked: boolean };
      const set = (list: PublicComment[]): PublicComment[] =>
        list.map((c) => (c.id === id ? { ...c, likes, liked } : { ...c, replies: set(c.replies) }));
      setComments(set);
    } catch {
      setComments(flip); // undo
    }
  }

  return (
    <section aria-labelledby="comments-title" className="mt-12 pt-8 border-t border-line">
      <h2 id="comments-title" className="font-display text-2xl md:text-[28px] text-ink">
        Comments{total > 0 && <span className="ml-2 font-body text-base text-ink-soft">({total})</span>}
      </h2>
      <p className="mt-2 text-base leading-[1.6] text-ink-body">Have a question about this topic? Ask below. Lara reads and answers every comment.</p>

      {comments.length > 0 && (
        <ol className="mt-8 space-y-7">
          {comments.map((c) => (
            <li key={c.id}>
              <CommentItem c={c} onLike={like} onReply={() => setReplyTo(replyTo === c.id ? null : c.id)} replying={replyTo === c.id} />
              {(c.replies.length > 0 || replyTo === c.id) && (
                <div className="mt-5 ml-4 sm:ml-12 pl-4 border-l-2 border-line space-y-5">
                  {c.replies.map((r) => (
                    <CommentItem key={r.id} c={r} onLike={like} />
                  ))}
                  {replyTo === c.id && <CommentForm slug={slug} parentId={c.id} parentName={c.name} onCancel={() => setReplyTo(null)} />}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      <div className="mt-10 rounded-3xl bg-cream-deep/60 border border-line p-5 sm:p-7">
        <h3 className="font-display text-xl md:text-[22px] text-ink">{comments.length ? "Join the conversation" : "Be the first to comment"}</h3>
        <CommentForm slug={slug} />
      </div>
    </section>
  );
}

function CommentItem({ c, onLike, onReply, replying }: { c: PublicComment; onLike: (id: string) => void; onReply?: () => void; replying?: boolean }) {
  return (
    <article className="flex gap-3 sm:gap-4">
      {c.isAdmin ? (
        <Image src="/images/lara-headshot.jpg" alt="" width={44} height={44} className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 rounded-full object-cover" />
      ) : (
        <span aria-hidden className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 rounded-full bg-ink text-cream font-semibold flex items-center justify-center uppercase">
          {c.name.charAt(0)}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-ink">{c.name}</span>
          {c.isAdmin && <span className="rounded-full bg-ink text-cream px-2.5 py-0.5 text-xs font-medium">REALTOR® · Author</span>}
          <time dateTime={c.createdAt} className="text-[13px] sm:text-sm text-ink-soft">
            {date(c.createdAt)}
          </time>
        </p>
        <p className="mt-1.5 text-base leading-[1.6] text-ink-body whitespace-pre-line break-words">{c.body}</p>
        <div className="mt-1 flex items-center gap-1 -ml-2.5">
          <button
            type="button"
            onClick={() => onLike(c.id)}
            aria-pressed={c.liked}
            aria-label={`${c.liked ? "Remove your like" : "Like this comment"} (${c.likes})`}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-2.5 text-sm transition-colors ${
              c.liked ? "text-ink font-semibold" : "text-ink-soft hover:text-ink"
            }`}
          >
            <ThumbsUp size={16} className={c.liked ? "fill-gold-light text-ink" : ""} />
            <span className="tabular-nums">{c.likes > 0 ? c.likes : "Like"}</span>
          </button>
          {onReply && (
            <button
              type="button"
              onClick={onReply}
              aria-expanded={replying}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2.5 text-sm text-ink-soft hover:text-ink"
            >
              <MessageSquare size={16} /> Reply
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

type Saved = { name: string; email: string };
type SendState = { kind: "idle" | "sending" | "done" } | { kind: "error"; message: string };

/**
 * Step 1 (inline): just the comment. Step 2 (pop-up, after "Post"): name, email,
 * optional phone and call/text consent. Name and email are remembered on this device.
 */
function CommentForm({ slug, parentId, parentName, onCancel }: { slug: string; parentId?: string; parentName?: string; onCancel?: () => void }) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const [body, setBody] = useState("");
  const [phone, setPhone] = useState("");
  const [state, setState] = useState<SendState>({ kind: "idle" });
  const ready = body.trim().length >= 2;
  const noun = parentId ? "reply" : "comment";

  function openDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setState({ kind: "idle" });
    try {
      const s = JSON.parse(localStorage.getItem(REMEMBER) || "null") as Saved | null;
      if (s?.name && nameRef.current && !nameRef.current.value) nameRef.current.value = s.name;
      if (s?.email && emailRef.current && !emailRef.current.value) emailRef.current.value = s.email;
    } catch {}
    dialogRef.current?.showModal();
    // Start where there's something to type.
    (nameRef.current?.value ? emailRef.current?.value ? null : emailRef.current : nameRef.current)?.focus();
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const name = String(d.get("name") ?? "").trim();
    const email = String(d.get("email") ?? "").trim();
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          site: SITE,
          slug,
          parentId,
          name,
          email,
          phone: String(d.get("phone") ?? "").trim(),
          contactOk: d.get("contactOk") === "on",
          body,
          company: String(d.get("company") ?? ""),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Couldn't post your comment. Please try again.");
      try {
        localStorage.setItem(REMEMBER, JSON.stringify({ name, email }));
      } catch {}
      dialogRef.current?.close();
      setState({ kind: "done" });
    } catch (err) {
      setState({ kind: "error", message: (err as Error).message });
    }
  }

  if (state.kind === "done") {
    return (
      <div role="status" className="mt-4 flex items-start gap-3 rounded-2xl bg-cream px-5 py-4 text-ink">
        <span className="h-8 w-8 shrink-0 rounded-full bg-sea text-cream flex items-center justify-center">
          <Check size={17} />
        </span>
        <p className="leading-[1.6]">
          Thanks! Your {noun} will appear here once Lara has reviewed it.
          {onCancel && (
            <button type="button" onClick={onCancel} className="ml-2 underline underline-offset-4 decoration-gold">
              Close
            </button>
          )}
        </p>
      </div>
    );
  }

  const input =
    "mt-1.5 block w-full h-12 rounded-xl border border-ink/25 bg-white px-4 text-base text-ink placeholder:text-ink-soft/80 outline-none focus:border-ink focus-visible:ring-2 focus-visible:ring-gold/40";
  const privacy = (
    <Link href="/privacy" className="underline decoration-gold underline-offset-4 hover:text-ink">
      Privacy Policy
    </Link>
  );

  return (
    <>
      <form onSubmit={openDetails} className="mt-4" aria-label={parentId ? `Reply to ${parentName}` : "Write a comment"}>
        {parentName && <p className="mb-2 text-sm text-ink-soft">Replying to {parentName}</p>}
        <label className="block">
          <span className="text-sm font-medium text-ink">{parentId ? "Your reply" : "Your comment or question"}</span>
          <textarea
            name="body"
            required
            minLength={2}
            maxLength={COMMENT_MAX}
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={parentId ? `Write your reply to ${parentName}…` : "Write your comment or question…"}
            className={`${input} h-auto min-h-28 py-3 leading-[1.6]`}
          />
        </label>
        <div className="mt-3 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-[13px] sm:text-sm text-ink-soft">Comments appear after Lara reviews them. {privacy}</p>
          <div className="flex gap-2 shrink-0">
            {onCancel && (
              <button type="button" onClick={onCancel} className="h-12 rounded-full px-5 text-sm font-medium text-ink border border-ink/25 hover:border-ink">
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={!ready}
              className="h-12 flex-1 sm:flex-none rounded-full bg-ink px-6 text-sm font-medium text-cream transition-colors hover:bg-gold disabled:opacity-50 disabled:hover:bg-ink disabled:cursor-not-allowed"
            >
              {parentId ? "Post reply" : "Post comment"}
            </button>
          </div>
        </div>
      </form>

      <dialog
        ref={dialogRef}
        aria-labelledby={`${id}-title`}
        className="m-auto w-[calc(100%-2rem)] max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-cream p-0 text-ink shadow-2xl backdrop:bg-ink/60"
      >
        <form onSubmit={submit} className="grid gap-4 p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <h2 id={`${id}-title`} className="font-display text-[22px] leading-tight text-ink">
              Almost there
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => dialogRef.current?.close()}
              className="-mr-2 -mt-1 h-11 w-11 shrink-0 rounded-full text-ink-soft hover:bg-cream-deep hover:text-ink flex items-center justify-center"
            >
              <X size={20} />
            </button>
          </div>
          <p className="-mt-2 text-base leading-[1.6] text-ink-body">Tell us who you are so Lara can reply. Your email and phone are never shown.</p>
          <p className="rounded-xl bg-cream-deep/80 px-4 py-3 text-sm leading-[1.6] text-ink-body whitespace-pre-line break-words line-clamp-3">{body}</p>

          {/* Hidden from people; bots fill it in. */}
          <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
          <label className="block">
            <span className="text-sm font-medium text-ink">Name</span>
            <input name="name" required maxLength={80} autoComplete="name" ref={nameRef} className={input} />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink">
              Email <span className="font-normal text-ink-soft">(not published)</span>
            </span>
            <input name="email" type="email" required maxLength={254} autoComplete="email" ref={emailRef} className={input} />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-ink">
              Phone <span className="font-normal text-ink-soft">(optional, not published)</span>
            </span>
            <input
              name="phone"
              type="tel"
              inputMode="tel"
              maxLength={30}
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={input}
            />
          </label>
          {phone.trim() && (
            <label htmlFor={`${id}-ok`} className="flex items-start gap-3 text-base leading-[1.5] text-ink-body cursor-pointer">
              <input id={`${id}-ok`} name="contactOk" type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--ink)]" />
              {CONTACT_CONSENT}
            </label>
          )}

          {state.kind === "error" && (
            <p role="alert" className="text-sm text-[#9b3522]">
              {state.message}
            </p>
          )}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
            <button type="button" onClick={() => dialogRef.current?.close()} className="h-12 rounded-full px-5 text-sm font-medium text-ink border border-ink/25 hover:border-ink">
              Back to my {noun}
            </button>
            <button
              type="submit"
              disabled={state.kind === "sending"}
              className="h-12 rounded-full bg-ink px-6 text-sm font-medium text-cream transition-colors hover:bg-gold disabled:opacity-70"
            >
              {state.kind === "sending" ? "Posting…" : parentId ? "Post reply" : "Post comment"}
            </button>
          </div>
          <p className="text-[13px] text-ink-soft">Comments appear after Lara reviews them. {privacy}</p>
        </form>
      </dialog>
    </>
  );
}
