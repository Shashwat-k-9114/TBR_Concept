import { dbConfigured, q } from "@/lib/db/sql";
import { cronAllowed } from "@/lib/cron";
import { runCampaign } from "@/lib/campaigns";
import { publishPost } from "@/lib/actions/social";
import { connectedPlatforms, syncDue } from "@/lib/social/sync";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Sends campaigns whose time has come and auto-publishes approved Instagram posts. */
export async function GET(req: Request) {
  if (!cronAllowed(req)) return new Response("Unauthorized", { status: 401 });
  if (!dbConfigured()) return Response.json({ skipped: true });
  const out: Record<string, unknown> = {};
  const due = await q<{ id: string; created_by: string | null }>("select id, created_by from campaigns where status = 'scheduled' and scheduled_at <= now() order by scheduled_at limit 5");
  out.campaigns = [];
  for (const c of due) (out.campaigns as unknown[]).push({ id: c.id, ...(await runCampaign(c.id, c.created_by).catch((e: Error) => ({ error: e.message }))) });
  const live = [...(await connectedPlatforms())];
  if (live.length) {
    const posts = await q<{ id: string }>(
      "select id from social_posts where auto_publish and status in ('approved', 'scheduled') and platforms && $1::text[] and scheduled_at <= now() and scheduled_at > now() - interval '2 days' order by scheduled_at limit 4", [live]);
    out.posts = [];
    for (const p of posts) (out.posts as unknown[]).push({ id: p.id, result: await publishPost(p.id, null) });
    out.sync = await syncDue(2);
  }
  return Response.json(out);
}
