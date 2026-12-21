import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { updateTalentRequest } from "@/lib/actions/talent";
import { REQUEST_KINDS, REQUEST_STATUS } from "@/lib/talent/queries";
import { Empty, Head, Kpi, Pill, ago } from "@/components/console/ui";

export const dynamic = "force-dynamic";

/** Every recruiter ask, brokered by the team. Candidate contact details are shown here only, never in the recruiter portal. */
export default async function Introductions({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff();
  const { status } = await searchParams;
  const rows = await q<{ id: string; ref: string; kind: keyof typeof REQUEST_KINDS; status: string; role_title: string | null; message: string | null; team_notes: string | null; created_at: string;
    company: string | null; asked_by: string | null; app_id: string; cand: string; cand_email: string; cand_phone: string | null }>(
    `select t.id, t.ref, t.kind, t.status, t.role_title, t.message, t.team_notes, t.created_at, o.name as company, u.email as asked_by,
            a.id as app_id, a.full_name as cand, a.email as cand_email, a.phone as cand_phone
     from talent_requests t join applications a on a.id = t.application_id left join organisations o on o.id = t.org_id left join users u on u.id = t.requested_by
     where ($1::text is null or t.status = $1) order by (t.status = 'new') desc, t.created_at desc limit 500`, [status || null]);
  const open = rows.filter((r) => ["new", "asked_candidate", "candidate_yes"].includes(r.status)).length;
  return (
    <>
      <Head title="Introductions" lede="Recruiters ask through the talent pool; the team asks the candidate, then connects them. Work the 'new' ones first." />
      <div className="con-kpis"><Kpi label="Open" value={open} /><Kpi label="Waiting on us" value={rows.filter((r) => r.status === "new").length} /><Kpi label="Candidate said yes" value={rows.filter((r) => r.status === "candidate_yes").length} /><Kpi label="Introduced" value={rows.filter((r) => r.status === "connected").length} /></div>
      <form className="con-filters" method="get"><select name="status" defaultValue={status ?? ""} aria-label="Status"><option value="">All</option>{Object.entries(REQUEST_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button className="adm-btn">Filter</button></form>
      {rows.length === 0 ? <Empty title="No requests yet">They appear when a recruiter asks about a candidate in the talent pool. Give recruiters access under People → Portal access.</Empty> : (
        <div className="con-grid">
          {rows.map((r) => (
            <section key={r.id} className="con-card">
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
                <h2 style={{ margin: 0 }}>{r.company ?? r.asked_by} → <Link href={`/admin/applications/${r.app_id}`}>{r.cand}</Link></h2>
                <span><Pill v={r.status === "new" ? "new" : r.status === "connected" ? "done" : r.status === "candidate_no" ? "declined" : "in_progress"} /> <small className="adm-muted">{r.ref} · {ago(r.created_at)}</small></span>
              </div>
              <p><b>{REQUEST_KINDS[r.kind]?.label ?? r.kind}</b>{r.role_title ? ` · ${r.role_title}` : ""}</p>
              {r.message && <p className="adm-pre">{r.message}</p>}
              <p className="adm-muted">Candidate: <a href={`mailto:${r.cand_email}`}>{r.cand_email}</a>{r.cand_phone ? ` · ${r.cand_phone}` : ""} · Recruiter: {r.asked_by ? <a href={`mailto:${r.asked_by}`}>{r.asked_by}</a> : "–"}</p>
              <form action={updateTalentRequest.bind(null, r.id)} className="con-form" style={{ marginTop: 8 }}>
                <select name="status" defaultValue={r.status} aria-label="Status">{Object.entries(REQUEST_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <textarea name="team_notes" rows={2} defaultValue={r.team_notes ?? ""} placeholder="Notes for the team" aria-label="Team notes" />
                <div><button className="adm-btn adm-btn-primary">Save</button></div>
              </form>
              <p className="con-note">Setting “We have asked the candidate” shows the request in their portal with Yes and No buttons.</p>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
