import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { one, q } from "@/lib/db/sql";
import { GATE2, OPEN_STAGES, STAGE_LABEL, STAGE_WEIGHT, type Stage } from "@/lib/db/constants";
import { daysUntil } from "@/lib/time";
import { Bar, Head, Kpi, Pill, ago, inr, lakh, when } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const me = await requireStaff();
  const [byStage, totals, apps, regs, money, due, recent, gate] = await Promise.all([
    q<{ stage: Stage; n: number; v: string }>("select stage, count(*)::int as n, coalesce(sum(value_inr), 0) as v from leads group by stage"),
    one<{ week: number }>("select count(*)::int as week from leads where created_at > now() - interval '7 days'"),
    q<{ status: string; n: number }>("select status, count(*)::int as n from applications group by status"),
    q<{ status: string; n: number }>("select status, count(*)::int as n from registrations group by status"),
    one<{ signed: string; cleared: string; lead_signed: string }>(
      `select coalesce((select sum(amount_inr) from sponsorships where status in ('signed', 'advance_cleared', 'paid')), 0) as signed,
              coalesce((select sum(cleared_inr) from sponsorships where status <> 'cancelled'), 0) as cleared,
              coalesce((select sum(value_inr) from leads where kind = 'sponsor' and stage in ('signed', 'cleared', 'won')
                         and not exists (select 1 from sponsorships s where s.lead_id = leads.id)), 0) as lead_signed`),
    q<{ id: string; title: string; next_action: string | null; next_action_on: string }>("select id, title, next_action, next_action_on from leads where next_action_on <= current_date and stage not in ('won', 'lost') order by next_action_on limit 8"),
    q<{ id: string; body: string; kind: string; created_at: string; lead_id: string | null }>("select id, body, kind, created_at, lead_id from activities order by created_at desc limit 10"),
    one<{ value: Partial<typeof GATE2> }>("select value from site_settings where key = 'gate2'"),
  ]);
  const [myTasks, week] = await Promise.all([
    q<{ id: string; title: string; due_on: string | null; lead_id: string | null }>("select id, title, due_on, lead_id from tasks where assignee_id = $1 and status <> 'done' order by due_on nulls last, created_at limit 8", [me.id]),
    q<{ id: string; title: string; status: string; scheduled_at: string; platforms: string[] }>("select id, title, status, scheduled_at, platforms from social_posts where scheduled_at between now() - interval '1 hour' and now() + interval '7 days' and status <> 'published' order by scheduled_at limit 8"),
  ]);
  const g = { ...GATE2, ...(gate?.value ?? {}) };
  const stageRow = (s: Stage) => byStage.find((r) => r.stage === s) ?? { n: 0, v: "0" };
  const openN = OPEN_STAGES.reduce((a, s) => a + stageRow(s).n, 0);
  const openV = OPEN_STAGES.reduce((a, s) => a + Number(stageRow(s).v), 0);
  const weighted = OPEN_STAGES.reduce((a, s) => a + Number(stageRow(s).v) * STAGE_WEIGHT[s], 0);
  const signed = Number(money?.signed ?? 0) + Number(money?.lead_signed ?? 0);
  const cleared = Number(money?.cleared ?? 0);
  const daysToGate = daysUntil(g.date);
  const count = (rows: { status: string; n: number }[], s?: string) => rows.filter((r) => !s || r.status === s).reduce((a, r) => a + r.n, 0);

  return (
    <>
      <Head eyebrow={`Hello, ${(me.full_name ?? me.email).split(/[ @]/)[0]}`} title="Dashboard" lede="Pipeline, candidates, events and what needs you today."
        actions={<><Link className="adm-btn" href="/admin/leads/new">New lead</Link><Link className="adm-btn adm-btn-primary" href="/admin/email">Send email</Link></>} />

      <div className="con-kpis">
        <Kpi label="Open pipeline" value={lakh(openV)} sub={`${openN} leads`} />
        <Kpi label="Weighted" value={lakh(weighted)} sub="by stage probability" />
        <Kpi label="New this week" value={totals?.week ?? 0} sub="leads" />
        <Kpi label="Applications" value={count(apps)} sub={`${count(apps, "received")} to review`} />
        <Kpi label="Registrations" value={count(regs)} sub={`${count(regs, "pending")} to approve`} />
      </div>

      <div className="con-grid con-grid-2">
        <section className="con-card">
          <div className="con-card-head"><h2>Gate 2 · Alignment Room 2027</h2><span className="con-pill" data-tone={daysToGate < 21 ? "bad" : "gold"}>{daysToGate > 0 ? `${daysToGate} days` : "today"}</span></div>
          <p className="adm-muted" style={{ fontSize: "0.85rem" }}>Decision on {when(g.date)}. Proceed with the full venue only if both lines are met; otherwise switch to the fallback plan.</p>
          <p style={{ marginTop: 14 }}><b>{inr(signed)}</b> signed of {inr(g.signedTarget)} <span className="adm-muted">({inr(g.signedWithLevers)} with all levers)</span></p>
          <Bar value={signed} target={g.signedTarget} ok={signed >= g.signedTarget} />
          <p style={{ marginTop: 12 }}><b>{inr(cleared)}</b> cleared of {inr(g.clearedTarget)}</p>
          <Bar value={cleared} target={g.clearedTarget} ok={cleared >= g.clearedTarget} />
          <Link href="/admin/sponsorships" className="adm-link" style={{ fontSize: "0.85rem" }}>Manage sponsorships →</Link>
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>Pipeline by stage</h2><Link href="/admin/pipeline" className="adm-link">Board →</Link></div>
          <table className="con-table"><tbody>
            {OPEN_STAGES.map((s) => (
              <tr key={s}><td><Link href={`/admin/leads?stage=${s}`}>{STAGE_LABEL[s]}</Link></td><td className="con-num">{stageRow(s).n}</td><td className="con-num">{inr(stageRow(s).v)}</td></tr>
            ))}
          </tbody></table>
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>Due today or overdue</h2></div>
          {due.length === 0 ? <p className="adm-muted">Nothing overdue.</p> : (
            <ul className="con-timeline">{due.map((d) => (
              <li key={d.id}><time>{when(d.next_action_on)}</time><Link href={`/admin/leads/${d.id}`}>{d.title}</Link><br /><span className="adm-muted">{d.next_action}</span></li>
            ))}</ul>
          )}
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>My tasks</h2><Link href="/admin/tasks" className="adm-link">All tasks →</Link></div>
          {myTasks.length === 0 ? <p className="adm-muted">Nothing assigned to you.</p> : (
            <ul className="con-timeline">{myTasks.map((t) => (
              <li key={t.id}><time>{t.due_on ? `due ${when(t.due_on)}` : "no date"}</time>{t.lead_id ? <Link href={`/admin/leads/${t.lead_id}`}>{t.title}</Link> : t.title}</li>
            ))}</ul>
          )}
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>Posting this week</h2><Link href="/admin/social" className="adm-link">Calendar →</Link></div>
          {week.length === 0 ? <p className="adm-muted">Nothing scheduled for the next 7 days.</p> : (
            <ul className="con-timeline">{week.map((p) => (
              <li key={p.id}><time>{when(p.scheduled_at, true)} · {p.platforms.join(", ")}</time><Link href={`/admin/social/${p.id}`}>{p.title}</Link> <Pill v={p.status} /></li>
            ))}</ul>
          )}
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>Recent activity</h2><Link href="/admin/activity" className="adm-link">Everything →</Link></div>
          {recent.length === 0 ? <p className="adm-muted">Activity from forms, emails and the team appears here.</p> : (
            <ul className="con-timeline">{recent.map((a) => (
              <li key={a.id} data-kind={a.kind}><time>{ago(a.created_at)} · {a.kind}</time>{a.lead_id ? <Link href={`/admin/leads/${a.lead_id}`}>{a.body}</Link> : a.body}</li>
            ))}</ul>
          )}
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>Candidates</h2><Link href="/admin/applications" className="adm-link">Review →</Link></div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {["received", "screening", "shortlisted", "selected", "not_selected"].map((s) => (
              <Link key={s} href={`/admin/applications?status=${s}`} style={{ textDecoration: "none" }}><Pill v={s} /> <b>{count(apps, s)}</b></Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
