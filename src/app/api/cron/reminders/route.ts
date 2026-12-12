import { dbConfigured, q } from "@/lib/db/sql";
import { cronAllowed } from "@/lib/cron";
import { eventReminder } from "@/lib/email/templates";
import { sendMail } from "@/lib/email/send";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Daily: reminds approved guests of events starting in the next 18–42 hours, once each. */
export async function GET(req: Request) {
  if (!cronAllowed(req)) return new Response("Unauthorized", { status: 401 });
  if (!dbConfigured()) return Response.json({ skipped: "not configured" });
  const regs = await q<{ id: string; full_name: string; email: string; ticket_code: string; title: string; starts_at: string; venue: string | null; city: string | null; slug: string }>(
    `select r.id, r.full_name, r.email, r.ticket_code, e.title, e.starts_at, e.venue, e.city, e.slug
     from registrations r join events e on e.id = r.event_id
     where r.status = 'approved' and r.reminded_at is null and e.starts_at between now() + interval '18 hours' and now() + interval '42 hours'
     limit 3000`);
  let sent = 0;
  for (const r of regs) {
    const res = await sendMail(r.email, eventReminder(r.full_name, r, r.ticket_code));
    if (res.ok) { sent++; await q("update registrations set reminded_at = now() where id = $1", [r.id]); }
  }
  return Response.json({ due: regs.length, sent });
}
