import { NextResponse, type NextRequest } from "next/server";
import { adminApi, err, json, readJson } from "@/lib/admin/http";
import { deleteComment, setCommentStatus } from "@/lib/admin/comments";
import type { CommentStatus } from "@/lib/admin/comment-types";
import { audit } from "@/lib/admin/security";

type Ctx = RouteContext<"/api/admin/comments/[id]">;

const STATUSES: CommentStatus[] = ["pending", "approved", "rejected"];

/** Approve, hide (reject) or move a comment back to "waiting". */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const user = await adminApi(req);
  if (user instanceof NextResponse) return user;
  const body = await readJson<{ status?: CommentStatus }>(req, 2_000);
  const status = body?.status;
  if (!status || !STATUSES.includes(status)) return err("Unknown action.");
  const comment = await setCommentStatus((await ctx.params).id, status);
  if (!comment) return err("Comment not found.", 404);
  await audit(`comment.${status}`, user, comment.postTitle, { id: comment.id, by: comment.name });
  return json({ comment });
}

/** Deletes a comment (or one of Lara's answers) for good, with its replies. */
export async function DELETE(req: NextRequest, ctx: Ctx) {
  const user = await adminApi(req);
  if (user instanceof NextResponse) return user;
  const id = (await ctx.params).id;
  const gone = await deleteComment(id);
  if (!gone) return err("Comment not found.", 404);
  await audit("comment.deleted", user, gone.name, { id });
  return json({ ok: true });
}
