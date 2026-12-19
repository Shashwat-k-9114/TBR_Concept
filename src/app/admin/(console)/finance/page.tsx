import Link from "next/link";
import { requireFounder } from "@/lib/auth";
import { one, q } from "@/lib/db/sql";
import { fyOf } from "@/lib/finance";
import { Head, Kpi, inr, lakh } from "@/components/console/ui";
import { Ticker } from "@/components/finance/Ticker";
import { BalanceCard } from "@/components/finance/BalanceCard";
import { FlowChart } from "@/components/finance/FlowChart";
import { Passbook, type PassRow } from "@/components/finance/Passbook";
import { FinanceTabs } from "./tabs";

export const dynamic = "force-dynamic";

export default async function FinanceOverview() {
  await requireFounder();
  const fy = fyOf();
  const [tot, months, cats, events, recv, partners, flows, recent] = await Promise.all([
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
    // Net cash movement per month (same basis as the cash position), to draw the treasury line.
    q<{ m: string; flow: string }>(
      `select to_char(g.m, 'YYYY-MM') m,
              coalesce(sum(case t.kind when 'income' then t.amount_inr + t.gst_inr when 'capital' then t.amount_inr when 'expense' then -(t.amount_inr + t.gst_inr) when 'drawing' then -t.amount_inr end), 0) flow
       from generate_series(date_trunc('month', current_date) - interval '11 months', date_trunc('month', current_date), interval '1 month') g(m)
       left join transactions t on date_trunc('month', t.occurred_on) = g.m group by g.m order by g.m`),
    q<PassRow>("select id, kind, occurred_on::text, category, description, counterparty, (amount_inr + gst_inr)::float amount, method from transactions order by occurred_on desc, created_at desc limit 9"),
  ]);
  const cash = Number(tot?.income ?? 0) + Number(tot?.capital ?? 0) - Number(tot?.expense ?? 0) - Number(tot?.drawing ?? 0);
  const net = Number(tot?.fy_income ?? 0) - Number(tot?.fy_expense ?? 0);
  const burn = months.slice(-3).reduce((a, m) => a + Number(m.expense), 0) / 3;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  // Cash at the end of each month, walking back from today's position.
  const after = flows.map((_, i) => flows.slice(i + 1).reduce((a, f) => a + Number(f.flow), 0));
  const cashSeries = flows.map((_, i) => cash - after[i]);
  const prevCash = cashSeries[cashSeries.length - 2];
  const cashMove = prevCash ? (cash - prevCash) / Math.abs(prevCash) : null;
  const mi = (k: "income" | "expense", back: number) => Number(months[months.length - 1 - back]?.[k] ?? 0);
  const mv = (a: number, b: number) => (b ? (a - b) / b : null);
  const gstNet = Number(tot?.gst_collected ?? 0) - Number(tot?.gst_paid ?? 0);
  const label = (m: string) => MON[Number(m.slice(5)) - 1];

  return (
    <>
      <Head help="money" eyebrow={`Founders only · FY ${fy.label}`} title="Finance" lede="Every rupee in and out, linked to the deals, organisations and events in the CRM. Amounts exclude GST unless marked."
        actions={<><Link className="adm-btn" href="/admin/finance/transactions#add">Add transaction</Link><Link className="adm-btn adm-btn-primary" href="/admin/finance/invoices/new">New invoice</Link></>} />
      <FinanceTabs current="/admin/finance" />
      <Ticker items={[
        { label: "CASH", value: inr(cash), move: cashMove },
        { label: "IN THIS MONTH", value: inr(mi("income", 0)), move: mv(mi("income", 0), mi("income", 1)) },
        { label: "OUT THIS MONTH", value: inr(mi("expense", 0)), move: mv(mi("expense", 0), mi("expense", 1)), good: "down" },
        { label: `REVENUE FY${fy.label}`, value: lakh(Number(tot?.fy_income ?? 0)) },
        { label: `NET FY${fy.label}`, value: lakh(net) },
        { label: "RECEIVABLES", value: inr(Number(recv?.due ?? 0)) },
        { label: "OVERDUE", value: inr(Number(recv?.overdue ?? 0)) },
        { label: "BURN/MO", value: inr(burn) },
        { label: "RUNWAY", value: burn > 0 ? `${Math.max(0, cash / burn).toFixed(1)} MO` : "–" },
        { label: "GST NET", value: inr(gstNet) },
      ]} />
      <div className="fin-hero">
        <BalanceCard cash={inr(cash)} series={cashSeries} labels={flows.map((f) => label(f.m))} delta={cashMove} />
        <div className="con-kpis fin-kpis">
          <Kpi label={`Revenue FY ${fy.label}`} value={lakh(Number(tot?.fy_income ?? 0))} sub="excluding GST" />
          <Kpi label={`Expenses FY ${fy.label}`} value={lakh(Number(tot?.fy_expense ?? 0))} sub="excluding GST" />
          <Kpi label="Net this FY" value={<span data-good={net < 0 ? "bad" : "good"} className="fin-net">{lakh(net)}</span>} sub={net < 0 ? "spending more than earning" : "earning more than spending"} />
          <Kpi label="To collect" value={inr(Number(recv?.due ?? 0))} sub={`${recv?.n ?? 0} invoices · ${inr(Number(recv?.overdue ?? 0))} overdue`} />
          <Kpi label="Runway" value={burn > 0 ? `${Math.max(0, cash / burn).toFixed(1)} mo` : "–"} sub={`avg burn ${inr(burn)}/mo`} />
          <Kpi label="GST payable" value={inr(gstNet)} sub="working figure for your CA" />
        </div>
      </div>
      <div className="fin-main">
        <section className="con-card fin-flow-card">
          <div className="con-card-head"><h2>Cash flow, last 12 months</h2><span className="adm-muted c-mono" style={{ fontSize: "0.75rem" }}>INR · EX-GST</span></div>
          <FlowChart rows={months.map((m) => ({ label: label(m.m), income: Number(m.income), expense: Number(m.expense) }))} />
        </section>
        <section className="con-card fin-pass-card">
          <div className="con-card-head"><h2>Passbook</h2><Link href="/admin/finance/transactions#add" className="adm-btn adm-btn-small">+ Add</Link></div>
          {recent.length ? <Passbook rows={recent} /> : <p className="adm-muted">Nothing recorded yet. Add the first transaction and it appears here.</p>}
        </section>
      </div>
      <div className="con-grid con-grid-2 fin-terminal">
        <section className="con-card">
          <h2>Where the money went (FY)</h2>
          {cats.length === 0 ? <p className="adm-muted">No expenses this year yet.</p> : (
            <ul className="fin-split">{(() => { const all = cats.reduce((a, c) => a + Number(c.total), 0) || 1; return cats.map((c) => (
              <li key={c.category}><span>{c.category}</span><span className="fin-split-bar"><i style={{ width: `${(Number(c.total) / all) * 100}%` }} /></span><b className="c-mono">{inr(c.total)}</b><small className="c-mono">{((Number(c.total) / all) * 100).toFixed(1)}%</small></li>
            )); })()}</ul>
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
