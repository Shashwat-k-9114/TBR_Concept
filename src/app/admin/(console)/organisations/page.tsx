import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { createOrg } from "@/lib/actions/crm";
import { ORG_KINDS } from "@/lib/db/constants";
import { Empty, Field, Head } from "@/components/console/ui";
import { ImportCsv } from "@/components/console/ImportCsv";

export const dynamic = "force-dynamic";

export default async function Orgs({ searchParams }: { searchParams: Promise<{ kind?: string; q?: string }> }) {
  await requireStaff();
  const { kind, q } = await searchParams;
  const sb = await serverClient();
  let query = sb.from("organisations").select("id,name,kind,city,segment,priority,website,contacts(count),leads(count)").order("name").limit(2000);
  if (kind) query = query.eq("kind", kind);
  if (q) query = query.ilike("name", `%${q.replace(/[%,()]/g, "")}%`);
  const { data } = await query;
  const rows = data ?? [];
  const count = (x: unknown) => (Array.isArray(x) ? (x[0] as { count: number })?.count ?? 0 : 0);
  return (
    <>
      <Head title="Organisations" lede="Colleges, companies, sponsors, media and associations, with their contacts. Import the prospect databases as CSV."
        actions={<a className="adm-btn" href="/api/console/export?table=organisations">Export CSV</a>} />
      <form className="con-filters" method="get">
        <input type="search" name="q" defaultValue={q} placeholder="Search" aria-label="Search" />
        <select name="kind" defaultValue={kind ?? ""} aria-label="Type"><option value="">All types</option>{ORG_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
        <button className="adm-btn">Filter</button><span className="adm-spacer" /><span className="adm-muted">{rows.length}</span>
      </form>
      {rows.length === 0 ? <Empty title="No organisations yet">Add one below or import a CSV.</Empty> : (
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th>Name</th><th>Type</th><th className="adm-hide-sm">City</th><th className="adm-hide-sm">Segment</th><th>Priority</th><th className="con-num">Contacts</th><th className="con-num">Leads</th></tr></thead>
          <tbody>{rows.map((o) => (
            <tr key={o.id}><td><Link href={`/admin/organisations/${o.id}`}>{o.name}</Link></td><td>{o.kind}</td><td className="adm-hide-sm">{o.city}</td><td className="adm-hide-sm">{o.segment}</td><td>{o.priority}</td><td className="con-num">{count(o.contacts)}</td><td className="con-num">{count(o.leads)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="con-grid con-grid-2" style={{ marginTop: 18 }}>
        <form action={createOrg} className="con-card con-form">
          <h2>Add organisation</h2>
          <div className="con-form-row"><Field label="Name"><input name="name" required /></Field><Field label="Type"><select name="kind">{ORG_KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field></div>
          <div className="con-form-row"><Field label="City"><input name="city" /></Field><Field label="Segment"><input name="segment" /></Field><Field label="Priority"><input name="priority" placeholder="A / B / C" /></Field></div>
          <Field label="Website"><input name="website" type="url" /></Field>
          <Field label="Notes"><textarea name="notes" rows={2} /></Field>
          <div><button className="adm-btn adm-btn-primary">Add</button></div>
        </form>
        <section className="con-card">
          <h2>Import CSV</h2>
          <p className="adm-muted" style={{ fontSize: "0.85rem", margin: "6px 0 12px" }}>Headers recognised: name, kind, city, segment, priority, website, notes, and optionally contact, designation, email, phone, source. Only publicly listed professional contact details belong here.</p>
          <ImportCsv kind="organisations" />
        </section>
      </div>
    </>
  );
}
