import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { like, q } from "@/lib/db/sql";
import { LEAD_KINDS, STAGES, STAGE_LABEL, type Stage } from "@/lib/db/constants";
import { Empty, Head, Pill, ago, inr, when, say } from "@/components/console/ui";
import { ImportCsv } from "@/components/console/ImportCsv";

export const dynamic = "force-dynamic";

export default async function Leads({ searchParams }: { searchParams: Promise<{ stage?: string; kind?: string; q?: string; due?: string }> }) {
  await requireStaff();
  const { stage, kind, q: q_, due } = await searchParams;
  const rows = await q<{ id: string; ref: string | null; title: string; name: string | null; email: string | null; kind: string; stage: Stage; value_inr: string; next_action_on: string | null; created_at: string; org: string | null }>(
    `select l.id, l.ref, l.title, l.name, l.email, l.kind, l.stage, l.value_inr, l.next_action_on, l.created_at, o.name as org
     from leads l left join organisations o on o.id = l.org_id
     where ($1::text is null or l.stage::text = $1) and ($2::text is null or l.kind::text = $2)
       and ($3::text is null or l.title ilike $3 or l.name ilike $3 or l.email ilike $3 or l.ref ilike $3 or o.name ilike $3)
       and (not $4 or (l.next_action_on <= current_date and l.stage not in ('won', 'lost')))
     order by case when $4 then l.next_action_on end, l.created_at desc limit 500`, [stage || null, kind || null, q_ ? like(q_) : null, due === "1"]);
  const total = rows.reduce((a, r) => a + Number(r.value_inr), 0);

  return (
    <>
      <Head help="leads" title="Leads" lede="Every sponsor, recruiter, campus, delegate and enquiry. Forms on the website land here automatically."
        actions={<><a className="adm-btn" href={`/api/console/export?table=leads`}>Export CSV</a><Link className="adm-btn adm-btn-primary" href="/admin/leads/new">New lead</Link></>} />
      <form className="con-filters" method="get">
        <input type="search" name="q" placeholder="Search name, email, ref…" defaultValue={q_} aria-label="Search leads" />
        <select name="stage" defaultValue={stage ?? ""} aria-label="Stage"><option value="">All stages</option>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select>
        <select name="kind" defaultValue={kind ?? ""} aria-label="Type"><option value="">All types</option>{LEAD_KINDS.map((k) => <option key={k} value={k}>{say(k)}</option>)}</select>
        <button className="adm-btn" type="submit">Filter</button>
        <span className="adm-spacer" />
        <span className="adm-muted">{rows.length} leads · {inr(total)}</span>
      </form>
      {rows.length === 0 ? <Empty title="No leads match" action={{ href: "/admin/leads/new", label: "Add a lead" }}>Try another filter, add one by hand, or import a CSV.</Empty> : (
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th>Lead</th><th>Type</th><th>Stage</th><th className="con-num">Value</th><th className="adm-hide-sm">Next action</th><th className="adm-hide-sm">Added</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td><Link href={`/admin/leads/${r.id}`}>{r.title}</Link><br /><small className="adm-muted">{[r.name, r.email, r.org].filter(Boolean).join(" · ")}</small></td>
              <td>{r.kind}</td><td><Pill v={r.stage} /></td><td className="con-num">{inr(r.value_inr)}</td>
              <td className="adm-hide-sm">{when(r.next_action_on)}</td><td className="adm-hide-sm adm-nowrap">{ago(r.created_at)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <section className="con-card" style={{ marginTop: 18 }}>
        <h2>Import leads from CSV</h2>
        <p className="adm-muted" style={{ fontSize: "0.85rem", margin: "6px 0 12px" }}>Headers recognised: title, kind, contact, email, phone, product, value, stage. Up to 2,000 rows.</p>
        <ImportCsv kind="leads" />
      </section>
    </>
  );
}
