"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Download, ExternalLink, Mail, MessageCircle, Phone, PhoneOff, Search, Trash2 } from "lucide-react";
import { alertDialog, confirmDialog } from "./DialogHost";
import { LEAD_SOURCE_LABEL, LEAD_STATUS_LABEL, type Lead, type LeadSource, type LeadStatus } from "@/lib/admin/lead-types";
import { SITES } from "@/lib/admin/sites";

const SOURCE_COLOR: Record<LeadSource, string> = {
  comment: "#1b9aaa",
  contact: "#0e2b40",
  offmarket: "#5b3f8c",
  valuation: "#c9671f",
  newsletter: "#2a78d6",
  alerts: "#1d7a46",
};

const STATUS_TABS: (LeadStatus | "all")[] = ["new", "contacted", "archived", "all"];

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });
const telDigits = (p: string) => p.replace(/[^\d+]/g, "");

function SourceBadge({ source }: { source: LeadSource }) {
  return (
    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold text-white whitespace-nowrap" style={{ background: SOURCE_COLOR[source] }}>
      {source === "comment" ? "via comment" : LEAD_SOURCE_LABEL[source]}
    </span>
  );
}

export default function LeadsManager({ initial, initialQuery }: { initial: Lead[]; initialQuery: string }) {
  const router = useRouter();
  const [leads, setLeads] = useState(initial);
  const [query, setQuery] = useState(initialQuery);
  const [source, setSource] = useState<LeadSource | "">("");
  const [status, setStatus] = useState<LeadStatus | "all">(initialQuery ? "all" : "new");
  const [open, setOpen] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const sourcesOf = (l: Lead) => [...new Set([l.firstSource, ...l.events.map((e) => e.source)])];

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter(
      (l) =>
        (status === "all" || l.status === status) &&
        (!source || sourcesOf(l).includes(source)) &&
        (!q || `${l.name} ${l.email} ${l.phone}`.toLowerCase().includes(q) || (q.includes("@") && l.email === q)),
    );
  }, [leads, query, source, status]);

  async function patch(l: Lead, body: { status?: LeadStatus; notes?: string }) {
    const res = await fetch(`/api/admin/leads/${l.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return alertDialog({ title: "Couldn't save", message: data.error || "Please check your connection and try again." });
    setLeads((list) => list.map((x) => (x.id === l.id ? data.lead : x)));
    router.refresh(); // menu counter
  }

  async function remove(l: Lead) {
    const ok = await confirmDialog({
      title: "Delete this lead?",
      message: (
        <p>
          <b className="text-[var(--a-text)]">{l.name || l.email}</b> and their history will be deleted, and their email and phone are erased from any comments. Use this
          for privacy requests; otherwise &ldquo;Archive&rdquo; is enough.
        </p>
      ),
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/leads/${l.id}`, { method: "DELETE" });
    if (res.ok) {
      setLeads((list) => list.filter((x) => x.id !== l.id));
      router.refresh();
    } else await alertDialog({ title: "Couldn't delete it", message: "Please check your connection and try again." });
  }

  function exportCsv() {
    const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [
      ["Name", "Email", "Phone", "OK to call/text", "Status", "First contact", "Sources", "Website", "Activity", "Last activity", "Notes"],
      ...shown.map((l) => [
        l.name,
        l.email,
        l.phone,
        l.contactOkAt ? `yes (${day(l.contactOkAt)})` : "no",
        LEAD_STATUS_LABEL[l.status],
        day(l.createdAt),
        sourcesOf(l).map((s) => LEAD_SOURCE_LABEL[s]).join("; "),
        SITES[l.site].domain,
        l.activityCount,
        day(l.updatedAt),
        l.notes,
      ]),
    ];
    const blob = new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight">Leads</h1>
          <p className="mt-1 text-[var(--a-muted)] max-w-2xl">
            Everyone who reached out on the three websites: contact forms, home value requests, newsletter signups and blog comments. One row per email address, so
            someone who writes again updates their existing lead.
          </p>
        </div>
        <button className="a-btn a-btn-ghost" onClick={exportCsv} disabled={!shown.length}>
          <Download size={16} /> Export CSV
        </button>
      </header>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="inline-flex gap-1 rounded-xl bg-white border border-[var(--a-line)] p-1">
            {STATUS_TABS.map((s) => {
              const n = s === "all" ? leads.length : leads.filter((l) => l.status === s).length;
              return (
                <button
                  key={s}
                  onClick={() => setStatus(s)}
                  className={`flex items-center gap-2 rounded-lg px-3 h-9 text-sm font-medium whitespace-nowrap ${
                    status === s ? "bg-[var(--a-navy)] text-white" : "text-[var(--a-muted)] hover:text-[var(--a-text)] hover:bg-[var(--a-hover)]"
                  }`}
                >
                  {s === "all" ? "All" : LEAD_STATUS_LABEL[s]}
                  <span className={`text-xs tabular-nums ${status === s ? "text-white/70" : "text-[var(--a-faint)]"}`}>{n}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <label className="relative block sm:w-72">
            <span className="sr-only">Search leads</span>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--a-faint)]" />
            <input className="a-input h-10 pl-9" placeholder="Search name, email or phone" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label className="block">
            <span className="sr-only">Filter by source</span>
            <select className="a-input h-10" value={source} onChange={(e) => setSource(e.target.value as LeadSource | "")}>
              <option value="">All sources</option>
              {(Object.keys(LEAD_SOURCE_LABEL) as LeadSource[]).map((s) => (
                <option key={s} value={s}>
                  {LEAD_SOURCE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="a-card mt-4">
        {shown.length === 0 ? (
          <p className="py-14 px-6 text-center text-[var(--a-muted)]">
            {leads.length ? "No leads match these filters." : "No leads yet. They appear here as soon as someone fills in a form or comments on a post."}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--a-line)]">
            {shown.map((l) => {
              const isOpen = open === l.id || shown.length === 1;
              const site = SITES[l.site];
              return (
                <li key={l.id}>
                  <button
                    className="w-full text-left p-4 sm:px-5 flex items-start gap-3 hover:bg-[var(--a-hover)]"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : l.id)}
                  >
                    <span className="mt-0.5 h-9 w-9 shrink-0 rounded-full bg-[var(--a-navy)] text-white text-sm font-semibold flex items-center justify-center uppercase">
                      {(l.name || l.email).charAt(0)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold truncate">{l.name || l.email}</span>
                        {l.status === "new" && <span className="h-2 w-2 rounded-full bg-[var(--a-accent)]" aria-label="New" />}
                        {sourcesOf(l).map((s) => (
                          <SourceBadge key={s} source={s} />
                        ))}
                      </span>
                      <span className="mt-0.5 block text-sm text-[var(--a-muted)] break-words">
                        {l.email}
                        {l.phone && ` · ${l.phone}`}
                        {l.phone && (l.contactOkAt ? " · OK to call/text" : " · email first")}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--a-faint)]">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: site.color }} />
                        {site.short} · last activity {day(l.updatedAt)}
                        {l.activityCount > 1 && ` · ${l.activityCount} times`}
                      </span>
                    </span>
                    <ChevronDown size={18} className={`mt-2 shrink-0 text-[var(--a-faint)] transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>

                  {isOpen && (
                    <div className="px-4 sm:px-5 pb-5 sm:pl-[68px]">
                      <div className="flex flex-wrap gap-2">
                        <a className="a-btn a-btn-primary h-9" href={`mailto:${l.email}`}>
                          <Mail size={15} /> Email
                        </a>
                        {l.phone && l.contactOkAt && (
                          <>
                            <a className="a-btn a-btn-ghost h-9" href={`tel:${telDigits(l.phone)}`}>
                              <Phone size={15} /> Call
                            </a>
                            <a className="a-btn a-btn-ghost h-9" href={`sms:${telDigits(l.phone)}`}>
                              <MessageCircle size={15} /> Text
                            </a>
                          </>
                        )}
                        {l.phone && !l.contactOkAt && (
                          <span className="inline-flex items-center gap-1.5 text-sm text-[var(--a-muted)]">
                            <PhoneOff size={14} /> Didn&apos;t agree to calls/texts — reply by email first.
                          </span>
                        )}
                      </div>
                      {l.contactOkAt && <p className="mt-2 text-xs text-[var(--a-faint)]">Agreed to calls &amp; texts on {when(l.contactOkAt)}.</p>}

                      <h3 className="mt-5 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--a-faint)]">History</h3>
                      <ol className="mt-2 space-y-3">
                        {l.events.map((e) => (
                          <li key={e.id} className="rounded-lg border border-[var(--a-line)] p-3">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--a-muted)]">
                              <SourceBadge source={e.source} />
                              <span>{when(e.createdAt)}</span>
                              <span>· {SITES[e.site].short}</span>
                            </div>
                            {e.title && (
                              <p className="mt-1.5 text-sm font-medium">
                                {e.source === "comment" ? "On “" : ""}
                                {e.title}
                                {e.source === "comment" ? "”" : ""}
                              </p>
                            )}
                            {e.detail && <p className="mt-1 text-sm whitespace-pre-line break-words line-clamp-6">{e.detail}</p>}
                            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                              {e.url && (
                                <a href={e.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--a-muted)] hover:text-[var(--a-text)]">
                                  {e.source === "comment" ? "Open the article" : "Page"} <ExternalLink size={12} />
                                </a>
                              )}
                              {e.source === "comment" && e.commentId && (
                                <a href="/admin/comments" className="text-[var(--a-muted)] hover:text-[var(--a-text)] underline underline-offset-2">
                                  Approve or answer in Comments
                                </a>
                              )}
                            </div>
                          </li>
                        ))}
                      </ol>

                      <div className="mt-5 grid gap-4 sm:grid-cols-[200px_1fr]">
                        <label className="block">
                          <span className="block text-sm font-medium mb-1.5">Status</span>
                          <select className="a-input h-10" value={l.status} onChange={(e) => patch(l, { status: e.target.value as LeadStatus })}>
                            {(Object.keys(LEAD_STATUS_LABEL) as LeadStatus[]).map((s) => (
                              <option key={s} value={s}>
                                {LEAD_STATUS_LABEL[s]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block">
                          <span className="block text-sm font-medium mb-1.5">Private notes</span>
                          <textarea
                            className="a-input min-h-20 py-2"
                            maxLength={4000}
                            placeholder="e.g. Called 12/2, looking for a 3-bed in San Marcos under $1M"
                            value={notes[l.id] ?? l.notes}
                            onChange={(e) => setNotes((n) => ({ ...n, [l.id]: e.target.value }))}
                            onBlur={() => notes[l.id] !== undefined && notes[l.id] !== l.notes && patch(l, { notes: notes[l.id] })}
                          />
                          <span className="block mt-1 text-xs text-[var(--a-faint)]">Saved when you click outside the box. Only visible in the admin.</span>
                        </label>
                      </div>

                      <div className="mt-4 flex justify-end">
                        <button className="a-btn a-btn-ghost h-9 text-[var(--a-bad)]" onClick={() => remove(l)}>
                          <Trash2 size={15} /> Delete lead
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
