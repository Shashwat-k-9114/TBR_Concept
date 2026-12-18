import Link from "next/link";
import { requireFounder } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { Empty, Head, Pill, inr, when } from "@/components/console/ui";
import { FinanceTabs } from "../tabs";

export const dynamic = "force-dynamic";

export default async function Invoices() {
  await requireFounder();
  const rows = await q<{ id: string; number: string; bill_to: { name?: string }; amount_inr: string; tax_mode: string; gst_rate: string; paid_inr: string; status: string; issued_on: string | null; due_on: string | null; overdue: boolean }>(
    "select id, number, bill_to, amount_inr, tax_mode, gst_rate, paid_inr, status, issued_on, due_on, (due_on < current_date and status in ('sent', 'part_paid')) overdue from invoices order by issued_on desc nulls last, number desc");
  const total = (r: (typeof rows)[number]) => Number(r.amount_inr) * (1 + (r.tax_mode === "none" ? 0 : Number(r.gst_rate)));
  return (
    <>
      <Head help="invoice" eyebrow="Founders only" title="Invoices" lede="GST-ready invoices with a shareable link, payments recorded against them, and the deal in the CRM updated when they're paid."
        actions={<Link className="adm-btn adm-btn-primary" href="/admin/finance/invoices/new">New invoice</Link>} />
      <FinanceTabs current="/admin/finance/invoices" />
      {rows.length === 0 ? <Empty title="No invoices yet" action={{ href: "/admin/finance/invoices/new", label: "Create an invoice" }}>Create one for your first sponsor or recruiter.</Empty> : (
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th>Number</th><th>Client</th><th className="adm-hide-sm">Issued</th><th className="adm-hide-sm">Due</th><th>Status</th><th className="con-num">Total</th><th className="con-num adm-hide-sm">Paid</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td><Link href={`/admin/finance/invoices/${r.id}`}>{r.number}</Link></td><td>{r.bill_to?.name ?? "–"}</td>
              <td className="adm-hide-sm">{when(r.issued_on)}</td><td className="adm-hide-sm" style={{ color: r.overdue ? "var(--adm-danger)" : undefined }}>{when(r.due_on)}{r.overdue ? " · overdue" : ""}</td>
              <td><Pill v={r.status} /></td><td className="con-num">{inr(total(r))}</td><td className="con-num adm-hide-sm">{inr(r.paid_inr)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
