import "server-only";
import { sql, transaction } from "./db";
import type { SiteId } from "./sites";
import { COMMENT_MAX, type AdminComment, type CommentStatus, type PublicComment } from "./comment-types";

export class CommentError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const isUuid = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id);
const iso = (d: Date | string) => new Date(d).toISOString();

/** Keeps line breaks (max two in a row), trims everything else. */
function cleanBody(v: unknown) {
  if (typeof v !== "string") return "";
  return v
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, COMMENT_MAX);
}

// ---------------------------------------------------------------------------
// Public

type PublicRow = {
  id: string;
  parent_id: string | null;
  name: string;
  body: string;
  is_admin: boolean;
  created_at: Date | string;
  likes: number;
  liked: boolean;
};

/** Approved comments of one post, oldest first, with one level of replies. */
export async function publicComments(postId: string, viewerIpHash: string | null): Promise<PublicComment[]> {
  const rows = await sql<PublicRow>(
    `SELECT c.id, c.parent_id, c.name, c.body, c.is_admin, c.created_at,
       (SELECT count(*)::int FROM comment_likes l WHERE l.comment_id = c.id) AS likes,
       EXISTS (SELECT 1 FROM comment_likes l WHERE l.comment_id = c.id AND l.ip_hash = $2) AS liked
     FROM comments c
     WHERE c.post_id = $1 AND c.status = 'approved'
     ORDER BY c.created_at`,
    [postId, viewerIpHash ?? ""],
  );
  const toPublic = (r: PublicRow): PublicComment => ({
    id: r.id,
    name: r.name,
    body: r.body,
    createdAt: iso(r.created_at),
    isAdmin: r.is_admin,
    likes: Number(r.likes),
    liked: Boolean(r.liked),
    replies: [],
  });
  const top = new Map<string, PublicComment>();
  for (const r of rows) if (!r.parent_id) top.set(r.id, toPublic(r));
  // A reply only shows when the comment it answers is published too.
  for (const r of rows) if (r.parent_id && top.has(r.parent_id)) top.get(r.parent_id)!.replies.push(toPublic(r));
  return [...top.values()];
}

export type NewComment = {
  postId: string;
  site: SiteId;
  parentId?: unknown;
  name: unknown;
  email: unknown;
  phone?: unknown;
  contactOk?: unknown;
  body: unknown;
  ipHash: string | null;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validates a visitor's comment. Throws CommentError with a message for the visitor. */
export function checkComment(input: NewComment) {
  const name = typeof input.name === "string" ? input.name.replace(/\s+/g, " ").trim().slice(0, 80) : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const phone = typeof input.phone === "string" ? input.phone.replace(/[^\d+()\-.\s]/g, "").replace(/\s+/g, " ").trim().slice(0, 30) : "";
  const body = cleanBody(input.body);
  if (!name) throw new CommentError("Please add your name.");
  if (!EMAIL.test(email) || email.length > 254) throw new CommentError("Please add a valid email address.");
  if (phone && phone.replace(/\D/g, "").length < 7) throw new CommentError("That phone number looks too short.");
  if (body.length < 2) throw new CommentError("Please write your comment.");
  // Link spam: real questions rarely need more than a couple of links.
  if ((body.match(/https?:\/\/|www\./gi) ?? []).length > 2) throw new CommentError("Please include at most two links.");
  return { name, email, phone, body, contactOk: Boolean(phone) && input.contactOk === true };
}

export async function createComment(input: NewComment, leadId: string | null = null) {
  const c = checkComment(input);
  let parentId: string | null = null;
  if (input.parentId) {
    if (!isUuid(input.parentId)) throw new CommentError("That comment no longer exists.", 404);
    const [parent] = await sql<{ id: string; parent_id: string | null }>(
      `SELECT id, parent_id FROM comments WHERE id = $1 AND post_id = $2 AND status = 'approved'`,
      [input.parentId, input.postId],
    );
    if (!parent) throw new CommentError("That comment no longer exists.", 404);
    // One level of replies: answering a reply joins its thread.
    parentId = parent.parent_id ?? parent.id;
  }
  const [row] = await sql<{ id: string }>(
    `INSERT INTO comments (post_id, parent_id, site, name, email, phone, contact_ok, body, lead_id, ip_hash)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [input.postId, parentId, input.site, c.name, c.email, c.phone, c.contactOk, c.body, leadId, input.ipHash],
  );
  return { id: row.id, ...c };
}

export async function linkCommentToLead(commentId: string, leadId: string) {
  await sql(`UPDATE comments SET lead_id = $2 WHERE id = $1`, [commentId, leadId]);
}

/** Like / un-like. One per comment per visitor network. */
export async function toggleLike(commentId: string, ipHash: string) {
  if (!isUuid(commentId)) throw new CommentError("Comment not found.", 404);
  return transaction(async (q) => {
    const [c] = await q<{ id: string }>(`SELECT id FROM comments WHERE id = $1 AND status = 'approved'`, [commentId]);
    if (!c) throw new CommentError("Comment not found.", 404);
    const removed = await q(`DELETE FROM comment_likes WHERE comment_id = $1 AND ip_hash = $2 RETURNING comment_id`, [commentId, ipHash]);
    if (!removed.length) await q(`INSERT INTO comment_likes (comment_id, ip_hash) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [commentId, ipHash]);
    const [n] = await q<{ n: number }>(`SELECT count(*)::int AS n FROM comment_likes WHERE comment_id = $1`, [commentId]);
    return { likes: Number(n.n), liked: !removed.length };
  });
}

// ---------------------------------------------------------------------------
// Admin

type AdminRow = {
  id: string;
  post_id: string;
  post_title: string;
  post_slug: string;
  post_sites: SiteId[];
  site: SiteId;
  parent_id: string | null;
  parent_name: string | null;
  parent_body: string | null;
  name: string;
  email: string;
  phone: string;
  contact_ok: boolean;
  body: string;
  status: CommentStatus;
  likes: number;
  lead_id: string | null;
  created_at: Date | string;
  replies: { id: string; body: string; created_at: string; admin_user: string | null }[] | string;
};

const ADMIN_SELECT = `SELECT c.id, c.post_id, p.title AS post_title, p.slug AS post_slug, p.sites AS post_sites, c.site,
    c.parent_id, pc.name AS parent_name, pc.body AS parent_body,
    c.name, c.email, c.phone, c.contact_ok, c.body, c.status, c.lead_id, c.created_at,
    (SELECT count(*)::int FROM comment_likes l WHERE l.comment_id = c.id) AS likes,
    COALESCE((SELECT json_agg(r ORDER BY r.created_at) FROM (
      SELECT id, body, created_at, admin_user FROM comments WHERE parent_id = c.id AND is_admin AND status = 'approved'
    ) r), '[]') AS replies
  FROM comments c
  JOIN posts p ON p.id = c.post_id
  LEFT JOIN comments pc ON pc.id = c.parent_id`;

const toAdmin = (r: AdminRow): AdminComment => {
  const replies = (typeof r.replies === "string" ? JSON.parse(r.replies) : r.replies) ?? [];
  return {
    id: r.id,
    postId: r.post_id,
    postTitle: r.post_title,
    postSlug: r.post_slug,
    postSites: r.post_sites,
    site: r.site,
    parentId: r.parent_id,
    parentName: r.parent_name,
    parentBody: r.parent_body,
    name: r.name,
    email: r.email,
    phone: r.phone,
    contactOk: r.contact_ok,
    body: r.body,
    status: r.status,
    likes: Number(r.likes),
    leadId: r.lead_id,
    createdAt: iso(r.created_at),
    replies: replies.map((x: Exclude<AdminRow["replies"], string>[number]) => ({
      id: x.id,
      body: x.body,
      createdAt: iso(x.created_at),
      by: x.admin_user ?? "",
    })),
  };
};

/** Visitors' comments (Lara's own answers are shown under each one). */
export async function adminComments(): Promise<AdminComment[]> {
  return (await sql<AdminRow>(`${ADMIN_SELECT} WHERE NOT c.is_admin AND p.deleted_at IS NULL ORDER BY c.created_at DESC LIMIT 1000`)).map(toAdmin);
}

export async function adminComment(id: string): Promise<AdminComment | null> {
  if (!isUuid(id)) return null;
  const [r] = await sql<AdminRow>(`${ADMIN_SELECT} WHERE c.id = $1`, [id]);
  return r ? toAdmin(r) : null;
}

export async function pendingCommentCount() {
  const [r] = await sql<{ n: number }>(
    `SELECT count(*)::int AS n FROM comments c JOIN posts p ON p.id = c.post_id
     WHERE c.status = 'pending' AND NOT c.is_admin AND p.deleted_at IS NULL`,
  );
  return Number(r?.n ?? 0);
}

export async function setCommentStatus(id: string, status: CommentStatus) {
  if (!isUuid(id)) return null;
  const [r] = await sql<{ id: string }>(
    `UPDATE comments SET status = $2, approved_at = CASE WHEN $2 = 'approved' THEN COALESCE(approved_at, now()) END
     WHERE id = $1 AND NOT is_admin RETURNING id`,
    [id, status],
  );
  return r ? adminComment(id) : null;
}

export async function deleteComment(id: string) {
  if (!isUuid(id)) return null;
  const [r] = await sql<{ name: string }>(`DELETE FROM comments WHERE id = $1 RETURNING name`, [id]);
  return r ?? null;
}

/** Lara answers a comment. Answering also publishes the comment she answered. */
export async function adminReply(id: string, bodyIn: unknown, displayName: string, by: string) {
  const body = cleanBody(bodyIn);
  if (body.length < 2) throw new CommentError("Write your answer first.");
  const target = await adminComment(id);
  if (!target) throw new CommentError("That comment no longer exists.", 404);
  const threadId = target.parentId ?? target.id;
  await transaction(async (q) => {
    await q(`UPDATE comments SET status = 'approved', approved_at = COALESCE(approved_at, now()) WHERE id = $1`, [target.id]);
    await q(
      `INSERT INTO comments (post_id, parent_id, site, name, email, body, status, is_admin, admin_user, approved_at)
       VALUES ($1,$2,'pacific',$3,'',$4,'approved',true,$5,now())`,
      [target.postId, threadId, displayName, body, by],
    );
  });
  return (await adminComment(id))!;
}

/** Removes one of Lara's answers. */
export async function deleteAdminReply(id: string) {
  if (!isUuid(id)) return null;
  const [r] = await sql<{ id: string }>(`DELETE FROM comments WHERE id = $1 AND is_admin RETURNING id`, [id]);
  return r ?? null;
}
