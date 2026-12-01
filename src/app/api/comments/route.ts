import { after, NextResponse, type NextRequest } from "next/server";
import { recordLead } from "@/lib/admin/analytics";
import { CommentError, createComment, linkCommentToLead, publicComments } from "@/lib/admin/comments";
import { readJson, siteCors } from "@/lib/admin/http";
import { upsertLead } from "@/lib/admin/leads";
import { livePostBySlug } from "@/lib/admin/posts";
import { ipHash, memoryLimit, rateLimit } from "@/lib/admin/security";
import { isSiteId, SITES } from "@/lib/admin/sites";
import { clientIp, sendLeadEmail, visitorContext } from "@/lib/send-lead";
import { site as mainSite } from "@/lib/site";

// Blog comments for all three websites.
//   GET  /api/comments?site=santafe&slug=my-post → approved comments
//   POST /api/comments                           → new comment, held for Lara's approval
// A comment's email and phone are never returned here.

export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "private, no-store" };

function reply(req: NextRequest, data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { ...NO_CACHE, ...siteCors(req) } });
}

const visitor = (req: NextRequest) => {
  try {
    return ipHash(clientIp(req));
  } catch {
    return null; // ADMIN_SESSION_SECRET missing (local setup): likes still work per request, just not remembered.
  }
};

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: siteCors(req) });
}

export async function GET(req: NextRequest) {
  const site = req.nextUrl.searchParams.get("site");
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  if (!isSiteId(site)) return reply(req, { error: "Unknown site." }, 400);
  try {
    const post = await livePostBySlug(site, slug);
    if (!post) return reply(req, { error: "Not found." }, 404);
    return reply(req, { comments: await publicComments(post.id, visitor(req)) });
  } catch (e) {
    console.error("[comments] list failed", (e as Error).message);
    return reply(req, { comments: [] }, 503);
  }
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req);
  const tooMany = "You've posted several comments in a row. Please wait a few minutes and try again.";
  if (!memoryLimit(`comment:${ip}`, 8, 10 * 60_000)) return reply(req, { error: tooMany }, 429);

  const body = await readJson<Record<string, unknown>>(req, 20_000);
  if (!body) return reply(req, { error: "Couldn't read your comment. Please try again." }, 400);

  // Hidden "company" field: people never see it, spam bots fill it in. Pretend it worked.
  if (typeof body.company === "string" && body.company.trim()) return reply(req, { ok: true, pending: true });

  const site = body.site;
  if (!isSiteId(site)) return reply(req, { error: "Unknown site." }, 400);
  const hash = visitor(req);
  if (!(await rateLimit(`comment:${hash ?? ip}`, 5, 600).catch(() => true))) return reply(req, { error: tooMany }, 429);

  try {
    const slug = typeof body.slug === "string" ? body.slug : "";
    const post = await livePostBySlug(site, slug);
    if (!post) return reply(req, { error: "This article isn't available anymore." }, 404);

    const comment = await createComment({
      postId: post.id,
      site,
      parentId: body.parentId,
      name: body.name,
      email: body.email,
      phone: body.phone,
      contactOk: body.contactOk,
      body: body.body,
      ipHash: hash,
    });

    const postUrl = SITES[site].postUrl(post.slug);
    const ctx = visitorContext(req, site, postUrl);

    // Saving the lead and emailing Lara happen after the visitor gets their answer.
    after(async () => {
      try {
        const lead = await upsertLead({
          email: comment.email,
          name: comment.name,
          phone: comment.phone,
          contactOk: comment.contactOk,
          source: "comment",
          site,
          title: post.title,
          detail: comment.body,
          url: postUrl,
          commentId: comment.id,
        });
        await linkCommentToLead(comment.id, lead.id);
        if (lead.isNew) await recordLead(site);
      } catch (e) {
        console.error("[comments] saving lead failed", (e as Error).message);
      }
      await sendLeadEmail(
        {
          kind: "comment",
          name: comment.name,
          email: comment.email,
          phone: comment.phone || undefined,
          contactOk: comment.contactOk,
          message: comment.body,
          postTitle: post.title,
          postUrl,
          adminUrl: `${mainSite.url}/admin/comments`,
        },
        ctx,
      );
    });

    return reply(req, { ok: true, pending: true });
  } catch (e) {
    if (e instanceof CommentError) return reply(req, { error: e.message }, e.status);
    console.error("[comments] create failed", (e as Error).message);
    return reply(req, { error: "Couldn't post your comment. Please try again." }, 500);
  }
}
