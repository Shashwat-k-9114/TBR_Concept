import Link from "next/link";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { setWhatsappOptin } from "@/lib/actions/campaigns";
import { createTask, finishTask } from "@/lib/actions/tasks";
import { waLink, waPhone } from "@/lib/phone";
import { one, q } from "@/lib/db/sql";
import { addActivity, completeTask, deleteLead, emailLead, updateLead } from "@/lib/actions/crm";
import { LEAD_KINDS, STAGES, STAGE_LABEL } from "@/lib/db/constants";
import { Field, Head, Pill, inr, when, say } from "@/components/console/ui";
import { Submit, Confirm } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function LeadDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff();
  const founder = me.role === "founder";
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [l, acts, orgs, mails] = await Promise.all([
    one<Record<string, string | null> & { payload: Record<string, unknown> | null; value_inr: string }>("select * from leads where id = $1", [id]),
    q<{ id: string; kind: string; body: string; due_on: string | null; done: boolean; created_at: string }>("select id, kind, body, due_on, done, created_at from activities where lead_id = $1 order by created_at desc", [id]),
    q<{ id: string; name: string }>("select id, name from organisations order by name limit 2000"),
    q<{ subject: string; status: string; created_at: string }>("select subject, status, created_at from email_log where lead_id = $1 order by created_at desc limit 20", [id]),
  ]);
  const [tasks, staff, invoices, was] = await Promise.all([
    q<{ id: string; title: string; status: string; due_on: string | null; who: string | null }>("select t.id, t.title, t.status, t.due_on, coalesce(u.full_name, u.email) who from tasks t left join users u on u.id = t.assignee_id where t.lead_id = $1 order by t.status = 'done', t.due_on nulls last", [id]),
    q<{ id: string; label: string }>("select id, coalesce(full_name, email) label from users where role in ('founder', 'team', 'editor') order by 2"),
    founder ? q<{ id: string; number: string; total_inr: string; paid_inr: string; status: string; issued_on: string }>("select id, number, round(amount_inr * (1 + case when tax_mode = 'none' then 0 else gst_rate end), 2) total_inr, paid_inr, status, issued_on from invoices where lead_id = $1 order by issued_on desc", [id]) : Promise.resolve([]),
    q<{ direction: string; body: string | null; template: string | null; status: string; created_at: string }>("select direction, body, template, status, created_at from wa_messages where lead_id = $1 order by created_at desc limit 8", [id]),
  ]);
  if (!l) notFound();
  const wa = waPhone(l.phone);
  const optin = (l as unknown as { whatsapp_optin: boolean }).whatsapp_optin;
  const payload = Object.entries((l.payload as Record<string, unknown>) ?? {}).filter(([, v]) => v !== null && v !== "" && v !== undefined);

  return (
    <>
      <Head help="leads" eyebrow={`${l.kind}${l.ref ? ` · ${l.ref}` : ""}`} title={l.title ?? "Lead"} lede={[l.name, l.email, l.phone].filter(Boolean).join(" · ")}
        actions={<>
          <Pill v={l.stage!} /><b style={{ alignSelf: "center" }}>{inr(l.value_inr)}</b>
          {wa && <a className="adm-btn adm-btn-small" href={waLink(wa, `Hi ${l.name?.split(" ")[0] ?? ""}, this is The Believing Room Team. `)} target="_blank" rel="noreferrer">Open in WhatsApp</a>}
          {founder && <Link className="adm-btn adm-btn-small" href={`/admin/finance/invoices/new?lead=${id}`}>New invoice</Link>}
        </>} />
      <div className="con-split">
        <div className="con-grid">
          <form action={updateLead.bind(null, id)} className="con-card con-form">
            <h2>Details</h2>
            <Field label="Title"><input name="title" defaultValue={l.title ?? ""} required /></Field>
            <div className="con-form-row">
              <Field label="Stage"><select name="stage" defaultValue={l.stage ?? "new"}>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select></Field>
              <Field label="Type"><select name="kind" defaultValue={l.kind ?? "sponsor"}>{LEAD_KINDS.map((k) => <option key={k} value={k}>{say(k)}</option>)}</select></Field>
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
            <div className="con-actions"><Submit>Save</Submit></div>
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
              <div><Submit pendingText="Sending…" doneText="Sent ✓">Send</Submit></div>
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
            <div><Submit kind="default" pendingText="Adding…" doneText="Added ✓">Add</Submit></div>
          </form>
          <section className="con-card con-form">
            <h2>Tasks</h2>
            {tasks.length > 0 && <ul className="con-timeline">{tasks.map((t) => (
              <li key={t.id}><time>{t.due_on ? `due ${when(t.due_on)}` : "no date"}{t.who ? ` · ${t.who}` : ""}</time>
                <span style={{ textDecoration: t.status === "done" ? "line-through" : undefined }}>{t.title}</span>{" "}
                {t.status !== "done" && <form action={finishTask.bind(null, t.id)} style={{ display: "inline" }}><button className="adm-link" type="submit">done</button></form>}
              </li>))}</ul>}
            <form action={createTask} className="con-form">
              <input type="hidden" name="lead_id" value={id} /><input type="hidden" name="back" value={`/admin/leads/${id}`} />
              <Field label="New task"><input name="title" required placeholder="Send the sponsor deck" /></Field>
              <div className="con-form-row">
                <Field label="Owner"><select name="assignee_id" defaultValue={me.id}>{staff.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></Field>
                <Field label="Due"><input name="due_on" type="date" /></Field>
              </div>
              <div><Submit kind="default" pendingText="Adding…" doneText="Added ✓">Add task</Submit></div>
            </form>
          </section>
          <section className="con-card">
            <div className="con-card-head"><h2>WhatsApp</h2>{wa && <Link className="adm-link" href={`/admin/whatsapp?phone=${wa}`}>Open thread</Link>}</div>
            {!wa ? <p className="adm-muted">Add a phone number to message them on WhatsApp.</p> : <>
              <form action={setWhatsappOptin.bind(null, id, !optin)} style={{ marginBottom: 8 }}>
                <span className="adm-muted" style={{ fontSize: "0.85rem" }}>{optin ? "Opted in to WhatsApp updates. " : "No WhatsApp opt-in on record, so they're left out of WhatsApp campaigns. "}</span>
                <button className="adm-link" type="submit">{optin ? "Remove opt-in" : "They agreed: record opt-in"}</button>
              </form>
              {was.length > 0 && <ul className="con-timeline">{was.map((m, i) => <li key={i}><time>{when(m.created_at, true)} · {m.direction === "in" ? "from them" : "from us"}</time>{m.body ?? `Template: ${m.template}`} <Pill v={m.status} /></li>)}</ul>}
            </>}
          </section>
          {founder && invoices.length > 0 && (
            <section className="con-card"><h2>Invoices</h2>
              <ul className="con-timeline">{invoices.map((v) => <li key={v.id}><time>{when(v.issued_on)}</time><Link href={`/admin/finance/invoices/${v.id}`}>{v.number}</Link> · {inr(v.total_inr)} · paid {inr(v.paid_inr)} <Pill v={v.status} /></li>)}</ul>
            </section>
          )}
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
          <form action={deleteLead.bind(null, id)} className="con-card"><Confirm message="Delete this lead and its notes and tasks? This can't be undone.">Delete lead</Confirm> <Link href="/admin/leads" className="adm-link">Back to leads</Link></form>
        </div>
      </div>
    </>
  );
}
