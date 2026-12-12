import { dbConfigured, one, q } from "@/lib/db/sql";
import { cronAllowed } from "@/lib/cron";
import { teamDigest } from "@/lib/email/templates";
import { sendMail, teamInbox } from "@/lib/email/send";

export const runtime = "nodejs";

/** Daily team digest: what came in over the last day and which follow-ups are due. Also tidies expired sign-in codes. */
export async function GET(req: Request) {
  if (!cronAllowed(req)) return new Response("Unauthorized", { status: 401 });
  if (!dbConfigured()) return Response.json({ skipped: true });
  await q("delete from login_codes where expires_at < now() - interval '1 day'");
  await q("delete from rate_limits where window_start < now() - interval '1 day'");
  if (!teamInbox().length) return Response.json({ skipped: "no TEAM_EMAILS" });
  const c = await one<{ leads: number; apps: number; regs: number }>(
    `select (select count(*)::int from leads where created_at > now() - interval '1 day') as leads,
            (select count(*)::int from applications where created_at > now() - interval '1 day') as apps,
            (select count(*)::int from registrations where created_at > now() - interval '1 day') as regs`);
  const due = await q<{ title: string; next_action: string | null }>("select title, next_action from leads where next_action_on <= current_date and stage not in ('won', 'lost') order by next_action_on limit 25");
  if (!c || c.leads + c.apps + c.regs + due.length === 0) return Response.json({ skipped: "nothing to report" });
  await sendMail(teamInbox(), teamDigest(
    [["New leads (24h)", String(c.leads)], ["New candidate applications", String(c.apps)], ["New event registrations", String(c.regs)]],
    due.map((d) => `${d.title}${d.next_action ? `: ${d.next_action}` : ""}`),
  ));
  return Response.json({ ok: true });
}
