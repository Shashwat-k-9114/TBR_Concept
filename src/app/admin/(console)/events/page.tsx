import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { createEvent } from "@/lib/actions/events";
import { Field, Head, Pill, when } from "@/components/console/ui";
import { Submit } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function Events() {
  await requireStaff();
  const data = await q<{ id: string; slug: string; title: string; kind: string; status: string; starts_at: string | null; capacity: number | null; is_public: boolean; regs: number }>(
    "select e.id, e.slug, e.title, e.kind, e.status, e.starts_at, e.capacity, e.is_public, (select count(*)::int from registrations r where r.event_id = e.id) as regs from events e order by e.starts_at desc nulls first");
  return (
    <>
      <Head help="events" title="Events" lede="Shows, summits and roundtables: public pages, registration with approval, QR tickets, agenda, check-in and the Problem Ledger." />
      <div className="con-split">
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th>Event</th><th>Status</th><th>Date</th><th className="con-num">Registered</th></tr></thead>
          <tbody>{data.map((e) => (
            <tr key={e.id}><td><Link href={`/admin/events/${e.id}`}>{e.title}</Link><br /><small className="adm-muted">/events/{e.slug} · {e.kind}{e.is_public ? "" : " · hidden"}</small></td>
              <td><Pill v={e.status} /></td><td className="adm-nowrap">{when(e.starts_at)}</td>
              <td className="con-num">{e.regs}{e.capacity ? ` / ${e.capacity}` : ""}</td></tr>
          ))}</tbody>
        </table></div>
        <form action={createEvent} className="con-card con-form">
          <h2>New event</h2>
          <Field label="Title"><input name="title" required /></Field>
          <Field label="Web address" hint="Leave blank to make one from the title."><input name="slug" placeholder="season-02" /></Field>
          <Field label="Type"><select name="kind" defaultValue="show"><option>show</option><option>summit</option><option>roundtable</option><option>workshop</option><option>webinar</option></select></Field>
          <div className="con-form-row"><Field label="Starts (IST)"><input name="starts_at" type="datetime-local" /></Field><Field label="Ends (IST)"><input name="ends_at" type="datetime-local" /></Field></div>
          <div className="con-form-row"><Field label="Venue"><input name="venue" /></Field><Field label="City"><input name="city" /></Field><Field label="Capacity"><input name="capacity" type="number" min={1} /></Field></div>
          <div><Submit pendingText="Creating…" doneText={null}>Create</Submit></div>
        </form>
      </div>
    </>
  );
}
