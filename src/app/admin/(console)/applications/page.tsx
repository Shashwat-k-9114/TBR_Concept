import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { APP_STATUSES } from "@/lib/db/constants";
import { Empty, Head, Pill, ago } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function Applications({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; season?: string }> }) {
  await requireStaff();
  const { status, q, season } = await searchParams;
  const sb = await serverClient();
  let query = sb.from("applications").select("id,ref,full_name,email,college,industry,status,score,season,created_at").order("created_at", { ascending: false }).limit(1000);
  if (status) query = query.eq("status", status);
  if (season) query = query.eq("season", season);
  if (q) { const t = q.replace(/[%,()]/g, ""); query = query.or(`full_name.ilike.%${t}%,email.ilike.%${t}%,college.ilike.%${t}%,ref.ilike.%${t}%`); }
  const { data } = await query;
  const rows = data ?? [];
  return (
    <>
      <Head title="Candidates" lede="Applications to pitch on the show. Students never pay; nobody is published without their consent."
        actions={<a className="adm-btn" href="/api/console/export?table=applications">Export CSV</a>} />
      <form className="con-filters" method="get">
        <input type="search" name="q" defaultValue={q} placeholder="Name, college, email, ref…" aria-label="Search" />
        <select name="status" defaultValue={status ?? ""} aria-label="Status"><option value="">All statuses</option>{APP_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select>
        <input name="season" defaultValue={season} placeholder="Season (S02)" style={{ maxWidth: 120 }} aria-label="Season" />
        <button className="adm-btn">Filter</button><span className="adm-spacer" /><span className="adm-muted">{rows.length}</span>
      </form>
      {rows.length === 0 ? <Empty title="No applications yet">They arrive here from the candidate form.</Empty> : (
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th>Candidate</th><th>College</th><th className="adm-hide-sm">Industry</th><th>Status</th><th className="con-num">Score</th><th className="adm-hide-sm">Applied</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td><Link href={`/admin/applications/${r.id}`}>{r.full_name}</Link><br /><small className="adm-muted">{r.ref} · {r.season}</small></td>
              <td>{r.college}</td><td className="adm-hide-sm">{r.industry}</td><td><Pill v={r.status} /></td><td className="con-num">{r.score ?? "–"}</td><td className="adm-hide-sm adm-nowrap">{ago(r.created_at)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
