import Link from "next/link";
import { requireRecruiter } from "@/lib/talent/access";
import { REQUEST_KINDS, REQUEST_STATUS } from "@/lib/talent/queries";
import { q } from "@/lib/db/sql";
import { PortalShell } from "@/components/portal/PortalShell";
import { portalNav } from "@/components/portal/nav";
import { when } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function MyRequests() {
  const me = await requireRecruiter();
  const rows = await q<{ ref: string; kind: keyof typeof REQUEST_KINDS; status: string; role_title: string | null; created_at: string; updated_at: string; cand: string; cand_ref: string }>(
    `select t.ref, t.kind, t.status, t.role_title, t.created_at, t.updated_at, a.full_name as cand, a.ref as cand_ref
     from talent_requests t join applications a on a.id = t.application_id
     where ($1::uuid is not null and t.org_id = $1) or t.requested_by = $2 order by t.created_at desc limit 300`, [me.org_id, me.id]);
  return (
    <PortalShell who={me.org_name ?? me.email} items={portalNav(me.role)} current="/portal/talent/requests" eyebrow="Recruiter" title="Your requests"
      lede="Every request your team has sent, and where it stands. We update these as we talk to each candidate.">
      {rows.length === 0 ? <div className="pt-panel"><h2>Nothing sent yet</h2><p>Open a candidate in the <Link href="/portal/talent">talent pool</Link> and ask us to introduce you.</p></div> : (
        <div className="pt-panel pt-scroll"><table className="pt-table">
          <thead><tr><th>Candidate</th><th>Request</th><th>Role</th><th>Status</th><th>Sent</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.ref}><td><Link href={`/portal/talent/${r.cand_ref}`}>{r.cand}</Link><br /><small className="adm-muted">{r.ref}</small></td>
              <td>{REQUEST_KINDS[r.kind]?.short ?? r.kind}</td><td>{r.role_title ?? "–"}</td><td>{REQUEST_STATUS[r.status] ?? r.status}</td><td className="adm-nowrap">{when(r.created_at)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </PortalShell>
  );
}
