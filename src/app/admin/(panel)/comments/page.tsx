import { requireAdmin } from "@/lib/admin/auth";
import { adminComments } from "@/lib/admin/comments";
import CommentsManager from "../../_components/CommentsManager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Comments" };

export default async function CommentsPage() {
  await requireAdmin();
  return <CommentsManager initial={await adminComments()} />;
}
