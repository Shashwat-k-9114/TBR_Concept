import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { one, q } from "@/lib/db/sql";
import { GATE2, OPEN_STAGES, STAGE_LABEL, STAGE_WEIGHT, type Stage } from "@/lib/db/constants";
import { daysUntil, istDate, istHour } from "@/lib/time";
import { platformShort } from "@/lib/social";
import { setupChecklist } from "@/lib/setup";
import { Bar, Kpi, Pill, ago, inr, lakh, when } from "@/components/console/ui";

export const dynamic = "force-dynamic";

type Item = { kind: string; id: string; title: string; sub: string | null; at: string | null; href: string; late: boolean };

export default async function OpsCenter({ searchParams }: { searchParams: Promise<{ team?: string; founders?: string }> }) {
  const sp = await searchParams;
  const me = await requireStaff("editor");
  const team = me.role === "founder" || me.role === "team";
  const founder = me.role === "founder";
  const today = istDate();

  // ---- What needs someone today, across every module.
  const [agenda, attention, week, myTasks, upcoming, money] = await Promise.all([
    q<Item>(
      `select * from (
         select 'Task' as kind, t.id, t.title, coalesce(l.title, e.title) as sub, t.due_on::text as at, '/admin/tasks' as href, t.due_on < $2::date as late
           from tasks t left join leads l on l.id = t.lead_id left join events e on e.id = t.event_id
           where t.status <> 'done' and t.due_on <= $2::date and (t.assignee_id = $1 or ($3 and t.assignee_id is null))
         union all
         select 'Follow-up', id, title, next_action, next_action_on::text, '/admin/leads/' || id, next_action_on < $2::date
           from leads where $3 and next_action_on <= $2::date and stage not in ('won', 'lost')
         union all
         select 'Post', id, title, status || ' · ' || array_to_string(platforms, ','), scheduled_at::text, '/admin/social/' || id, scheduled_at < now() and status <> 'published'
           from social_posts where status not in ('published', 'idea') and (scheduled_at at time zone 'Asia/Kolkata')::date <= $2::date and scheduled_at > now() - interval '3 days'
         union all
         select 'Campaign', id, name, channel || ' · ' || status, scheduled_at::text, '/admin/campaigns/' || id, false
           from campaigns where $3 and status = 'scheduled' and (scheduled_at at time zone 'Asia/Kolkata')::date = $2::date
         union all
         select 'Event', id, title, venue, starts_at::text, '/admin/events/' || id, false
           from events where $3 and (starts_at at time zone 'Asia/Kolkata')::date = $2::date
       ) x order by late desc, at nulls last limit 30`, [me.id, today, team]),
    one<Record<string, number>>(
      `select
         (select count(*)::int from leads where $1 and next_action_on < $3::date and stage not in ('won', 'lost')) followups,
         (select count(*)::int from applications where $1 and status = 'received') apps,
         (select count(*)::int from registrations where $1 and status = 'pending') regs,
         (select count(*)::int from social_posts where status = 'review') review,
         (select count(*)::int from social_posts where status = 'failed') + (select count(*)::int from campaigns where $1 and status = 'failed') failed,
         (select count(*)::int from (select distinct on (phone) phone, direction, created_at from wa_messages where $1 order by phone, created_at desc) w
            where w.direction = 'in' and w.created_at > now() - interval '24 hours') wa,
         (select count(*)::int from invoices where $2 and status in ('sent', 'part_paid') and due_on < $3::date) overdue_inv,
         (select count(*)::int from tasks where assignee_id = $4 and status <> 'done' and due_on < $3::date) late_tasks`,
      [team, founder, today, me.id]),
    q<{ day: string; posts: number; tasks: number; events: number }>(
      `select d::date::text as day,
         (select count(*)::int from social_posts p where (p.scheduled_at at time zone 'Asia/Kolkata')::date = d::date and p.status <> 'idea') posts,
         (select count(*)::int from tasks t where t.due_on = d::date and t.status <> 'done' and (t.assignee_id = $2 or $3)) tasks,
         (select count(*)::int from events e where (e.starts_at at time zone 'Asia/Kolkata')::date = d::date) events
       from generate_series($1::date, $1::date + 6, interval '1 day') d`, [today, me.id, team]),
    q<{ id: string; title: string; due_on: string | null; lead_id: string | null; priority: string }>("select id, title, due_on, lead_id, priority from tasks where assignee_id = $1 and status <> 'done' order by due_on nulls last, created_at limit 6", [me.id]),
    q<{ id: string; title: string; status: string; scheduled_at: string; platforms: string[] }>("select id, title, status, scheduled_at, platforms from social_posts where scheduled_at between now() and now() + interval '7 days' and status <> 'published' order by scheduled_at limit 6"),
    founder ? one<{ inc: string; exp: string; due: string }>(
      `select coalesce(sum(amount_inr) filter (where kind = 'income'), 0) inc, coalesce(sum(amount_inr) filter (where kind = 'expense'), 0) exp,
              (select coalesce(sum(round(amount_inr * (1 + case when tax_mode = 'none' then 0 else gst_rate end), 2) - paid_inr), 0) from invoices where status in ('sent', 'part_paid')) due
       from transactions where occurred_on >= date_trunc('month', $1::date)`, [today]) : Promise.resolve(null),
  ]);

  // ---- Team-only pipeline numbers.
  const [byStage, totals, apps, regs, sums, recent, gate] = team ? await Promise.all([
    q<{ stage: Stage; n: number; v: string }>("select stage, count(*)::int as n, coalesce(sum(value_inr), 0) as v from leads group by stage"),
    one<{ week: number }>("select count(*)::int as week from leads where created_at > now() - interval '7 days'"),
    q<{ status: string; n: number }>("select status, count(*)::int as n from applications group by status"),
    q<{ status: string; n: number }>("select status, count(*)::int as n from registrations group by status"),
    one<{ signed: string; cleared: string; lead_signed: string }>(
      `select coalesce((select sum(amount_inr) from sponsorships where status in ('signed', 'advance_cleared', 'paid')), 0) as signed,
              coalesce((select sum(cleared_inr) from sponsorships where status <> 'cancelled'), 0) as cleared,
              coalesce((select sum(value_inr) from leads where kind = 'sponsor' and stage in ('signed', 'cleared', 'won')
                         and not exists (select 1 from sponsorships s where s.lead_id = leads.id)), 0) as lead_signed`),
    q<{ id: string; body: string; kind: string; created_at: string; lead_id: string | null }>("select id, body, kind, created_at, lead_id from activities order by created_at desc limit 8"),
    one<{ value: Partial<typeof GATE2> }>("select value from site_settings where key = 'gate2'"),
  ]) : [[], null, [], [], null, [], null] as const;

  const g = { ...GATE2, ...(gate?.value ?? {}) };
  const stageRow = (s: Stage) => byStage.find((r) => r.stage === s) ?? { n: 0, v: "0" };
  const openN = OPEN_STAGES.reduce((a, s) => a + stageRow(s).n, 0);
  const openV = OPEN_STAGES.reduce((a, s) => a + Number(stageRow(s).v), 0);
  const weighted = OPEN_STAGES.reduce((a, s) => a + Number(stageRow(s).v) * STAGE_WEIGHT[s], 0);
  const signed = Number(sums?.signed ?? 0) + Number(sums?.lead_signed ?? 0);
  const cleared = Number(sums?.cleared ?? 0);
  const daysToGate = daysUntil(g.date);
  const count = (rows: readonly { status: string; n: number }[], s?: string) => rows.filter((r) => !s || r.status === s).reduce((a, r) => a + r.n, 0);
  const a = attention ?? {};
  const flags = [
    { n: a.late_tasks, label: "of your tasks are late", href: "/admin/tasks", show: true },
    { n: a.followups, label: "follow-ups overdue", href: "/admin/leads?due=1", show: team },
    { n: a.wa, label: "WhatsApp chats waiting for a reply", href: "/admin/whatsapp", show: team },
    { n: a.apps, label: "applications to review", href: "/admin/applications?status=received", show: team },
    { n: a.regs, label: "registrations to approve", href: "/admin/events", show: team },
    { n: a.review, label: "posts waiting for approval", href: "/admin/social?view=board", show: true },
    { n: a.overdue_inv, label: "invoices past due", href: "/admin/finance/invoices", show: founder },
    { n: a.failed, label: "failed sends or posts", href: "/admin/social?view=board", show: true },
  ].filter((f) => f.show && f.n > 0);
  const actions = [
    { href: "/admin/leads/new", label: "Lead", show: team },
    { href: "/admin/tasks#new", label: "Task", show: true },
    { href: "/admin/social/new", label: "Post", show: true },
    { href: "/admin/social/library#log", label: "Live link", show: true },
    { href: "/admin/finance/transactions#add", label: "Expense", show: founder },
    { href: "/admin/finance/invoices/new", label: "Invoice", show: founder },
    { href: "/admin/campaigns/new?channel=email", label: "Email blast", show: team },
    { href: "/admin/checkin", label: "Check-in", show: team },
  ].filter((x) => x.show);
  const hour = istHour();
  const setup = team ? await setupChecklist(founder) : null;
  const todo = setup?.items.filter((i) => !i.done) ?? [];
  const required = setup?.items.filter((i) => !i.optional) ?? [];
  const doneCount = required.filter((i) => i.done).length;
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", timeZone: "UTC" });
  return (
    <>
      <section className="today-hero">
        <div className="today-copy">
          <p className="adm-eyebrow">{new Date(`${today}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</p>
          <h1 className="today-hi"><span className="c-serif">{hello},</span> {(me.full_name ?? me.email).split(/[ @]/)[0]}</h1>
          <p className="today-lede">Everything that needs the company today, in one place.</p>
          <div className="today-glance">
            <span><b className="c-num">{agenda.length}</b>on today</span>
            <span><b className="c-num">{flags.reduce((x, f) => x + f.n, 0)}</b>need attention</span>
            {team && <span><b className="c-num">{lakh(openV)}</b>open pipeline</span>}
            {founder && money && <span><b className="c-num">{lakh(Number(money.inc))}</b>in this month</span>}
          </div>
        </div>
        <div className="today-orb" aria-hidden>
          <i className="r1" /><i className="r2" /><i className="r3" />
          <span className="core"><img src="/brand/show-emblem-96.webp" alt="" width={72} height={72} /></span>
        </div>
      </section>

      {(sp.team || sp.founders) && <p className="con-note" role="status" style={{ marginBottom: 12 }}>{sp.founders ? "Finance is visible to founders only." : "That section is for the core team. Ask a founder if you need it."}</p>}
      {setup?.health.map((h) => (
        <div key={h.text} className="con-banner" data-tone={h.tone}><div><b>{h.text}</b></div><Link href={h.href} className="adm-btn">{h.cta}</Link></div>
      ))}

      {todo.length > 0 && (
        <details className="con-card con-setup con-collapse" open={doneCount < Math.ceil(required.length / 2) || todo.some((i) => i.id === "email")}>
          <summary>
            <div><h2>Get the company set up</h2><small className="adm-muted">{doneCount} of {required.length} done</small></div>
          </summary>
          <div className="con-progress" role="progressbar" aria-valuemin={0} aria-valuemax={required.length} aria-valuenow={doneCount}><i style={{ width: `${(doneCount / required.length) * 100}%` }} /></div>
          <ol className="con-steps">
            {todo.map((i) => (
              <li key={i.id}>
                <span className="con-tick" aria-hidden />
                <div><b>{i.title}</b><small>{i.why}</small></div>
                <Link href={i.href} className="adm-btn adm-btn-small">{i.cta}</Link>
              </li>
            ))}
            {setup!.items.some((i) => i.done) && (
              <li data-done>
                <span className="con-tick" aria-hidden>✓</span>
                <div><small>Done: {setup!.items.filter((i) => i.done).map((i) => i.title.replace(/ \(optional\)$/, "").toLowerCase()).join(", ")}.</small></div>
              </li>
            )}
          </ol>
        </details>
      )}

      <nav className="con-quick" aria-label="Quick add">
        {actions.map((x) => <Link key={x.href} href={x.href} className="con-quick-btn"><span aria-hidden>＋</span>{x.label}</Link>)}
      </nav>

      {flags.length > 0 && (
        <section className="con-flags" aria-label="Needs attention">
          {flags.map((f) => <Link key={f.label} href={f.href} className="con-flag"><b>{f.n}</b><span>{f.label}</span></Link>)}
        </section>
      )}

      <div className="con-ops">
        <section className="con-card con-today">
          <div className="con-card-head"><h2>Today</h2><span className="adm-muted" style={{ fontSize: "0.8rem" }}>{agenda.length ? `${agenda.length} item${agenda.length === 1 ? "" : "s"}` : ""}</span></div>
          {agenda.length === 0 ? <p className="adm-muted">Nothing due today. A good day to get ahead.</p> : (
            <ul className="con-list con-list-flush">
              {agenda.map((x) => (
                <li key={`${x.kind}-${x.id}`} data-late={x.late || undefined}>
                  <Link href={x.href} className="con-list-main">
                    <span className="con-kind" data-k={x.kind}>{x.kind}</span>
                    <b>{x.title}</b>
                    <small className="adm-muted">{x.late ? "Overdue · " : ""}{x.at ? (x.at.length > 10 ? when(x.at, true) : when(x.at)) : ""}{x.sub ? ` · ${x.sub}` : ""}</small>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>Next 7 days</h2><Link href="/admin/social" className="adm-link">Calendar →</Link></div>
          <div className="con-week">
            {week.map((d) => (
              <Link key={d.day} href={`/admin/social?m=${d.day.slice(0, 7)}`} className="con-day" data-today={d.day === today || undefined}>
                <b>{dayLabel(d.day)}</b>
                {d.events > 0 && <span data-k="Event">{d.events} event{d.events > 1 ? "s" : ""}</span>}
                {d.posts > 0 && <span data-k="Post">{d.posts} post{d.posts > 1 ? "s" : ""}</span>}
                {d.tasks > 0 && <span data-k="Task">{d.tasks} task{d.tasks > 1 ? "s" : ""}</span>}
                {!d.events && !d.posts && !d.tasks && <small className="adm-muted">clear</small>}
              </Link>
            ))}
          </div>
          {upcoming.length > 0 && (
            <ul className="con-list con-list-flush" style={{ marginTop: 10 }}>
              {upcoming.map((p) => (
                <li key={p.id}><Link href={`/admin/social/${p.id}`} className="con-list-main"><b>{p.title}</b><small className="adm-muted">{when(p.scheduled_at, true)} · {p.platforms.map(platformShort).join(" ")} · {p.status}</small></Link></li>
              ))}
            </ul>
          )}
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>My tasks</h2><Link href="/admin/tasks" className="adm-link">Board →</Link></div>
          {myTasks.length === 0 ? <p className="adm-muted">Nothing assigned to you.</p> : (
            <ul className="con-list con-list-flush">{myTasks.map((t) => (
              <li key={t.id}><Link href={t.lead_id ? `/admin/leads/${t.lead_id}` : "/admin/tasks"} className="con-list-main"><b>{t.title}</b><small className="adm-muted">{t.due_on ? `due ${when(t.due_on)}` : "no date"}{t.priority === "high" ? " · high priority" : ""}</small></Link></li>
            ))}</ul>
          )}
        </section>

        {founder && money && (
          <section className="con-card">
            <div className="con-card-head"><h2>Money this month</h2><Link href="/admin/finance" className="adm-link">Finance →</Link></div>
            <div className="con-kpis" style={{ marginBottom: 0 }}>
              <Kpi label="In" value={lakh(Number(money.inc))} />
              <Kpi label="Out" value={lakh(Number(money.exp))} />
              <Kpi label="Owed to us" value={lakh(Number(money.due))} />
            </div>
          </section>
        )}
      </div>

      {team && (
        <>
          <h2 className="con-section">Pipeline and programme</h2>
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
      )}
    </>
  );
}
