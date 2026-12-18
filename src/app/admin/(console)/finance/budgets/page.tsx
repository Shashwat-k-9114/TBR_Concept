import { requireFounder } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { deleteBudget, saveBudget } from "@/lib/actions/finance";
import { EXPENSE_CATEGORIES } from "@/lib/finance";
import { Bar, Field, Head, inr, say } from "@/components/console/ui";
import { FinanceTabs } from "../tabs";
import { Submit } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function Budgets({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requireFounder();
  const { month = new Date().toISOString().slice(0, 7) } = await searchParams;
  const start = `${month}-01`;
  const [rows, events] = await Promise.all([
    q<{ id: string; category: string; amount_inr: string; event: string | null; spent: string }>(
      `select b.id, b.category, b.amount_inr, e.title event,
              coalesce((select sum(t.amount_inr) from transactions t where t.kind = 'expense' and t.category = b.category
                        and date_trunc('month', t.occurred_on) = b.month and (b.event_id is null or t.event_id = b.event_id)), 0) spent
       from budgets b left join events e on e.id = b.event_id where b.month = $1 order by b.category`, [start]),
    q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last"),
  ]);
  const planned = rows.reduce((a, r) => a + Number(r.amount_inr), 0), spent = rows.reduce((a, r) => a + Number(r.spent), 0);
  return (
    <>
      <Head help="money" eyebrow="Founders only" title="Budgets" lede="Plan each month by category (and by event if you like); actual spend comes straight from Transactions." />
      <FinanceTabs current="/admin/finance/budgets" />
      <form className="con-filters" method="get"><input type="month" name="month" defaultValue={month} aria-label="Month" style={{ maxWidth: 180 }} /><button className="adm-btn">Show</button><span className="adm-spacer" /><span className="adm-muted">Spent {inr(spent)} of {inr(planned)}</span></form>
      <div className="con-split">
        <section className="con-card">
          {rows.length === 0 ? <p className="adm-muted">No budget set for this month.</p> : rows.map((r) => (
            <div key={r.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{r.category}{r.event ? ` · ${r.event}` : ""}</b><span>{inr(r.spent)} / {inr(r.amount_inr)}</span></div>
              <Bar value={Number(r.spent)} target={Number(r.amount_inr)} ok={Number(r.spent) <= Number(r.amount_inr)} />
              {Number(r.spent) > Number(r.amount_inr) && <small style={{ color: "var(--adm-danger)" }}>Over by {inr(Number(r.spent) - Number(r.amount_inr))}</small>}
              <form action={deleteBudget.bind(null, r.id)} style={{ display: "inline", marginLeft: 8 }}><button className="adm-link" style={{ fontSize: "0.75rem" }}>remove</button></form>
            </div>
          ))}
        </section>
        <form action={saveBudget} className="con-card con-form">
          <h2>Set a budget</h2>
          <Field label="Month"><input type="month" name="month" defaultValue={month} required /></Field>
          <Field label="Category"><select name="category">{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{say(c)}</option>)}</select></Field>
          <Field label="Event (optional)"><select name="event_id" defaultValue=""><option value="">All</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></Field>
          <Field label="Amount ₹"><input name="amount_inr" inputMode="decimal" required /></Field>
          <div><Submit>Save</Submit></div>
        </form>
      </div>
    </>
  );
}
