import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { recordLead } from "@/lib/admin/analytics";
import { ALLOWED_ORIGINS, isSiteId, SITES, type SiteId } from "@/lib/admin/sites";
import { memoryLimit, rateLimit } from "@/lib/admin/security";
import { addFlodeskSubscriber } from "@/lib/flodesk";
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

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 4000) : undefined);

// Vercel adds approximate visitor geolocation to every request.
function visitorLocation(request: NextRequest) {
  const h = request.headers;
  const decode = (v: string | null) => (v ? decodeURIComponent(v) : undefined);
  const parts = [
    decode(h.get("x-vercel-ip-city")),
    decode(h.get("x-vercel-ip-country-region")),
    decode(h.get("x-vercel-ip-country")),
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : undefined;
}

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
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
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

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey && inFlodesk) {
    await recordLead(site).catch((e) => console.error("Lead count failed:", e));
    return NextResponse.json({ ok: true });
  }
  if (!apiKey) {
    console.error(
      "RESEND_API_KEY is not set. Add it to .env.local to enable email delivery."
    );
    return NextResponse.json(
      { error: "Email delivery isn't configured yet. Please try again later." },
      { status: 500 }
    );
  }

  const resend = new Resend(apiKey);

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
  const ua = request.headers.get("user-agent") ?? "";
  const ctx: LeadContext = {
    pageUrl: request.headers.get("referer") ?? undefined,
    location: visitorLocation(request),
    device: ua ? (/Mobi|Android|iPhone/i.test(ua) ? "Mobile" : "Desktop") : undefined,
    receivedAt: new Date(),
    sourceDomain: SITES[site].domain,
  };

  try {
    const message = {
      from: FROM,
      replyTo: email,
      subject: leadSubject(lead),
      html: leadHtml(lead, ctx),
      text: leadText(lead, ctx),
    };
    const { error } = await resend.emails.send({ ...message, to: LEAD_EMAILS });

    if (error) {
      console.error("Resend error:", error);
      if (!usingTestSender) {
        return inFlodesk ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Could not send message." }, { status: 502 });
      }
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
      if (!delivered) {
        return inFlodesk ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Could not send message." }, { status: 502 });
      }
    }

    // Counted in the /admin dashboard. Never let analytics break a lead.
    await recordLead(site).catch((e) => console.error("Lead count failed:", e));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Failed to send email:", err);
    return inFlodesk ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Could not send message." }, { status: 500 });
  }
}
