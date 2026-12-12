import Link from "next/link";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { one, q } from "@/lib/db/sql";
import { addActivity, completeTask, deleteLead, emailLead, updateLead } from "@/lib/actions/crm";
import { LEAD_KINDS, STAGES, STAGE_LABEL } from "@/lib/db/constants";
import { Field, Head, Pill, inr, when } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function LeadDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [l, acts, orgs, mails] = await Promise.all([
    one<Record<string, string | null> & { payload: Record<string, unknown> | null; value_inr: string }>("select * from leads where id = $1", [id]),
    q<{ id: string; kind: string; body: string; due_on: string | null; done: boolean; created_at: string }>("select id, kind, body, due_on, done, created_at from activities where lead_id = $1 order by created_at desc", [id]),
    q<{ id: string; name: string }>("select id, name from organisations order by name limit 2000"),
    q<{ subject: string; status: string; created_at: string }>("select subject, status, created_at from email_log where lead_id = $1 order by created_at desc limit 20", [id]),
  ]);
  if (!l) notFound();
  const payload = Object.entries((l.payload as Record<string, unknown>) ?? {}).filter(([, v]) => v !== null && v !== "" && v !== undefined);

  return (
    <>
      <Head eyebrow={`${l.kind}${l.ref ? ` · ${l.ref}` : ""}`} title={l.title ?? "Lead"} lede={[l.name, l.email, l.phone].filter(Boolean).join(" · ")}
        actions={<><Pill v={l.stage!} /><b style={{ alignSelf: "center" }}>{inr(l.value_inr)}</b></>} />
      <div className="con-split">
        <div className="con-grid">
          <form action={updateLead.bind(null, id)} className="con-card con-form">
            <h2>Details</h2>
            <Field label="Title"><input name="title" defaultValue={l.title ?? ""} required /></Field>
            <div className="con-form-row">
              <Field label="Stage"><select name="stage" defaultValue={l.stage ?? "new"}>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select></Field>
              <Field label="Type"><select name="kind" defaultValue={l.kind ?? "sponsor"}>{LEAD_KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field>
              <Field label="Value (₹)"><input name="value_inr" defaultValue={String(l.value_inr)} inputMode="numeric" /></Field>
            </div>
            <Field label="Organisation"><select name="org_id" defaultValue={l.org_id ?? ""}><option value="">–</option>{orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
            <div className="con-form-row">
              <Field label="Contact"><input name="name" defaultValue={l.name ?? ""} /></Field>
              <Field label="Email"><input name="email" type="email" defaultValue={l.email ?? ""} /></Field>
              <Field label="Phone"><input name="phone" defaultValue={l.phone ?? ""} /></Field>
            </div>
            <div className="con-form-row">
              <Field label="Product"><input name="product" defaultValue={l.product ?? ""} /></Field>
              <Field label="Next action"><input name="next_action" defaultValue={l.next_action ?? ""} /></Field>
              <Field label="Due"><input name="next_action_on" type="date" defaultValue={l.next_action_on ?? ""} /></Field>
            </div>
            <Field label="Lost reason (if lost)"><input name="lost_reason" defaultValue={l.lost_reason ?? ""} /></Field>
            <div className="con-actions"><button className="adm-btn adm-btn-primary" type="submit">Save</button></div>
          </form>

          <form action={emailLead.bind(null, id)} className="con-card con-form">
            <h2>Email this lead</h2>
            {!l.email ? <p className="adm-muted">Add an email address first.</p> : <>
              <Field label="Subject"><input name="subject" required /></Field>
              <Field label="Message" hint="Blank lines become paragraphs. Sent in the branded template, signed by The Believing Room Team."><textarea name="body" rows={7} required /></Field>
              <div className="con-form-row">
                <Field label="Button label (optional)"><input name="cta_label" /></Field>
                <Field label="Button link"><input name="cta_href" type="url" /></Field>
              </div>
              <div><button className="adm-btn adm-btn-primary" type="submit">Send</button></div>
            </>}
          </form>

          {payload.length > 0 && (
            <section className="con-card"><h2>Submitted on the website</h2>
              <dl className="con-dl">{payload.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v)}</dd></Fragment>)}</dl>
            </section>
          )}
        </div>

        <div className="con-grid">
          <form action={addActivity.bind(null, id)} className="con-card con-form">
            <h2>Log activity</h2>
            <div className="con-form-row">
              <Field label="Type"><select name="kind" defaultValue="note"><option>note</option><option>call</option><option>meeting</option><option>email</option><option>task</option></select></Field>
              <Field label="Follow-up on"><input name="due_on" type="date" /></Field>
            </div>
            <textarea name="body" rows={3} required aria-label="What happened" placeholder="What happened, what was agreed…" />
            <div><button className="adm-btn" type="submit">Add</button></div>
          </form>
          <section className="con-card">
            <h2>Timeline</h2>
            <ul className="con-timeline">{acts.map((a) => (
              <li key={a.id} data-kind={a.kind}>
                <time>{when(a.created_at, true)} · {a.kind}{a.due_on ? ` · due ${when(a.due_on)}` : ""}</time>
                <span style={{ textDecoration: a.done ? "line-through" : undefined }}>{a.body}</span>
                {a.kind === "task" && !a.done && <form action={completeTask.bind(null, a.id, id)} style={{ display: "inline" }}> <button className="adm-link" type="submit">mark done</button></form>}
              </li>
            ))}</ul>
          </section>
          {mails.length > 0 && <section className="con-card"><h2>Emails</h2><ul className="con-timeline">{mails.map((m, i) => <li key={i}><time>{when(m.created_at, true)}</time>{m.subject} <Pill v={m.status} /></li>)}</ul></section>}
          <form action={deleteLead.bind(null, id)} className="con-card"><button className="adm-btn adm-btn-danger" type="submit">Delete lead</button> <Link href="/admin/leads" className="adm-link">Back to leads</Link></form>
        </div>
      </div>
    </>
  );
}
