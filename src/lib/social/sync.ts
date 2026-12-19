import "server-only";
import { one, q } from "@/lib/db/sql";
import { audit } from "@/lib/audit";
import { connections, markError, updateToken, type Connection, type Platform } from "./connections";
import { igAccountDays, igMedia, igPublish, igRefresh } from "./instagram";
import { ytAccountDays, ytMedia, ytPublish, ytRefresh } from "./youtube";
import { liAccountDays, liMedia, liPublish, liRefresh } from "./linkedin";
import type { DayStats, MediaItem, PublishInput, PublishResult, TokenSet } from "./types";

const DRIVERS: Record<Platform, {
  days: (c: Connection, n: number) => Promise<DayStats[]>; media: (c: Connection) => Promise<MediaItem[]>;
  refresh: (c: Connection) => Promise<TokenSet>; publish: (c: Connection, p: PublishInput) => Promise<PublishResult>;
  refreshWithin: number; // refresh when the token expires within this many ms
}> = {
  instagram: { days: igAccountDays, media: igMedia, refresh: igRefresh, publish: igPublish, refreshWithin: 15 * 86400000 },
  youtube: { days: ytAccountDays, media: ytMedia, refresh: ytRefresh, publish: ytPublish, refreshWithin: 5 * 60000 },
  linkedin: { days: liAccountDays, media: liMedia, refresh: liRefresh, publish: liPublish, refreshWithin: 7 * 86400000 },
};

/** Keeps a connection's token fresh. Returns null when the person has to connect again. */
export async function fresh(c: Connection): Promise<Connection | null> {
  const left = c.token_expires_at ? Date.parse(c.token_expires_at) - Date.now() : Infinity;
  if (left > DRIVERS[c.platform].refreshWithin) return c;
  try {
    const t = await DRIVERS[c.platform].refresh(c);
    await updateToken(c.id, t.token, t.expires_in ?? null, t.refresh);
    return { ...c, token: t.token, refresh: t.refresh ?? c.refresh };
  } catch (e) {
    if (left > 0 && !(e as { expired?: boolean }).expired) return c; // still valid; try again next time
    await markError(c.id, (e as Error).message, true);
    return null;
  }
}

async function saveDays(c: Connection, days: DayStats[]) {
  for (const d of days) {
    await q(
      `insert into social_account_daily (platform, account_id, day, followers, following, media_count, views, reach, profile_views, website_clicks, engagements, followers_gained, followers_lost, watch_minutes, raw)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb)
       on conflict (platform, account_id, day) do update set
         followers = coalesce(excluded.followers, social_account_daily.followers), following = coalesce(excluded.following, social_account_daily.following),
         media_count = coalesce(excluded.media_count, social_account_daily.media_count), views = coalesce(excluded.views, social_account_daily.views),
         reach = coalesce(excluded.reach, social_account_daily.reach), profile_views = coalesce(excluded.profile_views, social_account_daily.profile_views),
         website_clicks = coalesce(excluded.website_clicks, social_account_daily.website_clicks), engagements = coalesce(excluded.engagements, social_account_daily.engagements),
         followers_gained = coalesce(excluded.followers_gained, social_account_daily.followers_gained), followers_lost = coalesce(excluded.followers_lost, social_account_daily.followers_lost),
         watch_minutes = coalesce(excluded.watch_minutes, social_account_daily.watch_minutes), raw = social_account_daily.raw || excluded.raw`,
      [c.platform, c.account_id, d.day, d.followers ?? null, d.following ?? null, d.media_count ?? null, d.views ?? null, d.reach ?? null, d.profile_views ?? null,
        d.website_clicks ?? null, d.engagements ?? null, d.followers_gained ?? null, d.followers_lost ?? null, d.watch_minutes ?? null, JSON.stringify(d.raw ?? {})]);
  }
}

/** Stores each item, keeps a daily snapshot of its numbers, links it to the calendar post, and copies the numbers onto that post. */
async function saveMedia(c: Connection, items: MediaItem[]) {
  const today = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  for (const m of items) {
    const clean = Object.fromEntries(Object.entries(m.metrics).filter(([, v]) => typeof v === "number" && Number.isFinite(v)));
    const row = await one<{ id: string; post_id: string | null }>(
      `insert into social_media (platform, account_id, external_id, permalink, caption, media_type, thumbnail_url, posted_at, metrics, metrics_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, now())
       on conflict (platform, external_id) do update set permalink = excluded.permalink, caption = excluded.caption, media_type = excluded.media_type,
         thumbnail_url = coalesce(excluded.thumbnail_url, social_media.thumbnail_url), posted_at = excluded.posted_at, metrics = excluded.metrics, metrics_at = now()
       returning id, post_id`,
      [c.platform, c.account_id, m.external_id, m.permalink, m.caption?.slice(0, 4000) ?? null, m.media_type, m.thumbnail_url, m.posted_at, JSON.stringify(clean)]);
    if (!row) continue;
    await q("insert into social_media_daily (media_id, day, metrics) values ($1, $2, $3::jsonb) on conflict (media_id, day) do update set metrics = excluded.metrics", [row.id, today, JSON.stringify(clean)]);
    let postId = row.post_id;
    if (!postId) {
      // Match by the platform id we stored at publish time, or by the live link someone pasted.
      const p = await one<{ id: string }>(
        `select id from social_posts where external_ids->>$1 = $2 or published_urls->>$1 = $3 or ($4::text is not null and rtrim(published_urls->>$1, '/') = rtrim($4, '/')) limit 1`,
        [c.platform, m.external_id, m.permalink ?? "", m.permalink]);
      if (p) { postId = p.id; await q("update social_media set post_id = $1 where id = $2", [p.id, row.id]); }
    }
    if (postId) {
      await q(`update social_posts set metrics = metrics || jsonb_build_object($1::text, $2::jsonb), metrics_at = now(),
                 published_urls = case when $3::text is null or published_urls ? $1 then published_urls else published_urls || jsonb_build_object($1::text, $3::text) end
               where id = $4`, [c.platform, JSON.stringify(clean), m.permalink, postId]);
    }
  }
}

/** Pulls everything for one connection. The first sync backfills more days. */
export async function syncConnection(conn: Connection, actorId: string | null = null): Promise<string> {
  const c = await fresh(conn);
  if (!c) return `${conn.platform}: needs to be connected again`;
  try {
    const first = !c.last_sync_at;
    const d = DRIVERS[c.platform];
    await saveDays(c, await d.days(c, c.platform === "instagram" ? (first ? 14 : 2) : first ? 90 : 7));
    await saveMedia(c, await d.media(c));
    await q("update social_connections set last_sync_at = now(), status = 'active', error = null where id = $1", [c.id]);
    if (actorId) await audit(actorId, "social.sync", "social", null, `Synced ${c.platform} (${c.account_name ?? c.account_id})`);
    return `${c.platform}: synced`;
  } catch (e) {
    const err = e as Error & { status?: number };
    await markError(c.id, err.message, err.status === 401 || err.status === 190);
    return `${c.platform}: ${err.message}`;
  }
}

/** Hourly job: syncs any connection not synced in the last 6 hours (one at a time keeps it inside the time limit). */
export async function syncDue(max = 2): Promise<string[]> {
  const due = (await connections()).filter((c) => c.status !== "expired" && (!c.last_sync_at || Date.now() - Date.parse(c.last_sync_at) > 6 * 3600000)).slice(0, max);
  const out: string[] = [];
  for (const c of due) out.push(await syncConnection(c));
  return out;
}

export async function publishTo(platform: Platform, input: PublishInput): Promise<PublishResult> {
  const conn = (await connections()).find((c) => c.platform === platform);
  if (!conn) throw new Error(`${platform} isn't connected.`);
  const c = await fresh(conn);
  if (!c) throw new Error(`${platform} needs to be connected again.`);
  return DRIVERS[platform].publish(c, input);
}

export const connectedPlatforms = async () => new Set((await connections()).filter((c) => c.status === "active").map((c) => c.platform));
