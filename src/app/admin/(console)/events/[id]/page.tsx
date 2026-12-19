import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { like, one, q } from "@/lib/db/sql";
import { addAgenda, addLedger, addRegistrationByHand, deleteAgenda, setRegistrations, setEventLive, updateEvent, updateLedger } from "@/lib/actions/events";
import { REG_KINDS, REG_STATUSES } from "@/lib/db/constants";
import { Field, Head, Kpi, Pill, Tabs, when, say } from "@/components/console/ui";
import { Submit, Confirm } from "@/components/console/Buttons";
import { headers } from "next/headers";
import { EventWaList, type EventWaRow } from "@/components/console/EventWaList";
import { fillWa, isWaGroup, WA_DEFAULTS, WA_FIELDS, WA_GROUPS, type WaGroup } from "@/lib/event-wa";
import { waLink, waPhone } from "@/lib/phone";
import { saveWaText } from "@/lib/actions/events";

export const dynamic = "force-dynamic";
const local = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() + 5.5 * 3600000).toISOString().slice(0, 16) : "");

export default async function EventAdmin({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; status?: string; q?: string; g?: string }> }) {
  await requireStaff();
  const { id } = await params;
  const { tab = "registrations", status, q: search, g } = await searchParams;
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
        { href: `${base}?tab=registrations`, label: "Registrations" }, { href: `${base}?tab=whatsapp`, label: "WhatsApp" }, { href: `${base}?tab=agenda`, label: "Agenda" },
        { href: `${base}?tab=ledger`, label: "Problem Ledger" }, { href: `${base}?tab=settings`, label: "Settings" },
      ]} />
      {tab === "registrations" && <Registrations id={id} status={status} search={search} />}
      {tab === "whatsapp" && <WhatsAppDetails id={id} group={isWaGroup(g) ? g : "candidate"} />}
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

async function WhatsAppDetails({ id, group }: { id: string; group: WaGroup }) {
  const e = (await one<{ title: string; starts_at: string | null; venue: string | null; city: string | null; wa_texts: Record<string, string> }>("select title, starts_at, venue, city, wa_texts from events where id = $1", [id]))!;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const text = e.wa_texts?.[group] ?? WA_DEFAULTS[group];
  const people = await q<{ id: string; full_name: string; org_name: string | null; designation: string | null; ref: string; ticket_code: string; phone: string | null; ok: boolean | null; sent_by: string | null }>(
    `select r.id, r.full_name, r.org_name, r.designation, r.ref, r.ticket_code, r.phone, (r.consents->>'whatsapp')::boolean ok,
            (select coalesce(u.full_name, u.email) from wa_messages w left join users u on u.id = w.sent_by where w.registration_id = r.id order by w.created_at desc limit 1) sent_by
     from registrations r where r.event_id = $1 and r.kind = any($2::text[]) and r.status in ('approved', 'checked_in') order by r.full_name`, [id, [...WA_GROUPS[group].kinds]]);
  const reachable = people.filter((p) => p.ok && waPhone(p.phone));
  const noConsent = people.filter((p) => !p.ok).length, noPhone = people.filter((p) => p.ok && !waPhone(p.phone)).length;
  const rows: EventWaRow[] = reachable.map((p) => {
    const phone = waPhone(p.phone)!, body = fillWa(text, e, p, origin);
    return { id: p.id, name: p.full_name, sub: [p.designation, p.org_name].filter(Boolean).join(", ") || p.ref, phone, href: waLink(phone, body), text: body, sentBy: p.sent_by };
  });
  const sample = people[0] ? fillWa(text, e, people[0], origin) : fillWa(text, e, { full_name: "Asha Verma", org_name: null, ref: "TBR-0000", ticket_code: "example", }, origin);
  const base = `/admin/events/${id}?tab=whatsapp`;
  return (
    <>
      <nav className="range" aria-label="Who to message" style={{ marginBottom: 14 }}>
        {(Object.keys(WA_GROUPS) as WaGroup[]).map((k) => <Link key={k} href={`${base}&g=${k}`} aria-current={k === group ? "page" : undefined}>{WA_GROUPS[k].label}</Link>)}
      </nav>
      <div className="con-grid con-grid-2">
        <section className="con-card">
          <div className="con-card-head"><h2>Send their details</h2></div>
          <p className="adm-muted">Approved {WA_GROUPS[group].label.toLowerCase()} who agreed to WhatsApp. Tap a name: WhatsApp opens on your phone with their message typed, you press send.</p>
          {(noConsent > 0 || noPhone > 0) && <p className="adm-muted">{[noConsent ? `${noConsent} didn't agree to WhatsApp` : "", noPhone ? `${noPhone} gave no usable number` : ""].filter(Boolean).join(" and ")}. They still get their pass by email.</p>}
          {rows.length ? <EventWaList eventId={id} group={group} rows={rows} /> : <p className="adm-muted">Nobody to message yet. People appear here once they are approved.</p>}
        </section>
        <section className="con-card">
          <div className="con-card-head"><h2>The message</h2></div>
          <form action={saveWaText.bind(null, id, group)} className="con-form">
            <Field label={`Message for ${WA_GROUPS[group].label.toLowerCase()}`} hint={`Filled in for each person: ${WA_FIELDS.join(" ")}. Add anything else they need, like reporting time or what to bring.`}>
              <textarea name="text" rows={11} defaultValue={text} maxLength={1500} />
            </Field>
            <div className="acct-actions"><Submit>Save message</Submit>{e.wa_texts?.[group] && <button className="adm-btn" name="restore" value="1">Use the standard message</button>}</div>
          </form>
          <h3 style={{ marginTop: 18 }}>How it reads{people[0] ? ` for ${people[0].full_name.split(" ")[0]}` : ""}</h3>
          <pre className="wa-preview">{sample}</pre>
        </section>
      </div>
      <p className="adm-muted" style={{ marginTop: 14 }}>Sending from personal numbers: message only people who registered and expect it, and send at a steady pace. WhatsApp can restrict numbers that send many identical messages to people who haven&apos;t saved them.</p>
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
