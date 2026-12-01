import { NextRequest, NextResponse } from "next/server";
import { recordLead } from "@/lib/admin/analytics";
import { upsertLead } from "@/lib/admin/leads";
import type { LeadSource } from "@/lib/admin/lead-types";
import { ALLOWED_ORIGINS, isSiteId, type SiteId } from "@/lib/admin/sites";
import { memoryLimit, rateLimit } from "@/lib/admin/security";
import { addFlodeskSubscriber } from "@/lib/flodesk";
import type { Lead } from "@/lib/lead-email";
import { clientIp, emailConfigured, sendLeadEmail, visitorContext } from "@/lib/send-lead";

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 4000) : undefined);

// The two neighborhood sites (santafehillssd.com, lomasverdesestates.com) post their
// forms here too, so every lead lands in the same inboxes and admin dashboard.
function cors(request: NextRequest): Record<string, string> {
  const origin = request.headers.get("origin");
  if (!origin || !ALLOWED_ORIGINS.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(request) });
}

export async function POST(request: NextRequest) {
  const res = await handle(request);
  for (const [k, v] of Object.entries(cors(request))) res.headers.set(k, v);
  return res;
}

async function handle(request: NextRequest) {
  // Anti-spam: 5 messages per 10 minutes per network. Never blocks a real lead
  // if the database is unreachable (fails open).
  const ip = clientIp(request);
  if (!memoryLimit(`contact:${ip}`, 8, 10 * 60_000)) {
    return NextResponse.json({ error: "Too many messages. Please try again in a few minutes, or call us." }, { status: 429 });
  }
  const allowed = await rateLimit(`contact:${ip}`, 5, 600).catch(() => true);
  if (!allowed) {
    return NextResponse.json({ error: "Too many messages. Please try again in a few minutes, or call us." }, { status: 429 });
  }
  if (Number(request.headers.get("content-length") || 0) > 50_000) {
    return NextResponse.json({ error: "Message is too long." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { name, email, phone, message, address, type, intent, area, site: siteIn, company } = (body ?? {}) as Record<
    string,
    unknown
  >;

  // Hidden "company" field: people never see it, spam bots fill it in. Pretend it worked.
  if (typeof company === "string" && company.trim()) return NextResponse.json({ ok: true });

  // Which website the form was on (only the neighborhood sites send this).
  const site: SiteId = isSiteId(siteIn) ? siteIn : "pacific";

  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "A valid email is required." }, { status: 400 });
  }

  const isSubscribe = type === "subscribe";
  const isValuation = type === "valuation";

  if (isValuation && (typeof address !== "string" || !address.trim())) {
    return NextResponse.json({ error: "A property address is required." }, { status: 400 });
  }

  if (!isSubscribe && !isValuation && (typeof name !== "string" || !name.trim())) {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }

  // Newsletter signups go straight into Flodesk when it's configured; Lara
  // still gets the lead email below.
  const inFlodesk = isSubscribe && intent === "Blog newsletter" ? await addFlodeskSubscriber(email) : false;

  const lead: Lead = {
    kind: isSubscribe ? "subscribe" : isValuation ? "valuation" : "contact",
    name: str(name),
    email,
    phone: str(phone),
    intent: str(intent),
    message: str(message),
    address: str(address),
    area: str(area),
    inFlodesk,
  };
  const ctx = visitorContext(request, site);

  // Admin → Leads. One lead per email: a returning visitor updates their record.
  const source: LeadSource = isValuation
    ? "valuation"
    : isSubscribe
      ? intent === "Blog newsletter" ? "newsletter" : "alerts"
      : intent === "Off-market homes" ? "offmarket" : "contact";
  const saved = await upsertLead({
    email,
    name: lead.name,
    phone: lead.phone,
    source,
    site,
    title: [lead.intent, lead.area].filter(Boolean).join(" · "),
    detail: [lead.address, lead.message].filter(Boolean).join("\n\n"),
    url: ctx.pageUrl,
  })
    .then(() => true)
    .catch((e) => (console.error("Saving lead failed:", e), false));

  if (!emailConfigured() && !saved && !inFlodesk) {
    return NextResponse.json({ error: "Email delivery isn't configured yet. Please try again later." }, { status: 500 });
  }
  const sent = await sendLeadEmail(lead, ctx);
  // The lead is safe in the admin (or Flodesk) even if the email didn't go out.
  if (!sent && !saved && !inFlodesk) return NextResponse.json({ error: "Could not send message." }, { status: 502 });

  // Counted in the /admin dashboard. Never let analytics break a lead.
  await recordLead(site).catch((e) => console.error("Lead count failed:", e));
  return NextResponse.json({ ok: true });
}
