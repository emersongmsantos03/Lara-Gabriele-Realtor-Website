"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Check, Mail } from "lucide-react";

type State = { kind: "idle" | "sending" | "done" } | { kind: "error"; message: string };

/**
 * Inline newsletter signup on the blog pages. Posts to /api/contact as a
 * "subscribe" lead: Lara gets the usual lead email, and when FLODESK_API_KEY is
 * set the address goes straight into Flodesk too.
 */
export default function Newsletter() {
  const id = useId();
  const [state, setState] = useState<State>({ kind: "idle" });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "subscribe",
          intent: "Blog newsletter",
          email: String(data.get("email") ?? "").trim(),
          company: String(data.get("company") ?? ""),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Something went wrong. Please try again.");
      setState({ kind: "done" });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error ? err.message : "Something went wrong. Please try again." });
    }
  }

  return (
    <section className="bg-cream-deep/70 border-y border-line">
      <div className="mx-auto max-w-5xl px-6 lg:px-10 py-10 md:py-12 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:gap-10">
        <div className="flex gap-4">
          <span className="hidden sm:flex h-12 w-12 shrink-0 rounded-xl bg-ink text-gold-light items-center justify-center">
            <Mail size={22} />
          </span>
          <div>
            <h2 className="font-display text-[22px] md:text-2xl leading-tight text-ink">Get local market updates in your inbox</h2>
            <p className="mt-2 text-base leading-[1.6] text-ink-body">New articles, neighborhood news and homes before they hit the big sites. No spam, unsubscribe anytime.{" "}
              <Link href="/privacy" className="underline decoration-gold underline-offset-4">
                Privacy Policy
              </Link>
            </p>
          </div>
        </div>

        {state.kind === "done" ? (
          <p role="status" className="flex items-center gap-3 rounded-2xl bg-cream px-5 py-4 text-ink">
            <span className="h-8 w-8 shrink-0 rounded-full bg-sea text-cream flex items-center justify-center">
              <Check size={17} />
            </span>
            You&rsquo;re on the list. Watch your inbox for the next update.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="w-full">
            <label htmlFor={`${id}-email`} className="sr-only">
              Email address
            </label>
            {/* Hidden from people; bots fill it in. */}
            <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id={`${id}-email`}
                name="email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                aria-invalid={state.kind === "error" || undefined}
                aria-describedby={state.kind === "error" ? `${id}-error` : undefined}
                className="h-12 w-full min-w-0 sm:flex-1 sm:w-auto rounded-full border border-ink/25 bg-cream px-5 text-base text-ink placeholder:text-ink-soft outline-none focus:border-ink focus-visible:ring-2 focus-visible:ring-gold/40"
              />
              <button
                type="submit"
                disabled={state.kind === "sending"}
                className="h-12 shrink-0 rounded-full bg-ink px-6 text-sm font-medium text-cream transition-colors hover:bg-gold disabled:opacity-70"
              >
                {state.kind === "sending" ? "Subscribing…" : "Subscribe"}
              </button>
            </div>
            {state.kind === "error" && (
              <p id={`${id}-error`} role="alert" className="mt-2 px-2 text-sm text-[#9b3522]">
                {state.message}
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
