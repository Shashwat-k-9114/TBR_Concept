import { purgeOld } from "@/lib/analytics/collect";
import { syncDue } from "@/lib/social/sync";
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
  await purgeOld(400); // website analytics: ~13 months, and yesterday's visitor key
  await syncDue(3).catch(() => []); // social accounts, in case the hourly job is off
  if (!teamInbox().length) return Response.json({ skipped: "no TEAM_EMAILS" });
  const c = await one<{ leads: number; apps: number; regs: number }>(
    `select (select count(*)::int from leads where created_at > now() - interval '1 day') as leads,
            (select count(*)::int from applications where created_at > now() - interval '1 day') as apps,
            (select count(*)::int from registrations where created_at > now() - interval '1 day') as regs`);
  const due = await q<{ title: string; next_action: string | null }>("select title, next_action from leads where next_action_on <= current_date and stage not in ('won', 'lost') order by next_action_on limit 25");
  const tasks = await q<{ title: string; who: string | null }>("select t.title, coalesce(u.full_name, u.email) who from tasks t left join users u on u.id = t.assignee_id where t.status <> 'done' and t.due_on <= current_date order by t.due_on limit 25");
  const posts = await q<{ title: string; status: string; platforms: string[] }>("select title, status, platforms from social_posts where (scheduled_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date and status <> 'published' order by scheduled_at");
  if (!c || c.leads + c.apps + c.regs + due.length + tasks.length + posts.length === 0) return Response.json({ skipped: "nothing to report" });
  await sendMail(teamInbox(), teamDigest(
    [["New leads (24h)", String(c.leads)], ["New candidate applications", String(c.apps)], ["New event registrations", String(c.regs)]],
    [
      ...due.map((d) => `${d.title}${d.next_action ? `: ${d.next_action}` : ""}`),
      ...tasks.map((t) => `Task: ${t.title}${t.who ? ` (${t.who})` : ""}`),
      ...posts.map((p) => `Posting today on ${p.platforms.join(", ")}: ${p.title} (${p.status})`),
    ],
  ));
  return Response.json({ ok: true });
}
