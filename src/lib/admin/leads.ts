import "server-only";
import { sql, transaction } from "./db";
import type { SiteId } from "./sites";
import { isLeadStatus, type Lead, type LeadEvent, type LeadSource, type LeadStatus } from "./lead-types";

export type LeadInput = {
  email: string;
  name?: string;
  phone?: string;
  /** They ticked "OK to call or text me". */
  contactOk?: boolean;
  source: LeadSource;
  site: SiteId;
  title?: string;
  detail?: string;
  url?: string;
  commentId?: string;
};

const cut = (v: string | undefined, max: number) => (v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/**
 * Records a website lead. The email is the key: the same person commenting or
 * filling in a form again updates their existing lead instead of adding a new one.
 */
export async function upsertLead(input: LeadInput): Promise<{ id: string; isNew: boolean }> {
  const email = input.email.trim().toLowerCase().slice(0, 254);
  return transaction(async (q) => {
    const [row] = await q<{ id: string; inserted: boolean }>(
      `INSERT INTO leads (email, name, phone, contact_ok_at, first_source, last_source, site)
       VALUES ($1, $2, $3, CASE WHEN $4::boolean THEN now() END, $5, $5, $6)
       ON CONFLICT (email) DO UPDATE SET
         name = CASE WHEN excluded.name <> '' THEN excluded.name ELSE leads.name END,
         phone = CASE WHEN excluded.phone <> '' THEN excluded.phone ELSE leads.phone END,
         contact_ok_at = COALESCE(excluded.contact_ok_at, leads.contact_ok_at),
         last_source = excluded.last_source,
         activity_count = leads.activity_count + 1,
         status = CASE WHEN leads.status = 'archived' THEN 'new' ELSE leads.status END,
         updated_at = now()
       RETURNING id, (xmax = 0) AS inserted`,
      [email, cut(input.name, 120), cut(input.phone, 30), Boolean(input.contactOk && input.phone), input.source, input.site],
    );
    await q(
      `INSERT INTO lead_events (lead_id, source, site, title, detail, url, comment_id) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        row.id,
        input.source,
        input.site,
        cut(input.title, 200),
        (input.detail ?? "").trim().slice(0, 4000),
        (input.url ?? "").slice(0, 1000),
        input.commentId ?? null,
      ],
    );
    return { id: row.id, isNew: Boolean(row.inserted) };
  });
}

type Row = {
  id: string;
  email: string;
  name: string;
  phone: string;
  contact_ok_at: Date | string | null;
  first_source: LeadSource;
  last_source: LeadSource;
  site: SiteId;
  activity_count: number;
  status: LeadStatus;
  notes: string;
  created_at: Date | string;
  updated_at: Date | string;
  events: { id: number; source: LeadSource; site: SiteId; title: string; detail: string; url: string; comment_id: string | null; created_at: string }[] | string;
};

const iso = (d: Date | string) => new Date(d).toISOString();

const toLead = (r: Row): Lead => {
  const events = (typeof r.events === "string" ? JSON.parse(r.events) : r.events) ?? [];
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    phone: r.phone,
    contactOkAt: r.contact_ok_at ? iso(r.contact_ok_at) : null,
    firstSource: r.first_source,
    lastSource: r.last_source,
    site: r.site,
    activityCount: Number(r.activity_count),
    status: r.status,
    notes: r.notes,
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
    events: events.map(
      (e: Exclude<Row["events"], string>[number]): LeadEvent => ({
        id: String(e.id),
        source: e.source,
        site: e.site,
        title: e.title,
        detail: e.detail,
        url: e.url,
        commentId: e.comment_id,
        createdAt: iso(e.created_at),
      }),
    ),
  };
};

const SELECT = `SELECT l.*, COALESCE((
    SELECT json_agg(e ORDER BY e.created_at DESC) FROM (
      SELECT id, source, site, title, detail, url, comment_id, created_at FROM lead_events
      WHERE lead_id = l.id ORDER BY created_at DESC LIMIT 25
    ) e
  ), '[]') AS events
  FROM leads l`;

/** Most recent activity first. */
export async function allLeads(): Promise<Lead[]> {
  return (await sql<Row>(`${SELECT} ORDER BY l.updated_at DESC LIMIT 2000`)).map(toLead);
}

export async function newLeadCount() {
  const [r] = await sql<{ n: number }>(`SELECT count(*)::int AS n FROM leads WHERE status = 'new'`);
  return Number(r?.n ?? 0);
}

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function updateLead(id: string, patch: { status?: unknown; notes?: unknown }): Promise<Lead | null> {
  if (!isUuid(id)) return null;
  const status = isLeadStatus(patch.status) ? patch.status : null;
  const notes = typeof patch.notes === "string" ? patch.notes.slice(0, 4000) : null;
  const [row] = await sql<{ id: string }>(
    `UPDATE leads SET status = COALESCE($2, status), notes = COALESCE($3, notes) WHERE id = $1 RETURNING id`,
    [id, status, notes],
  );
  if (!row) return null;
  const [full] = await sql<Row>(`${SELECT} WHERE l.id = $1`, [id]);
  return full ? toLead(full) : null;
}

/**
 * Removes the person entirely (e.g. a privacy request). Their published
 * comments stay under their first name, but the email and phone are erased.
 */
export async function deleteLead(id: string) {
  if (!isUuid(id)) return null;
  return transaction(async (q) => {
    const [lead] = await q<{ email: string }>(`SELECT email FROM leads WHERE id = $1`, [id]);
    if (!lead) return null;
    await q(`UPDATE comments SET email = '', phone = '', contact_ok = false WHERE lead_id = $1 OR email = $2`, [id, lead.email]);
    await q(`DELETE FROM leads WHERE id = $1`, [id]);
    return lead;
  });
}
