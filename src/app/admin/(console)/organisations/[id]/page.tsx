import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { one, q } from "@/lib/db/sql";
import { createContact } from "@/lib/actions/crm";
import { Field, Head, Pill, inr, when } from "@/components/console/ui";
import { Submit } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function Org({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [o, contacts, leads] = await Promise.all([
    one<{ kind: string; name: string; city: string | null; segment: string | null; priority: string | null; notes: string | null }>("select kind, name, city, segment, priority, notes from organisations where id = $1", [id]),
    q<{ id: string; full_name: string; designation: string | null; email: string | null; phone: string | null; source_url: string | null; verified_on: string | null }>("select id, full_name, designation, email, phone, source_url, verified_on from contacts where org_id = $1 order by full_name", [id]),
    q<{ id: string; title: string; stage: string; value_inr: string }>("select id, title, stage, value_inr from leads where org_id = $1 order by created_at desc", [id]),
  ]);
  const invoices = me.role === "founder" ? await q<{ id: string; number: string; total_inr: string; paid_inr: string; status: string; issued_on: string }>("select id, number, round(amount_inr * (1 + case when tax_mode = 'none' then 0 else gst_rate end), 2) total_inr, paid_inr, status, issued_on from invoices where org_id = $1 order by issued_on desc", [id]) : [];
  if (!o) notFound();
  return (
    <>
      <Head eyebrow={o.kind} title={o.name} lede={[o.city, o.segment, o.priority && `Priority ${o.priority}`].filter(Boolean).join(" · ")}
        actions={<Link className="adm-btn adm-btn-primary" href={`/admin/leads/new`}>New lead</Link>} />
      {o.notes && <p className="con-note" style={{ marginBottom: 16 }}>{o.notes}</p>}
      <div className="con-split">
        <section className="con-card"><h2>Contacts</h2>
          {contacts.length === 0 ? <p className="adm-muted">No contacts yet.</p> : (
            <table className="con-table"><tbody>{contacts.map((c) => (
              <tr key={c.id}><td><b>{c.full_name}</b><br /><small className="adm-muted">{c.designation}</small></td>
                <td>{c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}<br /><small>{c.phone}</small></td>
                <td className="adm-hide-sm"><small className="adm-muted">{c.source_url ? <a href={c.source_url} target="_blank" rel="noreferrer">source</a> : "no source"}{c.verified_on ? ` · verified ${when(c.verified_on)}` : ""}</small></td></tr>
            ))}</tbody></table>
          )}
          <h3 style={{ marginTop: 18 }}>Leads</h3>
          {leads.map((l) => <p key={l.id} style={{ marginTop: 6 }}><Link href={`/admin/leads/${l.id}`}>{l.title}</Link> <Pill v={l.stage} /> {inr(l.value_inr)}</p>)}
        </section>
        {me.role === "founder" && (
          <section className="con-card">
            <div className="con-card-head"><h2>Invoices</h2><a className="adm-link" href={`/admin/finance/invoices/new?org=${id}`}>New invoice</a></div>
            {invoices.length === 0 ? <p className="adm-muted">No invoices yet.</p> : <ul className="con-timeline">{invoices.map((v) => <li key={v.id}><time>{when(v.issued_on)}</time><a href={`/admin/finance/invoices/${v.id}`}>{v.number}</a> · {inr(v.total_inr)} · paid {inr(v.paid_inr)} <Pill v={v.status} /></li>)}</ul>}
          </section>
        )}
        <form action={createContact.bind(null, id)} className="con-card con-form">
          <h2>Add contact</h2>
          <p className="adm-muted" style={{ fontSize: "0.82rem" }}>Public professional details only, with the page you found them on.</p>
          <Field label="Full name"><input name="full_name" required /></Field>
          <Field label="Designation"><input name="designation" /></Field>
          <div className="con-form-row"><Field label="Email"><input name="email" type="email" /></Field><Field label="Phone"><input name="phone" /></Field></div>
          <Field label="LinkedIn"><input name="linkedin" type="url" /></Field>
          <Field label="Source URL"><input name="source_url" type="url" /></Field>
          <Field label="Verified on"><input name="verified_on" type="date" /></Field>
          <div><Submit pendingText="Adding…" doneText="Added ✓">Add contact</Submit></div>
        </form>
      </div>
    </>
  );
}
