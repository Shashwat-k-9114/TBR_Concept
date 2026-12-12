import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { createContact } from "@/lib/actions/crm";
import { Field, Head, Pill, inr, when } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function Org({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const sb = await serverClient();
  const [{ data: o }, { data: contacts }, { data: leads }] = await Promise.all([
    sb.from("organisations").select("*").eq("id", id).maybeSingle(),
    sb.from("contacts").select("*").eq("org_id", id).order("full_name"),
    sb.from("leads").select("id,title,stage,value_inr").eq("org_id", id),
  ]);
  if (!o) notFound();
  return (
    <>
      <Head eyebrow={o.kind} title={o.name} lede={[o.city, o.segment, o.priority && `Priority ${o.priority}`].filter(Boolean).join(" · ")}
        actions={<Link className="adm-btn adm-btn-primary" href={`/admin/leads/new`}>New lead</Link>} />
      {o.notes && <p className="con-note" style={{ marginBottom: 16 }}>{o.notes}</p>}
      <div className="con-split">
        <section className="con-card"><h2>Contacts</h2>
          {(contacts ?? []).length === 0 ? <p className="adm-muted">No contacts yet.</p> : (
            <table className="con-table"><tbody>{contacts!.map((c) => (
              <tr key={c.id}><td><b>{c.full_name}</b><br /><small className="adm-muted">{c.designation}</small></td>
                <td>{c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}<br /><small>{c.phone}</small></td>
                <td className="adm-hide-sm"><small className="adm-muted">{c.source_url ? <a href={c.source_url} target="_blank" rel="noreferrer">source</a> : "no source"}{c.verified_on ? ` · verified ${when(c.verified_on)}` : ""}</small></td></tr>
            ))}</tbody></table>
          )}
          <h3 style={{ marginTop: 18 }}>Leads</h3>
          {(leads ?? []).map((l) => <p key={l.id} style={{ marginTop: 6 }}><Link href={`/admin/leads/${l.id}`}>{l.title}</Link> <Pill v={l.stage} /> {inr(l.value_inr)}</p>)}
        </section>
        <form action={createContact.bind(null, id)} className="con-card con-form">
          <h2>Add contact</h2>
          <p className="adm-muted" style={{ fontSize: "0.82rem" }}>Public professional details only, with the page you found them on.</p>
          <Field label="Full name"><input name="full_name" required /></Field>
          <Field label="Designation"><input name="designation" /></Field>
          <div className="con-form-row"><Field label="Email"><input name="email" type="email" /></Field><Field label="Phone"><input name="phone" /></Field></div>
          <Field label="LinkedIn"><input name="linkedin" type="url" /></Field>
          <Field label="Source URL"><input name="source_url" type="url" /></Field>
          <Field label="Verified on"><input name="verified_on" type="date" /></Field>
          <div><button className="adm-btn adm-btn-primary">Add contact</button></div>
        </form>
      </div>
    </>
  );
}
