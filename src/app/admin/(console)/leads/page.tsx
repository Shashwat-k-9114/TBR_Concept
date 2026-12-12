import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { LEAD_KINDS, STAGES, STAGE_LABEL, type Stage } from "@/lib/db/constants";
import { Empty, Head, Pill, ago, inr, when } from "@/components/console/ui";
import { ImportCsv } from "@/components/console/ImportCsv";

export const dynamic = "force-dynamic";

export default async function Leads({ searchParams }: { searchParams: Promise<{ stage?: string; kind?: string; q?: string }> }) {
  await requireStaff();
  const { stage, kind, q } = await searchParams;
  const sb = await serverClient();
  let query = sb.from("leads").select("id,ref,title,name,email,kind,stage,value_inr,product,next_action_on,created_at,organisations(name)").order("created_at", { ascending: false }).limit(500);
  if (stage) query = query.eq("stage", stage);
  if (kind) query = query.eq("kind", kind);
  if (q) query = query.or(`title.ilike.%${q.replace(/[%,()]/g, "")}%,name.ilike.%${q.replace(/[%,()]/g, "")}%,email.ilike.%${q.replace(/[%,()]/g, "")}%,ref.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const { data } = await query;
  const rows = data ?? [];
  const total = rows.reduce((a, r) => a + Number(r.value_inr), 0);

  return (
    <>
      <Head title="Leads" lede="Every sponsor, recruiter, campus, delegate and enquiry. Forms on the website land here automatically."
        actions={<><a className="adm-btn" href={`/api/console/export?table=leads`}>Export CSV</a><Link className="adm-btn adm-btn-primary" href="/admin/leads/new">New lead</Link></>} />
      <form className="con-filters" method="get">
        <input type="search" name="q" placeholder="Search name, email, ref…" defaultValue={q} aria-label="Search leads" />
        <select name="stage" defaultValue={stage ?? ""} aria-label="Stage"><option value="">All stages</option>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select>
        <select name="kind" defaultValue={kind ?? ""} aria-label="Type"><option value="">All types</option>{LEAD_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
        <button className="adm-btn" type="submit">Filter</button>
        <span className="adm-spacer" />
        <span className="adm-muted">{rows.length} leads · {inr(total)}</span>
      </form>
      {rows.length === 0 ? <Empty title="No leads match">Try another filter, add one by hand, or import a CSV.</Empty> : (
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th>Lead</th><th>Type</th><th>Stage</th><th className="con-num">Value</th><th className="adm-hide-sm">Next action</th><th className="adm-hide-sm">Added</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td><Link href={`/admin/leads/${r.id}`}>{r.title}</Link><br /><small className="adm-muted">{[r.name, r.email, (r.organisations as unknown as { name: string } | null)?.name].filter(Boolean).join(" · ")}</small></td>
              <td>{r.kind}</td><td><Pill v={r.stage as Stage} /></td><td className="con-num">{inr(r.value_inr)}</td>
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
