import { requireFounder } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { Head } from "@/components/console/ui";
import { InvoiceForm } from "@/components/console/InvoiceForm";
import { FinanceTabs } from "../../tabs";

export const dynamic = "force-dynamic";

export default async function NewInvoice({ searchParams }: { searchParams: Promise<{ lead?: string; org?: string }> }) {
  await requireFounder();
  const { lead, org } = await searchParams;
  const [orgs, events, leads] = await Promise.all([
    q<{ id: string; name: string; city: string | null }>("select id, name, city from organisations order by name limit 2000"),
    q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last"),
    q<{ id: string; title: string; org_id: string | null; name: string | null; email: string | null; value_inr: string; product: string | null }>("select id, title, org_id, name, email, value_inr, product from leads where kind in ('sponsor', 'company', 'college', 'partner') order by updated_at desc limit 500"),
  ]);
  return (
    <>
      <Head help="invoice" eyebrow="Founders only" title="New invoice" />
      <FinanceTabs current="/admin/finance/invoices" />
      <InvoiceForm orgs={orgs} events={events} leads={leads} preselectLead={lead} preselectOrg={org} />
    </>
  );
}
