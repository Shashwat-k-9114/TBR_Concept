"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff, isTeam } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { insert, one, q, update } from "@/lib/db/sql";
import { instagramConfigured, publishInstagram } from "@/lib/instagram";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const ist = (v: string | null) => (v ? new Date(`${v}:00+05:30`).toISOString() : null);
const refresh = (id?: string) => { revalidatePath("/admin/social"); if (id) revalidatePath(`/admin/social/${id}`); revalidatePath("/admin"); };
const EDITOR_STATUSES = ["idea", "draft", "review"];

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

/** Shared with the hourly scheduler. Publishes the Instagram part; other platforms are marked published by hand. */
export async function publishPost(id: string, actorId: string | null): Promise<string> {
  if (!instagramConfigured()) return "Instagram isn't connected. Post it from the app, then use “Mark as published”.";
  const p = await one<{ title: string; caption: string; hashtags: string | null; media_ids: string[]; video_url: string | null; platforms: string[]; status: string }>(
    "update social_posts set error = null where id = $1 and status in ('approved', 'scheduled', 'failed') returning title, caption, hashtags, media_ids, video_url, platforms, status", [id]);
  if (!p) return "Only approved posts can be published.";
  if (!p.platforms.includes("instagram")) return "This post isn't for Instagram.";
  const media = p.media_ids.length ? await q<{ id: string; jpeg_url: string | null }>("select id, jpeg_url from media where id = any($1::uuid[])", [p.media_ids]) : [];
  const images = p.media_ids.map((m) => media.find((x) => x.id === m)?.jpeg_url).filter((u): u is string => Boolean(u && u.startsWith("https://")));
  try {
    const r = await publishInstagram({ caption: [p.caption, p.hashtags].filter(Boolean).join("\n\n").slice(0, 2200), images, videoUrl: p.video_url });
    await q("update social_posts set status = 'published', published_at = now(), published_url = coalesce($1, published_url), external_ids = external_ids || $2::jsonb where id = $3",
      [r.permalink ?? null, JSON.stringify({ instagram: r.id }), id]);
    await audit(actorId, "post.published", "post", id, `Published “${p.title}” to Instagram`);
    refresh(id);
    return "Published to Instagram.";
  } catch (e) {
    await q("update social_posts set status = 'failed', error = $1 where id = $2", [(e as Error).message.slice(0, 500), id]);
    refresh(id);
    return `Instagram said: ${(e as Error).message}`;
  }
}

export async function markPublished(id: string, f: FormData) {
  const me = await assertStaff("editor");
  const url = str(f, "published_url");
  const p = await one<{ title: string; media_ids: string[]; format: string; caption: string }>(
    "update social_posts set status = 'published', published_at = coalesce(published_at, now()), published_url = $1 where id = $2 returning title, media_ids, format, caption", [url, id]);
  if (p && url && f.get("show_on_site") === "on" && /^https:\/\//.test(url)) {
    const u = url.toLowerCase();
    const platform = u.includes("instagram.com") ? "instagram" : u.includes("youtu") ? "youtube" : u.includes("linkedin.com") ? "linkedin" : u.includes("x.com") || u.includes("twitter.com") ? "x" : "other";
    const format = u.includes("/reel") ? "reel" : u.includes("/shorts/") ? "short" : platform === "youtube" ? "video" : "post";
    await q("insert into social_items (platform, format, url, title, thumb_id, posted_on) values ($1, $2, $3, $4, $5, current_date)", [platform, format, url, p.title, p.media_ids[0] ?? null]);
    revalidatePath("/api/public/home");
    revalidatePath("/gallery");
  }
  if (p) await audit(me.id, "post.published", "post", id, `Marked “${p.title}” as published`);
  refresh(id);
}

export async function deletePost(id: string) {
  await assertStaff();
  await q("delete from social_posts where id = $1", [id]);
  refresh();
  redirect("/admin/social");
}
