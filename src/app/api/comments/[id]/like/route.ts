import { NextResponse, type NextRequest } from "next/server";
import { CommentError, toggleLike } from "@/lib/admin/comments";
import { siteCors } from "@/lib/admin/http";
import { ipHash, memoryLimit } from "@/lib/admin/security";
import { clientIp } from "@/lib/send-lead";

// 👍 on a comment: one per comment per visitor network (IP), clicking again removes it.

export const dynamic = "force-dynamic";

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: siteCors(req) });
}

export async function POST(req: NextRequest, ctx: RouteContext<"/api/comments/[id]/like">) {
  const headers = { "Cache-Control": "private, no-store", ...siteCors(req) };
  const ip = clientIp(req);
  if (!memoryLimit(`like:${ip}`, 60, 10 * 60_000)) return NextResponse.json({ error: "Too many clicks. Try again soon." }, { status: 429, headers });
  let hash: string;
  try {
    hash = ipHash(ip);
  } catch {
    return NextResponse.json({ error: "Likes aren't available right now." }, { status: 503, headers });
  }
  try {
    return NextResponse.json(await toggleLike((await ctx.params).id, hash), { headers });
  } catch (e) {
    if (e instanceof CommentError) return NextResponse.json({ error: e.message }, { status: e.status, headers });
    console.error("[comments] like failed", (e as Error).message);
    return NextResponse.json({ error: "Couldn't save that. Please try again." }, { status: 500, headers });
  }
}
