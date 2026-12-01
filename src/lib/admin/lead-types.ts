import type { SiteId } from "./sites";

// The leads inbox. Safe to import from client code.

export type LeadSource = "comment" | "contact" | "offmarket" | "valuation" | "newsletter" | "alerts";
export type LeadStatus = "new" | "contacted" | "archived";

export const LEAD_SOURCE_LABEL: Record<LeadSource, string> = {
  comment: "Blog comment",
  contact: "Contact form",
  offmarket: "Off-market request",
  valuation: "Home value request",
  newsletter: "Newsletter signup",
  alerts: "Listing alerts",
};

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  archived: "Archived",
};

export type LeadEvent = {
  id: string;
  source: LeadSource;
  site: SiteId;
  /** e.g. the article title for a comment. */
  title: string;
  detail: string;
  url: string;
  commentId: string | null;
  createdAt: string;
};

export type Lead = {
  id: string;
  email: string;
  name: string;
  phone: string;
  /** When they agreed to calls/texts (null = email only). */
  contactOkAt: string | null;
  firstSource: LeadSource;
  lastSource: LeadSource;
  site: SiteId;
  activityCount: number;
  status: LeadStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
  events: LeadEvent[];
};

export const isLeadStatus = (v: unknown): v is LeadStatus => v === "new" || v === "contacted" || v === "archived";
