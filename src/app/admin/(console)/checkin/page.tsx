import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { Head } from "@/components/console/ui";
import { Scanner } from "@/components/console/Scanner";

export const dynamic = "force-dynamic";

export default async function CheckIn({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  await requireStaff();
  const { event } = await searchParams;
  const events = await q<{ id: string; title: string }>("select id, title from events where status in ('open', 'closed', 'live') order by starts_at nulls last");
  const current = event && events.some((e) => e.id === event) ? event : events[0]?.id;
  return (
    <>
      <Head help="events" title="Check-in" lede="Point the camera at a ticket QR, or type the code. Works on any phone browser; use a laptop and the code box as a fallback." />
      <form method="get" className="con-filters">
        <select name="event" defaultValue={current} aria-label="Event">{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select>
        <button className="adm-btn">Switch</button>
      </form>
      {current ? <Scanner eventId={current} /> : <p className="adm-muted">No event is open for check-in.</p>}
    </>
  );
}
