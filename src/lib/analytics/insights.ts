import "server-only";
import { one, q } from "@/lib/db/sql";
import { bestTimes, content, socialSummary, webEvents, webFunnels, webSources, webTotals, type Range } from "./queries";
const PLATFORM_NAME: Record<string, string> = { instagram: "Instagram", youtube: "YouTube", linkedin: "LinkedIn", x: "X" };

export type Insight = { tone: "good" | "warn" | "info"; icon: string; title: string; detail: string; action?: { href: string; label: string } };
const pct = (n: number) => `${Math.round(n * 100)}%`;
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const BLOCK = ["midnight", "3 am", "6 am", "9 am", "noon", "3 pm", "6 pm", "9 pm"];

/** Plain-language findings from the numbers, each with the one thing to do next. Only says what the data supports. */
export async function insights(r: Range, opts: { team: boolean }): Promise<Insight[]> {
  const out: Insight[] = [];
  const [items, social] = await Promise.all([content(r.prevFrom, r.to), socialSummary(r)]);
  const cur = items.filter((i) => i.posted_at && i.posted_at.slice(0, 10) >= r.from);

  // Best time to post: needs enough posts to mean anything.
  if (items.length >= 8) {
    const { grid, counts } = bestTimes(items);
    const avg = items.reduce((s, i) => s + (i.reach || i.views ? i.engagements / (i.reach || i.views) : 0), 0) / items.length * 100;
    let best = { v: 0, d: 0, h: 0 };
    grid.forEach((row, d) => row.forEach((v, h) => { if (counts[d][h] >= 2 && v > best.v) best = { v, d, h }; }));
    if (best.v && avg && best.v / avg >= 1.3) {
      const next = new Date(); const want = (best.d + 1) % 7; while (next.getDay() !== want) next.setDate(next.getDate() + 1);
      out.push({ tone: "good", icon: "⏰", title: `Post on ${DAYS[best.d]}s around ${BLOCK[best.h]}`, detail: `Posts at that time get ${(best.v / avg).toFixed(1)}× the usual engagement (from ${counts[best.d][best.h]} posts).`,
        action: { href: `/admin/social/new?date=${next.toISOString().slice(0, 10)}`, label: "Plan one then" } });
    }
  }
  // Format that works.
  const byFormat = new Map<string, number[]>();
  for (const i of items) if (i.views && i.media_type) byFormat.set(i.media_type, [...(byFormat.get(i.media_type) ?? []), i.views]);
  const avgs = [...byFormat].filter(([, v]) => v.length >= 3).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length] as const).sort((a, b) => b[1] - a[1]);
  if (avgs.length >= 2 && avgs[0][1] / avgs[avgs.length - 1][1] >= 1.5)
    out.push({ tone: "good", icon: "🎬", title: `${avgs[0][0][0].toUpperCase() + avgs[0][0].slice(1)}s get ${(avgs[0][1] / avgs[avgs.length - 1][1]).toFixed(1)}× the views of ${avgs[avgs.length - 1][0]}s`,
      detail: "Shift more of the calendar to that format.", action: { href: "/admin/social/new", label: "Plan a post" } });
  // Top post this period.
  const top = [...cur].sort((a, b) => b.views - a.views)[0];
  if (top?.views) out.push({ tone: "info", icon: "⭐", title: `Best post: “${top.title.slice(0, 60)}”`, detail: `${top.views.toLocaleString("en-IN")} views on ${top.platform}. Reshare it on the other platforms or make a follow-up.`, action: top.post_id ? { href: `/admin/social/${top.post_id}`, label: "Open it" } : undefined });
  // Followers moving.
  for (const s of social) {
    if (s.followers === null || s.followersPrev === null || !s.followersPrev) continue;
    const ch = (s.followers - s.followersPrev) / s.followersPrev;
    if (ch <= -0.02) out.push({ tone: "warn", icon: "📉", title: `${PLATFORM_NAME[s.platform] ?? s.platform} lost ${s.followersPrev - s.followers} followers`, detail: `Down ${pct(-ch)} in ${r.days} days. Check what went out and how often.`, action: { href: "/admin/analytics/social", label: "See posts" } });
    else if (ch >= 0.05) out.push({ tone: "good", icon: "📈", title: `${PLATFORM_NAME[s.platform] ?? s.platform} grew ${pct(ch)}`, detail: `${s.followers - s.followersPrev} new followers in ${r.days} days.` });
    if (s.status !== "active") out.push({ tone: "warn", icon: "🔌", title: `${s.platform} stopped syncing`, detail: s.error ?? "Connect it again to keep the numbers coming.", action: { href: "/admin/analytics/social", label: "Reconnect" } });
  }
  // Posting gaps on platforms the team uses.
  const gaps = await q<{ platform: string; last: string }>(
    `select k as platform, max(coalesce(published_at, scheduled_at))::text last from social_posts, unnest(platforms) k where status = 'published' group by k having max(coalesce(published_at, scheduled_at)) < now() - interval '10 days'`);
  for (const g of gaps) {
    const planned = await one<{ n: number }>("select count(*)::int n from social_posts where $1 = any(platforms) and scheduled_at > now() and status <> 'published'", [g.platform]);
    if (!planned?.n) out.push({ tone: "warn", icon: "🗓️", title: `Nothing on ${g.platform} for ${Math.round((Date.now() - Date.parse(g.last)) / 86400000)} days`, detail: "And nothing planned. Regular posting keeps reach up.", action: { href: "/admin/social/new", label: "Plan a post" } });
  }
  // Live posts with no numbers.
  const blind = await one<{ n: number }>(
    "select count(*)::int n from social_posts p where status = 'published' and published_at < now() - interval '3 days' and metrics = '{}'::jsonb and not exists (select 1 from social_media m where m.post_id = p.id)");
  if (blind && blind.n >= 3) out.push({ tone: "info", icon: "✍️", title: `${blind.n} live posts have no numbers`, detail: "Connect the accounts to fill them in automatically, or type views and likes on each post.", action: { href: "/admin/analytics/social", label: "Connect accounts" } });

  if (opts.team) {
    const [t, tp, src, fun, ev] = await Promise.all([webTotals(r.from, r.to), webTotals(r.prevFrom, r.prevTo), webSources(r.from, r.to), webFunnels(r.from, r.to), webEvents(r.from, r.to)]);
    if (t && tp && tp.visits >= 20) {
      const ch = (t.visits - tp.visits) / tp.visits;
      if (Math.abs(ch) >= 0.25) out.push({ tone: ch > 0 ? "good" : "warn", icon: ch > 0 ? "🚀" : "🔻", title: `Website visits ${ch > 0 ? "up" : "down"} ${pct(Math.abs(ch))}`, detail: `${t.visits.toLocaleString("en-IN")} visits in ${r.days} days against ${tp.visits.toLocaleString("en-IN")} before.${src[0] ? ` Most came from ${src[0].key}.` : ""}`, action: { href: "/admin/analytics/website", label: "See where from" } });
    }
    const social = src.filter((s) => ["Instagram", "YouTube", "LinkedIn", "X", "Facebook", "WhatsApp"].includes(s.key));
    const bestConv = [...src].filter((s) => s.visits >= 10).sort((a, b) => b.conversions / b.visits - a.conversions / a.visits)[0];
    if (bestConv?.conversions) out.push({ tone: "good", icon: "🎯", title: `${bestConv.key} visitors fill in forms most`, detail: `${pct(bestConv.conversions / bestConv.visits)} of visits from ${bestConv.key} end with a form sent. Put more effort there.` });
    void social;
    for (const f of fun) if (f.views >= 30 && f.sent / f.views < 0.03)
      out.push({ tone: "warn", icon: "🧾", title: `Only ${pct(f.sent / f.views)} finish the ${f.form} form`, detail: `${f.views} people opened ${f.path} and ${f.sent} sent it. Make it shorter or say up front why it's worth it.`, action: { href: f.path, label: "Open the page" } });
    const lost = ev.filter((e) => e.name === "not_found").reduce((s, e) => s + e.n, 0);
    if (lost >= 5) out.push({ tone: "warn", icon: "🧭", title: `${lost} visits hit a missing page`, detail: `Most common: ${ev.find((e) => e.name === "not_found")?.detail ?? "unknown"}. Fix the link or add a redirect.`, action: { href: "/admin/analytics/website#events", label: "See which" } });
    if (t && t.visits >= 50 && !src.some((s) => /go|bio/i.test(s.key))) {
      const links = await one<{ n: number }>("select count(*)::int n from tracked_links");
      if (!links?.n) out.push({ tone: "info", icon: "🔗", title: "Use tracked links in bios and posters", detail: "A /go/ link shows exactly how many people each bio, post or poster sends to the site.", action: { href: "/admin/analytics/links", label: "Make a link" } });
    }
  }
  return out.slice(0, 8);
}
