import { notFound } from "next/navigation";
import { requireFounder } from "@/lib/auth";
import { one, q } from "@/lib/db/sql";
import { emailInvoice, recordPayment, setInvoiceStatus } from "@/lib/actions/finance";
import { INCOME_CATEGORIES, METHODS } from "@/lib/finance";
import { Field, Head, Pill, inr, when, say } from "@/components/console/ui";
import { InvoiceSheet, type Company, type InvoiceData } from "@/components/finance/InvoiceSheet";
import { PrintButton } from "@/components/finance/PrintButton";
import { InvoiceForm } from "@/components/console/InvoiceForm";
import { siteUrl } from "@/lib/email/layout";
import { FinanceTabs } from "../../tabs";

export const dynamic = "force-dynamic";

export default async function InvoiceDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  await requireFounder();
  const { id } = await params;
  const { edit } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const inv = await one<InvoiceData & { id: string; public_token: string; org_id: string | null; lead_id: string | null; event_id: string | null }>("select * from invoices where id = $1", [id]);
  if (!inv) notFound();
  const [co, pays, orgs, events, leads] = await Promise.all([
    one<{ value: Company }>("select value from site_settings where key = 'finance'"),
    q<{ id: string; occurred_on: string; amount_inr: string; gst_inr: string; method: string; reference: string | null }>("select id, occurred_on, amount_inr, gst_inr, method, reference from transactions where invoice_id = $1 order by occurred_on", [id]),
    edit ? q<{ id: string; name: string; city: string | null }>("select id, name, city from organisations order by name limit 2000") : Promise.resolve([]),
    edit ? q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last") : Promise.resolve([]),
    edit ? q<{ id: string; title: string; org_id: string | null; name: string | null; email: string | null; value_inr: string; product: string | null }>("select id, title, org_id, name, email, value_inr, product from leads order by updated_at desc limit 500") : Promise.resolve([]),
  ]);
  const link = `${siteUrl}/invoice/${inv.public_token}`;
  return (
    <>
      <Head eyebrow="Founders only" title={`Invoice ${inv.number}`} lede={inv.bill_to?.name ?? undefined} actions={<><Pill v={inv.status} /><PrintButton label="Print / PDF" /></>} />
      <div className="no-print"><FinanceTabs current="/admin/finance/invoices" /></div>
      {edit ? <InvoiceForm orgs={orgs} events={events} leads={leads} initial={{ ...inv, items: inv.items, bill_to: inv.bill_to as Record<string, string | null> }} /> : (
        <div className="con-split">
          <div><InvoiceSheet inv={inv} co={co?.value ?? {}} /></div>
          <div className="con-grid no-print">
            <section className="con-card con-form">
              <h2>Send</h2>
              <div className="con-actions">
                <form action={emailInvoice.bind(null, id)}><button className="adm-btn adm-btn-primary" disabled={!inv.bill_to?.email}>Email to client</button></form>
                {inv.status === "draft" && <form action={setInvoiceStatus.bind(null, id, "sent")}><button className="adm-btn">Mark as sent</button></form>}
                <a className="adm-btn" href={`?edit=1`}>Edit</a>
              </div>
              <p className="adm-muted" style={{ fontSize: "0.8rem" }}>Client link (works once sent): <a href={link} target="_blank" rel="noreferrer" style={{ overflowWrap: "anywhere" }}>{link}</a></p>
            </section>
            {inv.status !== "void" && inv.status !== "paid" && (
              <form action={recordPayment.bind(null, id)} className="con-card con-form">
                <h2>Record a payment</h2>
                <div className="con-form-row"><Field label="Amount received ₹ (incl. GST)"><input name="amount" inputMode="decimal" required /></Field><Field label="Received on"><input name="received_on" type="date" defaultValue={new Date().toISOString().slice(0, 10)} /></Field></div>
                <div className="con-form-row"><Field label="Via"><select name="method">{METHODS.map((m) => <option key={m} value={m}>{say(m)}</option>)}</select></Field><Field label="UTR / reference"><input name="reference" /></Field></div>
                <Field label="Category"><select name="category">{INCOME_CATEGORIES.map((c) => <option key={c} value={c}>{say(c)}</option>)}</select></Field>
                <div><button className="adm-btn adm-btn-primary">Save payment</button></div>
                <p className="adm-muted" style={{ fontSize: "0.78rem" }}>Adds the income to Transactions, splits out the GST, and clears the linked sponsorship deal.</p>
              </form>
            )}
            <section className="con-card"><h2>Payments</h2>
              {pays.length === 0 ? <p className="adm-muted">None yet.</p> : <table className="con-table"><tbody>{pays.map((p) => <tr key={p.id}><td>{when(p.occurred_on)}<br /><small className="adm-muted">{p.method}{p.reference ? ` · ${p.reference}` : ""}</small></td><td className="con-num">{inr(Number(p.amount_inr) + Number(p.gst_inr))}</td></tr>)}</tbody></table>}
            </section>
            {inv.status !== "void" && <form action={setInvoiceStatus.bind(null, id, "void")} className="con-card"><button className="adm-btn adm-btn-danger">Void invoice</button></form>}
          </div>
        </div>
      )}
    </>
  );
}
