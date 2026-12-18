import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { like, one, q } from "@/lib/db/sql";
import { addAgenda, addLedger, addRegistrationByHand, deleteAgenda, setRegistrations, setEventLive, updateEvent, updateLedger } from "@/lib/actions/events";
import { REG_KINDS, REG_STATUSES } from "@/lib/db/constants";
import { Field, Head, Kpi, Pill, Tabs, when, say } from "@/components/console/ui";
import { Submit, Confirm } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";
const local = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() + 5.5 * 3600000).toISOString().slice(0, 16) : "");

export default async function EventAdmin({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; status?: string; q?: string }> }) {
  await requireStaff();
  const { id } = await params;
  const { tab = "registrations", status, q: search } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const e = await one<{ id: string; slug: string; title: string; kind: string; status: string; starts_at: string | null; ends_at: string | null; venue: string | null; city: string | null; capacity: number | null; summary: string | null; description_md: string | null; is_public: boolean; requires_approval: boolean }>("select * from events where id = $1", [id]);
  if (!e) notFound();
  const R = await q<{ status: string }>("select status from registrations where event_id = $1", [id]);
  const base = `/admin/events/${id}`;

  return (
    <>
      <Head help="events" eyebrow={`${e.kind} · ${when(e.starts_at, true)}`} title={e.title} lede={[e.venue, e.city].filter(Boolean).join(", ")}
        actions={<><Pill v={e.status} /><a className="adm-btn" href={`/events/${e.slug}`} target="_blank" rel="noreferrer">Public page ↗</a><Link className="adm-btn adm-btn-primary" href={`/admin/checkin?event=${id}`}>Check-in</Link></>} />
      <div className="con-kpis">
        <Kpi label="Registered" value={R.length} sub={e.capacity ? `of ${e.capacity}` : undefined} />
        <Kpi label="Pending" value={R.filter((r) => r.status === "pending").length} />
        <Kpi label="Approved" value={R.filter((r) => r.status === "approved").length} />
        <Kpi label="Checked in" value={R.filter((r) => r.status === "checked_in").length} />
        <Kpi label="Waitlist" value={R.filter((r) => r.status === "waitlist").length} />
      </div>
      {(e.status === "draft" || !e.is_public) && (
        <form action={setEventLive.bind(null, id, true)} className="con-banner">
          <div><b>This event is not on the website yet.</b><small>People can only register once it is open. You can still add guests by hand below.</small></div>
          <button className="adm-btn adm-btn-primary">Open registration and show it</button>
        </form>
      )}
      {e.status === "open" && e.is_public && (
        <div className="con-banner" data-tone="ok">
          <div><b>Registration is open.</b><small>Share <a href={`/events/${e.slug}`} target="_blank" rel="noreferrer">/events/{e.slug}</a>. {e.requires_approval ? "Each registration waits for your approval below." : "Registrations are approved automatically."}</small></div>
          <form action={setEventLive.bind(null, id, false)}><button className="adm-btn">Close registration</button></form>
        </div>
      )}
      <Tabs current={`${base}?tab=${tab}`} items={[
        { href: `${base}?tab=registrations`, label: "Registrations" }, { href: `${base}?tab=agenda`, label: "Agenda" },
        { href: `${base}?tab=ledger`, label: "Problem Ledger" }, { href: `${base}?tab=settings`, label: "Settings" },
      ]} />
      {tab === "registrations" && <Registrations id={id} status={status} search={search} />}
      {tab === "agenda" && <Agenda id={id} />}
      {tab === "ledger" && <Ledger id={id} />}
      {tab === "settings" && (
        <form action={updateEvent.bind(null, id)} className="con-card con-form" style={{ maxWidth: 820 }}>
          <Field label="Title"><input name="title" defaultValue={e.title} required /></Field>
          <div className="con-form-row">
            <Field label="Web address"><input name="slug" defaultValue={e.slug} required /></Field>
            <Field label="Type"><select name="kind" defaultValue={e.kind}><option>show</option><option>summit</option><option>roundtable</option><option>workshop</option><option>webinar</option></select></Field>
            <Field label="Status"><select name="status" defaultValue={e.status}><option value="draft">draft</option><option value="open">registration open</option><option value="closed">registration closed</option><option value="live">live today</option><option value="done">done</option></select></Field>
          </div>
          <div className="con-form-row"><Field label="Starts (IST)"><input name="starts_at" type="datetime-local" defaultValue={local(e.starts_at)} /></Field><Field label="Ends (IST)"><input name="ends_at" type="datetime-local" defaultValue={local(e.ends_at)} /></Field></div>
          <div className="con-form-row"><Field label="Venue"><input name="venue" defaultValue={e.venue ?? ""} /></Field><Field label="City"><input name="city" defaultValue={e.city ?? ""} /></Field><Field label="Capacity"><input name="capacity" type="number" defaultValue={e.capacity ?? ""} /></Field></div>
          <Field label="Summary" hint="One or two sentences. Used on the page, in search results and in AI answers."><textarea name="summary" rows={2} defaultValue={e.summary ?? ""} /></Field>
          <Field label="Description (Markdown)"><textarea name="description_md" rows={10} defaultValue={e.description_md ?? ""} /></Field>
          <label className="con-check"><input type="checkbox" name="is_public" defaultChecked={e.is_public} /> Show the public page at /events/{e.slug}</label>
          <label className="con-check"><input type="checkbox" name="requires_approval" defaultChecked={e.requires_approval} /> Registrations need approval (invitation-only)</label>
          <div><Submit>Save</Submit></div>
        </form>
      )}
    </>
  );
}

async function Registrations({ id, status, search }: { id: string; status?: string; search?: string }) {
  const rows = await q<{ id: string; ref: string; kind: string; status: string; full_name: string; email: string; org_name: string | null; designation: string | null; created_at: string }>(
    `select id, ref, kind, status, full_name, email, org_name, designation, created_at from registrations
     where event_id = $1 and ($2::text is null or status = $2) and ($3::text is null or full_name ilike $3 or email ilike $3 or org_name ilike $3)
     order by created_at desc limit 2000`, [id, status || null, search ? like(search) : null]);
  return (
    <>
      <form className="con-filters" method="get">
        <input type="hidden" name="tab" value="registrations" />
        <input type="search" name="q" defaultValue={search} placeholder="Name, email, organisation" aria-label="Search" />
        <select name="status" defaultValue={status ?? ""} aria-label="Status"><option value="">All</option>{REG_STATUSES.map((s) => <option key={s} value={s}>{say(s)}</option>)}</select>
        <button className="adm-btn">Filter</button><span className="adm-spacer" />
        <a className="adm-btn" href={`/api/console/export?table=registrations&event=${id}`}>Export CSV</a>
      </form>
      <form action={setRegistrations.bind(null, id)}>
        <div className="con-filters">
          <span>With selected:</span>
          <select name="status" defaultValue="approved" aria-label="New status">{REG_STATUSES.map((s) => <option key={s} value={s}>{say(s)}</option>)}</select>
          <label className="con-check"><input type="checkbox" name="notify" defaultChecked /> Email them (approved sends the QR ticket)</label>
          <Submit>Apply</Submit>
        </div>
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th style={{ width: 32 }}><span className="adm-sr-only">Select</span></th><th>Name</th><th>Organisation</th><th>Type</th><th>Status</th><th className="adm-hide-sm">Registered</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td><input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.full_name}`} /></td>
              <td><b>{r.full_name}</b><br /><small className="adm-muted">{r.email} · {r.ref}</small></td>
              <td>{r.org_name}<br /><small className="adm-muted">{r.designation}</small></td><td>{r.kind}</td><td><Pill v={r.status} /></td><td className="adm-hide-sm">{when(r.created_at)}</td></tr>
          ))}</tbody>
        </table></div>
      </form>
      <form action={addRegistrationByHand.bind(null, id)} className="con-card con-form" style={{ marginTop: 18, maxWidth: 820 }}>
        <h2>Add a guest by hand</h2>
        <div className="con-form-row"><Field label="Name"><input name="full_name" required /></Field><Field label="Email"><input name="email" type="email" required /></Field><Field label="Type"><select name="kind" defaultValue="vip">{REG_KINDS.map((k) => <option key={k} value={k}>{say(k)}</option>)}</select></Field></div>
        <div className="con-form-row"><Field label="Organisation"><input name="org_name" /></Field><Field label="Designation"><input name="designation" /></Field><Field label="Phone"><input name="phone" /></Field></div>
        <label className="con-check"><input type="checkbox" name="notify" defaultChecked /> Send the confirmation with QR ticket</label>
        <div><Submit kind="default" pendingText="Adding…" doneText="Added ✓">Add guest</Submit></div>
      </form>
    </>
  );
}

async function Agenda({ id }: { id: string }) {
  const data = await q<{ id: string; starts_at: string; title: string; speakers: string | null; room: string | null }>("select id, starts_at, title, speakers, room from agenda_items where event_id = $1 order by starts_at, sort", [id]);
  return (
    <div className="con-split">
      <div className="con-table-wrap"><table className="con-table">
        <thead><tr><th>Time</th><th>Session</th><th className="adm-hide-sm">Room</th><th /></tr></thead>
        <tbody>{data.map((a) => (
          <tr key={a.id}><td className="adm-nowrap">{new Date(a.starts_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })}</td>
            <td><b>{a.title}</b><br /><small className="adm-muted">{a.speakers}</small></td><td className="adm-hide-sm">{a.room}</td>
            <td><form action={deleteAgenda.bind(null, id, a.id)}><Confirm small message="Remove this agenda item?">Remove</Confirm></form></td></tr>
        ))}</tbody>
      </table></div>
      <form action={addAgenda.bind(null, id)} className="con-card con-form">
        <h2>Add session</h2>
        <Field label="Title"><input name="title" required /></Field>
        <div className="con-form-row"><Field label="Starts (IST)"><input name="starts_at" type="datetime-local" required /></Field><Field label="Ends"><input name="ends_at" type="datetime-local" /></Field></div>
        <div className="con-form-row"><Field label="Room"><input name="room" /></Field><Field label="Type"><select name="kind"><option>session</option><option>keynote</option><option>panel</option><option>roundtable</option><option>break</option><option>networking</option></select></Field></div>
        <Field label="Speakers" hint="Only confirmed speakers. Leave blank until confirmed."><input name="speakers" /></Field>
        <div><Submit pendingText="Adding…" doneText="Added ✓">Add</Submit></div>
      </form>
    </div>
  );
}

async function Ledger({ id }: { id: string }) {
  const data = await q<{ id: string; code: string; problem: string; status: string; raised_by: string | null; table_no: number | null; owner_org: string | null; next_step: string | null; due_on: string | null; is_public: boolean }>("select * from ledger_items where event_id = $1 order by code", [id]);
  return (
    <>
      <p className="con-note" style={{ marginBottom: 14 }}>Every problem raised in the room gets a code, an owner and a next step. Tick “public” to show it on the event page after the event.</p>
      <div className="con-grid">
        {data.map((l) => (
          <form key={l.id} action={updateLedger.bind(null, id, l.id)} className="con-card con-form">
            <div className="con-card-head"><h3>{l.code} · {l.problem}</h3><Pill v={l.status} /></div>
            <small className="adm-muted">Raised by {l.raised_by ?? "–"}{l.table_no ? ` · table ${l.table_no}` : ""}</small>
            <div className="con-form-row">
              <Field label="Owner"><input name="owner_org" defaultValue={l.owner_org ?? ""} /></Field>
              <Field label="Next step"><input name="next_step" defaultValue={l.next_step ?? ""} /></Field>
              <Field label="Due"><input name="due_on" type="date" defaultValue={l.due_on ?? ""} /></Field>
              <Field label="Status"><select name="status" defaultValue={l.status}><option>open</option><option>owned</option><option>in_progress</option><option>done</option><option>dropped</option></select></Field>
            </div>
            <label className="con-check"><input type="checkbox" name="is_public" defaultChecked={l.is_public} /> Public</label>
            <div><Submit kind="default" small>Update</Submit></div>
          </form>
        ))}
        <form action={addLedger.bind(null, id)} className="con-card con-form">
          <h2>Log a problem</h2>
          <Field label="Problem"><textarea name="problem" rows={2} required /></Field>
          <div className="con-form-row"><Field label="Raised by"><input name="raised_by" /></Field><Field label="Table"><input name="table_no" type="number" /></Field></div>
          <div className="con-form-row"><Field label="Owner organisation"><input name="owner_org" /></Field><Field label="Owner name"><input name="owner_name" /></Field></div>
          <div className="con-form-row"><Field label="Next step"><input name="next_step" /></Field><Field label="Due"><input name="due_on" type="date" /></Field></div>
          <div><Submit pendingText="Adding…" doneText="Added ✓">Add to ledger</Submit></div>
        </form>
      </div>
    </>
  );
}
