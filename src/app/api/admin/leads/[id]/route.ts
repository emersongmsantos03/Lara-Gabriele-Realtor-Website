import { NextResponse, type NextRequest } from "next/server";
import { adminApi, err, json, readJson } from "@/lib/admin/http";
import { deleteLead, updateLead } from "@/lib/admin/leads";
import { audit } from "@/lib/admin/security";

type Ctx = RouteContext<"/api/admin/leads/[id]">;

/** Status (new / contacted / archived) and private notes. */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const user = await adminApi(req);
  if (user instanceof NextResponse) return user;
  const body = await readJson<{ status?: unknown; notes?: unknown }>(req, 20_000);
  if (!body) return err("Couldn't read that change.");
  const lead = await updateLead((await ctx.params).id, body);
  if (!lead) return err("Lead not found.", 404);
  await audit("lead.updated", user, lead.email, { status: lead.status });
  return json({ lead });
}

/** Erases the person (privacy request): their contact details are removed from comments too. */
export async function DELETE(req: NextRequest, ctx: Ctx) {
  const user = await adminApi(req);
  if (user instanceof NextResponse) return user;
  const gone = await deleteLead((await ctx.params).id);
  if (!gone) return err("Lead not found.", 404);
  await audit("lead.deleted", user, gone.email);
  return json({ ok: true });
}
