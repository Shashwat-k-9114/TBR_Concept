import { adminClient } from "@/lib/supa/admin";
import { serviceConfigured } from "@/lib/supa/config";
import { cronAllowed } from "@/lib/cron";
import { teamDigest } from "@/lib/email/templates";
import { sendMail, teamInbox } from "@/lib/email/send";

export const runtime = "nodejs";

/** Daily team digest: what came in over the last day and which follow-ups are due. */
export async function GET(req: Request) {
  if (!cronAllowed(req)) return new Response("Unauthorized", { status: 401 });
  if (!serviceConfigured() || !teamInbox().length) return Response.json({ skipped: true });
  const sb = adminClient();
  const since = new Date(Date.now() - 86400000).toISOString();
  const today = new Date().toISOString().slice(0, 10);
  const [leads, apps, regs, due] = await Promise.all([
    sb.from("leads").select("id", { count: "exact", head: true }).gte("created_at", since),
    sb.from("applications").select("id", { count: "exact", head: true }).gte("created_at", since),
    sb.from("registrations").select("id", { count: "exact", head: true }).gte("created_at", since),
    sb.from("leads").select("title,next_action").lte("next_action_on", today).not("stage", "in", "(won,lost)").limit(25),
  ]);
  const total = (leads.count ?? 0) + (apps.count ?? 0) + (regs.count ?? 0) + (due.data?.length ?? 0);
  if (!total) return Response.json({ skipped: "nothing to report" });
  await sendMail(teamInbox(), teamDigest(
    [["New leads (24h)", String(leads.count ?? 0)], ["New candidate applications", String(apps.count ?? 0)], ["New event registrations", String(regs.count ?? 0)]],
    (due.data ?? []).map((d) => `${d.title}${d.next_action ? `: ${d.next_action}` : ""}`),
  ));
  return Response.json({ ok: true });
}
