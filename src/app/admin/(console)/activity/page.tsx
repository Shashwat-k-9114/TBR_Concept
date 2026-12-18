import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { Head, ago, when, say } from "@/components/console/ui";

export const dynamic = "force-dynamic";

const LINK: Record<string, string> = { lead: "/admin/leads/", invoice: "/admin/finance/invoices/", campaign: "/admin/campaigns/", post: "/admin/social/", event: "/admin/events/", application: "/admin/applications/" };
const ICON: Record<string, string> = { lead: "◆", invoice: "₹", transaction: "₹", campaign: "✉", whatsapp: "✆", post: "▣", event: "◷", task: "✓", application: "★", team: "⚑", system: "·" };

export default async function Activity({ searchParams }: { searchParams: Promise<{ who?: string; what?: string; days?: string }> }) {
  const me = await requireStaff();
  const { who, what, days = "14" } = await searchParams;
  const founder = me.role === "founder";
  const [rows, people, stats] = await Promise.all([
    q<{ at: string; actor: string | null; entity: string; entity_id: string | null; summary: string }>(
      `select * from (
         select a.created_at at, coalesce(u.full_name, u.email) actor, a.entity, a.entity_id, a.summary, a.actor_id
           from audit_log a left join users u on u.id = a.actor_id where ($4 or a.entity not in ('transaction', 'invoice', 'settings'))
         union all
         select x.created_at, coalesce(u.full_name, u.email, 'Website'), 'lead', x.lead_id, x.body, x.actor_id
           from activities x left join users u on u.id = x.actor_id
       ) f
       where at > now() - make_interval(days => $1) and ($2::uuid is null or actor_id = $2) and ($3::text is null or entity = $3)
       order by at desc limit 400`, [Math.min(365, Number(days) || 14), who || null, what || null, founder]),
    q<{ id: string; label: string }>("select id, coalesce(full_name, email) label from users where role in ('founder', 'team', 'editor') order by 2"),
    q<{ actor: string; n: number; done: number }>(
      `select coalesce(u.full_name, u.email) actor, count(a.id)::int n,
              (select count(*)::int from tasks t where t.assignee_id = u.id and t.completed_at > now() - interval '7 days') done
       from users u left join audit_log a on a.actor_id = u.id and a.created_at > now() - interval '7 days'
       where u.role in ('founder', 'team', 'editor') group by u.id order by n desc`),
  ]);
  return (
    <>
      <Head title="Activity" lede="Everything the team and the website did: leads, emails, WhatsApp, posts, events, tasks and money (money only for founders)." />
      <section className="con-card" style={{ marginBottom: 16 }}>
        <h2>This week</h2>
        <div className="con-kpis" style={{ marginBottom: 0 }}>{stats.map((s) => <div key={s.actor} className="con-kpi"><span>{s.actor}</span><b>{s.n}</b><small>actions · {s.done} tasks done</small></div>)}</div>
      </section>
      <form className="con-filters" method="get">
        <select name="who" defaultValue={who ?? ""} aria-label="Person"><option value="">Everyone</option>{people.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        <select name="what" defaultValue={what ?? ""} aria-label="Type"><option value="">Everything</option>{["lead", "campaign", "whatsapp", "post", "event", "task", "application", ...(founder ? ["invoice", "transaction"] : []), "team"].map((k) => <option key={k} value={k}>{say(k)}</option>)}</select>
        <select name="days" defaultValue={days} aria-label="Period"><option value="1">Today</option><option value="7">7 days</option><option value="14">14 days</option><option value="30">30 days</option><option value="90">90 days</option></select>
        <button className="adm-btn">Filter</button>
      </form>
      <section className="con-card">
        {rows.length === 0 ? <p className="adm-muted">Nothing in this period.</p> : (
          <ul className="con-timeline">{rows.map((r, i) => {
            const d = when(r.at);
            const head = i === 0 || when(rows[i - 1].at) !== d ? (<li key={`d${i}`} data-kind="system" style={{ borderLeft: 0, paddingLeft: 0, marginLeft: 0 }}><b>{d}</b></li>) : null;
            const href = r.entity_id && LINK[r.entity] ? `${LINK[r.entity]}${r.entity_id}` : null;
            return [head, (
              <li key={i} data-kind={r.entity === "system" ? "system" : undefined}>
                <time>{ago(r.at)} · {r.actor ?? "System"} · {ICON[r.entity] ?? "·"} {r.entity}</time>
                {href ? <Link href={href}>{r.summary}</Link> : r.summary}
              </li>
            )];
          })}</ul>
        )}
      </section>
    </>
  );
}
