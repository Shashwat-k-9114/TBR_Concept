import { istDate } from "@/lib/time";
import Link from "next/link";
import { requireFounder } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { deleteTxn, saveTxn } from "@/lib/actions/finance";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, METHODS } from "@/lib/finance";
import { Empty, Field, Head, inr, when, say } from "@/components/console/ui";
import { FinanceTabs } from "../tabs";
import { Submit, Confirm } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";
const KIND_LABEL: Record<string, string> = { income: "Income", expense: "Expense", capital: "Capital in", drawing: "Drawing" };

export default async function Transactions({ searchParams }: { searchParams: Promise<{ kind?: string; from?: string; to?: string; event?: string; q?: string }> }) {
  await requireFounder();
  const { kind, from, to, event, q: term } = await searchParams;
  const [rows, orgs, events] = await Promise.all([
    q<{ id: string; kind: string; occurred_on: string; category: string; description: string; amount_inr: string; gst_inr: string; method: string; counterparty: string | null; org: string | null; event: string | null; invoice_id: string | null; partner: string | null }>(
      `select t.id, t.kind, t.occurred_on, t.category, t.description, t.amount_inr, t.gst_inr, t.method, t.counterparty, o.name org, e.title event, t.invoice_id, t.partner
       from transactions t left join organisations o on o.id = t.org_id left join events e on e.id = t.event_id
       where ($1::text is null or t.kind = $1) and ($2::date is null or t.occurred_on >= $2) and ($3::date is null or t.occurred_on <= $3) and ($4::uuid is null or t.event_id = $4)
         and ($5::text is null or t.description ilike $5 or t.counterparty ilike $5 or t.reference ilike $5 or t.category ilike $5)
       order by t.occurred_on desc, t.created_at desc limit 1000`, [kind || null, from || null, to || null, event || null, term ? `%${term.replace(/[%_\\]/g, "\\$&")}%` : null]),
    q<{ id: string; name: string }>("select id, name from organisations order by name limit 2000"),
    q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last"),
  ]);
  const sum = (k: string) => rows.filter((r) => r.kind === k).reduce((a, r) => a + Number(r.amount_inr), 0);
  return (
    <>
      <Head help="money" eyebrow="Founders only" title="Transactions" lede="Money in, money out, and what the partners put in or took out." actions={<a className="adm-btn" href={`/api/console/export?table=transactions`}>Export CSV</a>} />
      <FinanceTabs current="/admin/finance/transactions" />
      <form className="con-filters" method="get">
        <input type="search" name="q" defaultValue={term ?? ""} placeholder="Search" aria-label="Search transactions" />
        <select name="kind" defaultValue={kind ?? ""} aria-label="Type"><option value="">All types</option>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input type="date" name="from" defaultValue={from} aria-label="From" style={{ maxWidth: 160 }} />
        <input type="date" name="to" defaultValue={to} aria-label="To" style={{ maxWidth: 160 }} />
        <select name="event" defaultValue={event ?? ""} aria-label="Event"><option value="">All events</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select>
        <button className="adm-btn">Filter</button><span className="adm-spacer" />
        <span className="adm-muted">In {inr(sum("income"))} · Out {inr(sum("expense"))}</span>
      </form>
      {rows.length === 0 ? <Empty title="No transactions yet">Add the first one below, for example the founders&apos; contribution for Season 01.</Empty> : (
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th>Date</th><th>Description</th><th className="adm-hide-sm">Category</th><th className="adm-hide-sm">Linked to</th><th className="con-num">Amount</th><th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td className="adm-nowrap">{when(r.occurred_on)}</td>
              <td><b>{r.description}</b><br /><small className="adm-muted">{KIND_LABEL[r.kind]} · {r.method}{r.counterparty ? ` · ${r.counterparty}` : ""}{r.partner ? ` · ${r.partner}` : ""}</small></td>
              <td className="adm-hide-sm">{r.category}</td>
              <td className="adm-hide-sm"><small>{[r.org, r.event].filter(Boolean).join(" · ") || "–"}{r.invoice_id && <> · <Link href={`/admin/finance/invoices/${r.invoice_id}`}>invoice</Link></>}</small></td>
              <td className="con-num" style={{ color: r.kind === "income" || r.kind === "capital" ? "var(--adm-ok)" : undefined }}>{r.kind === "expense" || r.kind === "drawing" ? "−" : "+"}{inr(Number(r.amount_inr) + Number(r.gst_inr))}{Number(r.gst_inr) > 0 && <><br /><small className="adm-muted">incl. GST {inr(r.gst_inr)}</small></>}</td>
              <td><form action={deleteTxn.bind(null, r.id)}><Confirm kind="link" message="Delete this transaction? Totals and reports change straight away.">Delete</Confirm></form></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <form id="add" action={saveTxn.bind(null, null)} className="con-card con-form" style={{ marginTop: 18, maxWidth: 900 }}>
        <h2>Add transaction</h2>
        <div className="con-form-row">
          <Field label="Type"><select name="kind" defaultValue="expense">{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Date"><input name="occurred_on" type="date" defaultValue={istDate()} required /></Field>
          <Field label="Category"><select name="category" defaultValue={EXPENSE_CATEGORIES[0]}>
            <optgroup label="Income">{INCOME_CATEGORIES.map((c) => <option key={c} value={c}>{say(c)}</option>)}</optgroup>
            <optgroup label="Expense">{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{say(c)}</option>)}</optgroup>
            <optgroup label="Partners"><option>Capital</option><option>Drawing</option></optgroup>
          </select></Field>
        </div>
        <Field label="Description"><input name="description" required placeholder="e.g. Season 01 shoot crew" /></Field>
        <div className="con-form-row">
          <Field label="Amount ₹ (before GST)"><input name="amount_inr" inputMode="decimal" required /></Field>
          <Field label="GST ₹"><input name="gst_inr" inputMode="decimal" placeholder="0" /></Field>
          <Field label="Paid via"><select name="method">{METHODS.map((m) => <option key={m} value={m}>{say(m)}</option>)}</select></Field>
          <Field label="Reference / UTR"><input name="reference" /></Field>
        </div>
        <div className="con-form-row">
          <Field label="Paid to / received from"><input name="counterparty" /></Field>
          <Field label="Organisation"><select name="org_id" defaultValue=""><option value="">–</option>{orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
          <Field label="Event"><select name="event_id" defaultValue=""><option value="">–</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></Field>
        </div>
        <div className="con-form-row">
          <Field label="Partner (capital or drawing)"><input name="partner" placeholder="Founder's name" /></Field>
          <Field label="Receipt link (optional)"><input name="receipt_url" type="url" /></Field>
        </div>
        <div><Submit>Save</Submit></div>
      </form>
    </>
  );
}
