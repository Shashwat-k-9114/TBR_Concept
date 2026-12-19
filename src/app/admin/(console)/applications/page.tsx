import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { like, q } from "@/lib/db/sql";
import { APP_STATUSES } from "@/lib/db/constants";
import { Empty, Head, Pill, ago } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function Applications({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; season?: string }> }) {
  await requireStaff();
  const { status, q: query, season } = await searchParams;
  const rows = await q<{ id: string; ref: string; full_name: string; email: string; college: string | null; industry: string | null; status: string; score: number | null; season: string; created_at: string }>(
    `select id, ref, full_name, email, college, industry, status, score, season, created_at from applications
     where ($1::text is null or status = $1) and ($2::text is null or season = $2)
       and ($3::text is null or full_name ilike $3 or email ilike $3 or college ilike $3 or ref ilike $3)
     order by created_at desc limit 1000`, [status || null, season || null, query ? like(query) : null]);
  return (
    <>
      <Head help="candidates" title="Candidates" lede="Applications to pitch on the show. Season 02 is paid (price to be announced); nobody is published without their consent."
        actions={<a className="adm-btn" href="/api/console/export?table=applications">Export CSV</a>} />
      <form className="con-filters" method="get">
        <input type="search" name="q" defaultValue={query} placeholder="Name, college, email, ref…" aria-label="Search" />
        <select name="status" defaultValue={status ?? ""} aria-label="Status"><option value="">All statuses</option>{APP_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select>
        <input name="season" defaultValue={season} placeholder="Season (S02)" style={{ maxWidth: 120 }} aria-label="Season" />
        <button className="adm-btn">Filter</button><span className="adm-spacer" /><span className="adm-muted">{rows.length}</span>
      </form>
      {rows.length === 0 ? <Empty title="No applications yet" action={{ href: "/admin/content/settings", label: "Check applications are open" }}>They arrive here from the candidate form on the website, but only while applications are switched on.</Empty> : (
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
