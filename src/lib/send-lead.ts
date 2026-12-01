import "server-only";
import type { NextRequest } from "next/server";
import { Resend } from "resend";
import { SITES, type SiteId } from "@/lib/admin/sites";
import { leadHtml, leadSubject, leadText, type Lead, type LeadContext } from "@/lib/lead-email";

// Every lead goes to all of these inboxes.
const LEAD_EMAILS = [
  "larag.realty@gmail.com",
  "lara.gabriele@exprealty.com",
  "lara@pacificfriendlyrealty.com",
  "emerson@wisprnetwork.com",
];

// Resend's shared test sender (onboarding@resend.dev) only delivers to the
// Resend account owner. Verify pacificfriendlyrealty.com in Resend and set
// RESEND_FROM (e.g. "Lara Gabriele Website <website@pacificfriendlyrealty.com>")
// so every address above receives leads.
const FROM = process.env.RESEND_FROM || "Lara Gabriele Website <onboarding@resend.dev>";
const usingTestSender = !process.env.RESEND_FROM;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);

/** Page, approximate location and device of the visitor, for the lead email. */
export function visitorContext(request: NextRequest, site: SiteId, pageUrl?: string): LeadContext {
  const h = request.headers;
  const decode = (v: string | null) => (v ? decodeURIComponent(v) : undefined);
  // Vercel adds approximate visitor geolocation to every request.
  const parts = [decode(h.get("x-vercel-ip-city")), decode(h.get("x-vercel-ip-country-region")), decode(h.get("x-vercel-ip-country"))].filter(Boolean);
  const ua = h.get("user-agent") ?? "";
  return {
    pageUrl: pageUrl ?? h.get("referer") ?? undefined,
    location: parts.length ? parts.join(", ") : undefined,
    device: ua ? (/Mobi|Android|iPhone/i.test(ua) ? "Mobile" : "Desktop") : undefined,
    receivedAt: new Date(),
    sourceDomain: SITES[site].domain,
  };
}

export function clientIp(request: NextRequest) {
  return request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

/** Emails a lead to Lara's inboxes. true when at least one inbox got it. Never throws. */
export async function sendLeadEmail(lead: Lead, ctx: LeadContext): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY is not set. Add it to .env.local to enable email delivery.");
    return false;
  }
  const resend = new Resend(apiKey);
  const message = {
    from: FROM,
    replyTo: lead.email || undefined,
    subject: leadSubject(lead),
    html: leadHtml(lead, ctx),
    text: leadText(lead, ctx),
  };
  try {
    const { error } = await resend.emails.send({ ...message, to: LEAD_EMAILS });
    if (!error) return true;
    console.error("Resend error:", error);
    if (!usingTestSender) return false;
    // The test sender rejects the whole message if any recipient isn't the
    // account owner. Fall back to one inbox at a time so the lead still
    // reaches whoever the sender can deliver to. Sequential and spaced out
    // to stay under Resend's rate limit.
    console.error("RESEND_FROM is not set — verify the domain in Resend to reach every inbox.");
    let delivered = 0;
    for (const to of LEAD_EMAILS) {
      const res = await resend.emails.send({ ...message, to });
      if (res.error) console.error(`Resend error for ${to}:`, res.error);
      else delivered++;
      await sleep(600);
    }
    return delivered > 0;
  } catch (err) {
    console.error("Failed to send email:", err);
    return false;
  }
}
