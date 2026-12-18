import Link from "next/link";
import { requireFounder } from "@/lib/auth";
import { one, q } from "@/lib/db/sql";
import { fyOf } from "@/lib/finance";
import { Head, Kpi, inr, lakh } from "@/components/console/ui";
import { MonthBars } from "@/components/console/Bars";
import { FinanceTabs } from "./tabs";

export const dynamic = "force-dynamic";

export default async function FinanceOverview() {
  await requireFounder();
  const fy = fyOf();
  const [tot, months, cats, events, recv, partners] = await Promise.all([
    one<{ income: string; expense: string; capital: string; drawing: string; fy_income: string; fy_expense: string; gst_collected: string; gst_paid: string }>(
      `select coalesce(sum(amount_inr + gst_inr) filter (where kind = 'income'), 0) income, coalesce(sum(amount_inr + gst_inr) filter (where kind = 'expense'), 0) expense,
              coalesce(sum(amount_inr) filter (where kind = 'capital'), 0) capital, coalesce(sum(amount_inr) filter (where kind = 'drawing'), 0) drawing,
              coalesce(sum(amount_inr) filter (where kind = 'income' and occurred_on between $1 and $2), 0) fy_income,
              coalesce(sum(amount_inr) filter (where kind = 'expense' and occurred_on between $1 and $2), 0) fy_expense,
              coalesce(sum(gst_inr) filter (where kind = 'income' and occurred_on between $1 and $2), 0) gst_collected,
              coalesce(sum(gst_inr) filter (where kind = 'expense' and occurred_on between $1 and $2), 0) gst_paid
       from transactions`, [fy.start, fy.end]),
    q<{ m: string; income: string; expense: string }>(
      `select to_char(g.m, 'YYYY-MM') m,
              coalesce(sum(t.amount_inr) filter (where t.kind = 'income'), 0) income, coalesce(sum(t.amount_inr) filter (where t.kind = 'expense'), 0) expense
       from generate_series(date_trunc('month', current_date) - interval '11 months', date_trunc('month', current_date), interval '1 month') g(m)
       left join transactions t on date_trunc('month', t.occurred_on) = g.m group by g.m order by g.m`),
    q<{ category: string; total: string }>("select category, sum(amount_inr) total from transactions where kind = 'expense' and occurred_on between $1 and $2 group by category order by total desc", [fy.start, fy.end]),
    q<{ id: string; title: string; income: string; expense: string }>(
      `select e.id, e.title, coalesce(sum(t.amount_inr) filter (where t.kind = 'income'), 0) income, coalesce(sum(t.amount_inr) filter (where t.kind = 'expense'), 0) expense
       from events e left join transactions t on t.event_id = e.id group by e.id having count(t.id) > 0 order by e.starts_at desc nulls last`),
    one<{ n: number; due: string; overdue: string }>(
      `select count(*)::int n,
              coalesce(sum(amount_inr * (1 + case when tax_mode = 'none' then 0 else gst_rate end) - paid_inr), 0) due,
              coalesce(sum(amount_inr * (1 + case when tax_mode = 'none' then 0 else gst_rate end) - paid_inr) filter (where due_on < current_date), 0) overdue
       from invoices where status in ('sent', 'part_paid')`),
    q<{ partner: string; capital: string; drawing: string }>(
      "select coalesce(partner, 'Unassigned') partner, coalesce(sum(amount_inr) filter (where kind = 'capital'), 0) capital, coalesce(sum(amount_inr) filter (where kind = 'drawing'), 0) drawing from transactions where kind in ('capital', 'drawing') group by 1 order by 2 desc"),
  ]);
  const cash = Number(tot?.income ?? 0) + Number(tot?.capital ?? 0) - Number(tot?.expense ?? 0) - Number(tot?.drawing ?? 0);
  const net = Number(tot?.fy_income ?? 0) - Number(tot?.fy_expense ?? 0);
  const burn = months.slice(-3).reduce((a, m) => a + Number(m.expense), 0) / 3;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  return (
    <>
      <Head help="money" eyebrow={`Founders only · FY ${fy.label}`} title="Finance" lede="Every rupee in and out, linked to the deals, organisations and events in the CRM. Amounts exclude GST unless marked."
        actions={<><Link className="adm-btn" href="/admin/finance/transactions#add">Add transaction</Link><Link className="adm-btn adm-btn-primary" href="/admin/finance/invoices/new">New invoice</Link></>} />
      <FinanceTabs current="/admin/finance" />
      <div className="con-kpis">
        <Kpi label="Cash position" value={inr(cash)} sub="income + capital − expenses − drawings" />
        <Kpi label={`Revenue FY ${fy.label}`} value={lakh(Number(tot?.fy_income ?? 0))} />
        <Kpi label={`Expenses FY ${fy.label}`} value={lakh(Number(tot?.fy_expense ?? 0))} />
        <Kpi label="Net this FY" value={<span style={{ color: net < 0 ? "var(--adm-danger)" : undefined }}>{lakh(net)}</span>} />
        <Kpi label="To collect" value={inr(Number(recv?.due ?? 0))} sub={`${recv?.n ?? 0} invoices · ${inr(Number(recv?.overdue ?? 0))} overdue`} />
        <Kpi label="Runway" value={burn > 0 ? `${Math.max(0, cash / burn).toFixed(1)} mo` : "–"} sub={`avg burn ${inr(burn)}/mo`} />
      </div>
      <div className="con-grid con-grid-2">
        <section className="con-card" style={{ gridColumn: "1 / -1" }}>
          <div className="con-card-head"><h2>Last 12 months</h2><span className="adm-muted" style={{ fontSize: "0.8rem" }}><span style={{ color: "var(--adm-ok)" }}>■</span> income <span style={{ color: "var(--accent)" }}>■</span> expenses</span></div>
          <MonthBars data={months.map((m) => ({ label: MON[Number(m.m.slice(5)) - 1], a: Number(m.income), b: Number(m.expense) }))} />
        </section>
        <section className="con-card">
          <h2>Where the money went (FY)</h2>
          {cats.length === 0 ? <p className="adm-muted">No expenses this year yet.</p> : (
            <table className="con-table"><tbody>{cats.map((c) => <tr key={c.category}><td>{c.category}</td><td className="con-num">{inr(c.total)}</td></tr>)}</tbody></table>
          )}
        </section>
        <section className="con-card">
          <h2>Event P&amp;L</h2>
          {events.length === 0 ? <p className="adm-muted">Link income and expenses to an event to see its profit or loss here.</p> : (
            <table className="con-table"><thead><tr><th>Event</th><th className="con-num">In</th><th className="con-num">Out</th><th className="con-num">Net</th></tr></thead>
              <tbody>{events.map((e) => { const n = Number(e.income) - Number(e.expense); return <tr key={e.id}><td><Link href={`/admin/events/${e.id}`}>{e.title}</Link></td><td className="con-num">{inr(e.income)}</td><td className="con-num">{inr(e.expense)}</td><td className="con-num" style={{ color: n < 0 ? "var(--adm-danger)" : "var(--adm-ok)" }}>{inr(n)}</td></tr>; })}</tbody></table>
          )}
        </section>
        <section className="con-card">
          <h2>Partners&apos; capital</h2>
          {partners.length === 0 ? <p className="adm-muted">Record money the founders put in as “Capital in”, with the partner&apos;s name.</p> : (
            <table className="con-table"><thead><tr><th>Partner</th><th className="con-num">Put in</th><th className="con-num">Drawn</th></tr></thead>
              <tbody>{partners.map((p) => <tr key={p.partner}><td>{p.partner}</td><td className="con-num">{inr(p.capital)}</td><td className="con-num">{inr(p.drawing)}</td></tr>)}</tbody></table>
          )}
        </section>
        <section className="con-card">
          <h2>GST this FY</h2>
          <dl className="con-dl">
            <dt>Collected on sales</dt><dd>{inr(Number(tot?.gst_collected ?? 0))}</dd>
            <dt>Paid on purchases</dt><dd>{inr(Number(tot?.gst_paid ?? 0))}</dd>
            <dt>Net payable</dt><dd><b>{inr(Number(tot?.gst_collected ?? 0) - Number(tot?.gst_paid ?? 0))}</b></dd>
          </dl>
          <p className="adm-muted" style={{ fontSize: "0.78rem", marginTop: 8 }}>A working figure for your CA, not a filing.</p>
        </section>
      </div>
    </>
  );
}
