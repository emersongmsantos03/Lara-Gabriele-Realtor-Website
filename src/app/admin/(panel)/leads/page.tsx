import { requireAdmin } from "@/lib/admin/auth";
import { allLeads } from "@/lib/admin/leads";
import LeadsManager from "../../_components/LeadsManager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Leads" };

export default async function LeadsPage(props: PageProps<"/admin/leads">) {
  await requireAdmin();
  const { q } = await props.searchParams;
  return <LeadsManager initial={await allLeads()} initialQuery={typeof q === "string" ? q : ""} />;
}
