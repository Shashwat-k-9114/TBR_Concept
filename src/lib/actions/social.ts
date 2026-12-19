"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff, isTeam } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { insert, one, q, update } from "@/lib/db/sql";
import { connectedPlatforms, publishTo } from "@/lib/social/sync";
import type { Platform } from "@/lib/social/connections";
import { METRIC_KEYS, PLATFORM_IDS, platformOf, type Metrics, type PlatformId } from "@/lib/social";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const ist = (v: string | null) => (v ? new Date(`${v}:00+05:30`).toISOString() : null);
const refresh = (id?: string) => { revalidatePath("/admin/social"); if (id) revalidatePath(`/admin/social/${id}`); revalidatePath("/admin"); };
const EDITOR_STATUSES = ["idea", "draft", "review"];

/** Reads url_<platform> and <metric>_<platform> fields. Links must be https and match their platform. */
function readLinks(f: FormData) {
  const urls: Partial<Record<PlatformId, string>> = {};
  const metrics: Metrics = {};
  for (const p of PLATFORM_IDS) {
    const u = str(f, `url_${p}`);
    if (u) {
      if (!/^https:\/\//i.test(u)) return { urls, metrics, error: `The ${p} link must start with https://` };
      const actual = platformOf(u);
      if (actual && actual !== p) return { urls, metrics, error: `The link in the ${p} box is a ${actual} link.` };
      urls[p] = u.slice(0, 600);
    }
    const m: Record<string, number> = {};
    for (const k of METRIC_KEYS) {
      const raw = str(f, `${k}_${p}`)?.replace(/[,\s]/g, "");
      if (!raw) continue;
      const n = /^\d+(\.\d+)?[kKmM]?$/.test(raw) ? Math.round(parseFloat(raw) * (/k$/i.test(raw) ? 1e3 : /m$/i.test(raw) ? 1e6 : 1)) : NaN;
      if (Number.isFinite(n)) m[k] = n;
    }
    if (Object.keys(m).length) metrics[p] = m;
  }
  return { urls, metrics, error: null as string | null };
}

/** Adds published links to the website's reels strip, skipping ones already there. */
async function showOnSite(urls: string[], title: string, thumb: string | null, format: string) {
  for (const url of urls) {
    const platform = platformOf(url);
    const site = platform === "facebook" || !platform ? "other" : platform;
    const fmt = url.includes("/reel") ? "reel" : url.includes("/shorts/") ? "short" : platform === "youtube" ? "video" : ["carousel"].includes(format) ? "carousel" : "post";
    await q("insert into social_items (platform, format, url, title, thumb_id, posted_on) select $1, $2, $3, $4, $5, current_date where not exists (select 1 from social_items where url = $3)", [site, fmt, url, title, thumb]);
  }
  if (urls.length) { revalidatePath("/api/public/home"); revalidatePath("/gallery"); }
}

export async function savePost(id: string | null, f: FormData) {
  const me = await assertStaff("editor");
  let status = str(f, "status") ?? "draft";
  if (!isTeam(me) && !EDITOR_STATUSES.includes(status)) status = "review"; // interns submit; the team approves
  const row = {
    title: str(f, "title") ?? "Untitled post", platforms: f.getAll("platforms").map(String).filter(Boolean), format: str(f, "format") ?? "post",
    status, scheduled_at: ist(str(f, "scheduled_at")), caption: String(f.get("caption") ?? ""), hashtags: str(f, "hashtags"),
    media_ids: f.getAll("media_ids").map(String).filter((x) => /^[0-9a-f-]{36}$/.test(x)), video_url: str(f, "video_url"),
    assignee_id: str(f, "assignee_id"), event_id: str(f, "event_id"), campaign_tag: str(f, "campaign_tag"), notes: str(f, "notes"),
    auto_publish: f.get("auto_publish") === "on",
    ...(isTeam(me) && (status === "approved" || status === "scheduled") ? { approved_by: me.id } : {}),
  };
  if (!row.platforms.length) row.platforms = ["instagram"];
  let pid = id;
  if (id) {
    const before = await one<{ status: string }>("select status from social_posts where id = $1", [id]);
    await update("social_posts", id, row);
    if (before?.status !== status) await audit(me.id, `post.${status}`, "post", id, `“${row.title}” → ${status}`);
  } else {
    pid = (await insert<{ id: string }>("social_posts", { ...row, created_by: me.id }, "id")).id;
    await audit(me.id, "post.create", "post", pid, `New ${row.platforms.join("/")} ${row.format}: “${row.title}”`);
  }
  refresh(pid!);
  redirect(`/admin/social/${pid}?saved=1`);
}

export async function movePost(id: string, date: string) {
  await assertStaff("editor");
  // Keep the time of day, change the date (drag on the calendar).
  await q(`update social_posts set scheduled_at = (($1::date + coalesce((scheduled_at at time zone 'Asia/Kolkata')::time, time '18:00')) at time zone 'Asia/Kolkata') where id = $2`, [date, id]);
  refresh(id);
  return { ok: true };
}

export async function publishNow(id: string) {
  const me = await assertStaff();
  return publishPost(id, me.id);
}

/**
 * Shared with the hourly scheduler. Publishes to every platform on the post that is connected and not yet posted,
 * so a retry never posts twice. Platforms that aren't connected stay manual: post there, then paste the link.
 */
export async function publishPost(id: string, actorId: string | null): Promise<string> {
  const live = await connectedPlatforms();
  const p = await one<{ title: string; caption: string; hashtags: string | null; media_ids: string[]; video_url: string | null; platforms: string[]; status: string; scheduled_at: string | null; external_ids: Record<string, string> }>(
    "update social_posts set error = null where id = $1 and status in ('approved', 'scheduled', 'failed') returning title, caption, hashtags, media_ids, video_url, platforms, status, scheduled_at, external_ids", [id]);
  if (!p) return "Only approved posts can be published.";
  const targets = p.platforms.filter((x): x is Platform => live.has(x as Platform) && !p.external_ids?.[x]);
  if (!targets.length) return live.size ? "Nothing left to publish automatically on this post's platforms. Post the rest by hand and paste the links." : "No platform is connected yet. Post it yourself, then paste the live link below.";
  const media = p.media_ids.length ? await q<{ id: string; jpeg_url: string | null }>("select id, jpeg_url from media where id = any($1::uuid[])", [p.media_ids]) : [];
  const images = p.media_ids.map((m) => media.find((x) => x.id === m)?.jpeg_url).filter((u): u is string => Boolean(u && u.startsWith("https://")));
  const caption = [p.caption, p.hashtags].filter(Boolean).join("\n\n");
  const done: string[] = [], failed: string[] = [];
  for (const platform of targets) {
    try {
      const r = await publishTo(platform, { title: p.title, caption, images, videoUrl: p.video_url, publishAt: p.scheduled_at });
      await q(`update social_posts set external_ids = external_ids || jsonb_build_object($1::text, $2::text),
                 published_urls = case when $3::text is null then published_urls else published_urls || jsonb_build_object($1::text, $3::text) end,
                 published_url = coalesce(published_url, $3) where id = $4`, [platform, r.id, r.permalink, id]);
      done.push(r.scheduled ? `${platform} (YouTube will publish it at the scheduled time)` : platform);
    } catch (e) {
      failed.push(`${platform}: ${(e as Error).message}`);
    }
  }
  const allAuto = p.platforms.every((x) => live.has(x as Platform));
  const status = failed.length ? "failed" : allAuto ? "published" : p.status;
  await q(`update social_posts set status = $1, error = $2, published_at = case when $3 then coalesce(published_at, now()) else published_at end where id = $4`,
    [status, failed.length ? failed.join(" · ").slice(0, 500) : null, done.length > 0, id]);
  if (done.length) await audit(actorId, "post.published", "post", id, `Published “${p.title}” to ${done.join(", ")}`);
  refresh(id);
  return [done.length ? `Published to ${done.join(", ")}.` : "", failed.length ? `Problems: ${failed.join(" · ")}` : "", !allAuto && !failed.length ? "Post the other platforms by hand and paste their links." : ""].filter(Boolean).join(" ");
}

/** Saves the live links (and reach numbers) for every platform a post went out on. */
export type LinkState = { ok?: boolean; error?: string } | null;

export async function saveLinks(id: string, _prev: LinkState, f: FormData): Promise<LinkState> {
  const me = await assertStaff("editor");
  const { urls, metrics, error } = readLinks(f);
  if (error) return { error };
  const list = Object.values(urls);
  const p = await one<{ title: string; media_ids: string[]; format: string; status: string }>(
    `update social_posts set published_urls = $1::jsonb, metrics = $2::jsonb, metrics_at = case when $2::jsonb = '{}'::jsonb then metrics_at else now() end,
       published_url = $3, status = case when $3::text is null then status else 'published' end,
       published_at = case when $3::text is null then published_at else coalesce(published_at, now()) end, error = null
     where id = $4 returning title, media_ids, format, status`,
    [JSON.stringify(urls), JSON.stringify(metrics), list[0] ?? null, id]);
  if (!p) return { error: "That post no longer exists." };
  const site = PLATFORM_IDS.filter((x) => f.get(`site_${x}`) === "on" && urls[x]).map((x) => urls[x]!);
  await showOnSite(site, p.title, p.media_ids[0] ?? null, p.format);
  await audit(me.id, "post.links", "post", id, `Live links for “${p.title}”: ${Object.keys(urls).join(", ") || "none"}`);
  refresh(id);
  revalidatePath("/admin/social/library");
  return { ok: true };
}

/** One-step entry for content that is already live (posted from a phone, a collab, an older post). */
export async function logPublished(_prev: LinkState, f: FormData): Promise<LinkState> {
  const me = await assertStaff("editor");
  const { urls, metrics, error } = readLinks(f);
  if (error) return { error };
  const list = Object.values(urls);
  if (!list.length) return { error: "Paste at least one link." };
  const day = str(f, "published_on") ?? new Date().toISOString().slice(0, 10);
  const when = new Date(`${day}T12:00:00+05:30`).toISOString();
  const title = str(f, "title") ?? "Untitled post";
  const format = str(f, "format") ?? (list.some((u) => /\/reel|\/shorts\//.test(u)) ? "reel" : "post");
  const row = await insert<{ id: string }>("social_posts", {
    title, platforms: Object.keys(urls), format, status: "published", scheduled_at: when, published_at: when, caption: String(f.get("caption") ?? ""),
    published_urls: urls, metrics, ...(Object.keys(metrics).length ? { metrics_at: new Date().toISOString() } : {}), published_url: list[0],
    event_id: str(f, "event_id"), campaign_tag: str(f, "campaign_tag"), created_by: me.id, assignee_id: me.id,
  }, "id");
  if (f.get("show_on_site") === "on") await showOnSite(list, title, null, format);
  await audit(me.id, "post.published", "post", row.id, `Logged live post “${title}” (${Object.keys(urls).join(", ")})`);
  refresh(row.id);
  revalidatePath("/admin/social/library");
  redirect("/admin/social/library?logged=1");
}

export async function deletePost(id: string) {
  await assertStaff();
  await q("delete from social_posts where id = $1", [id]);
  refresh();
  redirect("/admin/social");
}
