import type { SiteId } from "./sites";

// Shared by the server, the admin UI and the public comment widgets.

export type CommentStatus = "pending" | "approved" | "rejected";

/** What visitors see: never the email or phone. */
export type PublicComment = {
  id: string;
  name: string;
  body: string;
  createdAt: string;
  /** Written by Lara from the admin. */
  isAdmin: boolean;
  likes: number;
  /** This visitor's network already liked it. */
  liked: boolean;
  replies: PublicComment[];
};

export type AdminComment = {
  id: string;
  postId: string;
  postTitle: string;
  postSlug: string;
  postSites: SiteId[];
  /** Website the comment was written on. */
  site: SiteId;
  parentId: string | null;
  /** For replies: who and what they answered. */
  parentName: string | null;
  parentBody: string | null;
  name: string;
  email: string;
  phone: string;
  contactOk: boolean;
  body: string;
  status: CommentStatus;
  likes: number;
  leadId: string | null;
  createdAt: string;
  /** Lara's published answers to this comment. */
  replies: { id: string; body: string; createdAt: string; by: string }[];
};

export const COMMENT_MAX = 3000;

/** Shown next to the phone field and stored with the lead as proof of consent. */
export const CONTACT_CONSENT = "It's OK for Lara to call or text me about my question.";
