import { NextResponse, type NextRequest } from "next/server";
import { adminApi, err, json, readJson } from "@/lib/admin/http";
import { adminReply, CommentError } from "@/lib/admin/comments";
import { audit } from "@/lib/admin/security";
import { site } from "@/lib/site";

/** Lara answers a comment; it's published right away (and so is the comment). */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/admin/comments/[id]/reply">) {
  const user = await adminApi(req);
  if (user instanceof NextResponse) return user;
  const body = await readJson<{ body?: string }>(req, 20_000);
  try {
    const comment = await adminReply((await ctx.params).id, body?.body, site.agent, user.name);
    await audit("comment.replied", user, comment.postTitle, { id: comment.id, to: comment.name });
    return json({ comment });
  } catch (e) {
    if (e instanceof CommentError) return err(e.message, e.status);
    console.error("[comments] reply failed", (e as Error).message);
    return err("Couldn't post your answer. Please try again.", 500);
  }
}
