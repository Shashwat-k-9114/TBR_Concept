import { adminClient } from "@/lib/supa/admin";
import { serviceConfigured } from "@/lib/supa/config";
import { cronAllowed } from "@/lib/cron";
import { eventReminder } from "@/lib/email/templates";
import { sendMail } from "@/lib/email/send";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Daily: reminds approved guests of events starting in the next 18–42 hours, once each. */
export async function GET(req: Request) {
  if (!cronAllowed(req)) return new Response("Unauthorized", { status: 401 });
  if (!serviceConfigured()) return Response.json({ skipped: "not configured" });
  const sb = adminClient();
  const from = new Date(Date.now() + 18 * 3600000).toISOString(), to = new Date(Date.now() + 42 * 3600000).toISOString();
  const { data: events } = await sb.from("events").select("id,title,starts_at,venue,city,slug").gte("starts_at", from).lte("starts_at", to);
  let sent = 0;
  for (const ev of events ?? []) {
    const { data: regs } = await sb.from("registrations").select("id,full_name,email,ticket_code").eq("event_id", ev.id).eq("status", "approved").is("reminded_at", null).limit(2000);
    for (const r of regs ?? []) {
      const res = await sendMail(r.email, eventReminder(r.full_name, ev, r.ticket_code));
      if (res.ok) { sent++; await sb.from("registrations").update({ reminded_at: new Date().toISOString() }).eq("id", r.id); }
    }
  }
  return Response.json({ events: events?.length ?? 0, sent });
}
