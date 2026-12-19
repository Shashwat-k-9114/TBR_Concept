import "server-only";
import { api, type Connection } from "./connections";
import type { DayStats, Identity, MediaItem, PublishInput, PublishResult, TokenSet } from "./types";

/** YouTube Data API v3 + YouTube Analytics API v2, with Google OAuth (offline access for refresh tokens). */
const auth = (c: Connection | string) => ({ Authorization: `Bearer ${typeof c === "string" ? c : c.token}` });

export async function ytExchange(code: string, redirectUri: string): Promise<TokenSet> {
  const body = new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: redirectUri, grant_type: "authorization_code" });
  const t = await api<{ access_token: string; expires_in: number; refresh_token?: string; scope?: string }>("https://oauth2.googleapis.com/token", { method: "POST", body, label: "Google sign-in" });
  return { token: t.access_token, expires_in: t.expires_in, refresh: t.refresh_token ?? null, scopes: t.scope?.split(" ") };
}

export async function ytRefresh(c: Connection): Promise<TokenSet> {
  if (!c.refresh) throw Object.assign(new Error("YouTube needs to be connected again."), { expired: true });
  const body = new URLSearchParams({ refresh_token: c.refresh, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, grant_type: "refresh_token" });
  const t = await api<{ access_token: string; expires_in: number }>("https://oauth2.googleapis.com/token", { method: "POST", body, label: "Google token refresh" });
  return { token: t.access_token, expires_in: t.expires_in };
}

type Channel = { id: string; snippet: { title: string; customUrl?: string; thumbnails?: { default?: { url: string } } }; statistics: { subscriberCount?: string; viewCount?: string; videoCount?: string; hiddenSubscriberCount?: boolean }; contentDetails: { relatedPlaylists: { uploads: string } } };
const channel = async (c: Connection | string) => {
  const r = await api<{ items?: Channel[] }>("https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true", { headers: auth(c), label: "YouTube channel" });
  if (!r.items?.length) throw new Error("This Google account has no YouTube channel.");
  return r.items[0];
};

export async function ytIdentity(token: string): Promise<Identity> {
  const ch = await channel(token);
  return { account_id: ch.id, account_name: ch.snippet.title, account_handle: ch.snippet.customUrl ?? null, avatar_url: ch.snippet.thumbnails?.default?.url ?? null, meta: { uploads: ch.contentDetails.relatedPlaylists.uploads } };
}

/** ISO 8601 duration (PT1H2M3S) to seconds. */
const seconds = (d: string) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d); return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0; };
const n = (v?: string | number) => (v === undefined || v === null || v === "" ? undefined : Number(v));

/** Subscribers today, plus daily views, watch time and subscriber gains for the last `days` days (YouTube reports with a 2 to 3 day delay). */
export async function ytAccountDays(c: Connection, days: number): Promise<DayStats[]> {
  const ch = await channel(c);
  const end = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  const start = new Date(Date.parse(`${end}T00:00:00Z`) - (days - 1) * 86400000).toISOString().slice(0, 10);
  const rep = await api<{ columnHeaders: { name: string }[]; rows?: (string | number)[][] }>(
    `https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({ ids: "channel==MINE", startDate: start, endDate: end, metrics: "views,estimatedMinutesWatched,subscribersGained,subscribersLost,likes,comments,shares", dimensions: "day", sort: "day" })}`,
    { headers: auth(c), label: "YouTube Analytics" }).catch(() => ({ columnHeaders: [], rows: [] }));
  const cols = rep.columnHeaders.map((h) => h.name);
  const out: DayStats[] = (rep.rows ?? []).map((r) => {
    const g = (k: string) => n(r[cols.indexOf(k)] as number);
    return { day: String(r[0]), views: g("views"), watch_minutes: g("estimatedMinutesWatched"), followers_gained: g("subscribersGained"), followers_lost: g("subscribersLost"),
      engagements: (g("likes") ?? 0) + (g("comments") ?? 0) + (g("shares") ?? 0) };
  });
  const today = out.find((d) => d.day === end) ?? (out.push({ day: end }), out[out.length - 1]);
  Object.assign(today, { followers: ch.statistics.hiddenSubscriberCount ? undefined : n(ch.statistics.subscriberCount), media_count: n(ch.statistics.videoCount), raw: { lifetime_views: n(ch.statistics.viewCount) } });
  return out;
}

export async function ytMedia(c: Connection, limit = 50): Promise<MediaItem[]> {
  const uploads = (c.meta.uploads as string) ?? (await channel(c)).contentDetails.relatedPlaylists.uploads;
  const pl = await api<{ items?: { contentDetails: { videoId: string } }[] }>(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=${limit}&playlistId=${uploads}`, { headers: auth(c), label: "YouTube uploads" });
  const ids = (pl.items ?? []).map((i) => i.contentDetails.videoId);
  if (!ids.length) return [];
  const v = await api<{ items: { id: string; snippet: { title: string; description?: string; publishedAt: string; thumbnails?: { medium?: { url: string } } }; statistics: { viewCount?: string; likeCount?: string; commentCount?: string }; contentDetails: { duration: string } }[] }>(
    `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${ids.join(",")}`, { headers: auth(c), label: "YouTube videos" });
  // Watch time and shares per video come from Analytics (one request for all of them).
  const per = await api<{ rows?: (string | number)[][] }>(
    `https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({ ids: "channel==MINE", startDate: "2020-01-01", endDate: new Date().toISOString().slice(0, 10), metrics: "estimatedMinutesWatched,shares", dimensions: "video", filters: `video==${ids.join(",")}` })}`,
    { headers: auth(c), label: "YouTube per-video analytics" }).catch(() => ({ rows: [] }));
  const extra = new Map((per.rows ?? []).map((r) => [String(r[0]), { watch_minutes: Number(r[1]), shares: Number(r[2]) }]));
  return v.items.map((x) => {
    const short = seconds(x.contentDetails.duration) <= 180;
    return { external_id: x.id, permalink: short ? `https://youtube.com/shorts/${x.id}` : `https://www.youtube.com/watch?v=${x.id}`, caption: x.snippet.title, media_type: short ? "short" : "video",
      thumbnail_url: x.snippet.thumbnails?.medium?.url ?? null, posted_at: x.snippet.publishedAt,
      metrics: { views: n(x.statistics.viewCount), likes: n(x.statistics.likeCount), comments: n(x.statistics.commentCount), ...extra.get(x.id) } };
  });
}

/**
 * Uploads the post's video. With a future publishAt, YouTube itself publishes it at that time (it stays private until then).
 * Note: until the Google project passes YouTube's API audit, YouTube keeps API uploads private.
 */
export async function ytPublish(c: Connection, p: PublishInput): Promise<PublishResult> {
  if (!p.videoUrl) throw new Error("YouTube needs a video. Add one to the post.");
  const src = await fetch(p.videoUrl, { signal: AbortSignal.timeout(120000) });
  if (!src.ok) throw new Error("Couldn't read the video file.");
  const bytes = new Uint8Array(await src.arrayBuffer());
  const future = p.publishAt && Date.parse(p.publishAt) > Date.now() + 15 * 60000 ? new Date(p.publishAt).toISOString() : null;
  const meta = {
    snippet: { title: p.title.slice(0, 100), description: p.caption.slice(0, 5000), categoryId: "22" },
    status: { privacyStatus: future ? "private" : "public", ...(future ? { publishAt: future } : {}), selfDeclaredMadeForKids: false },
  };
  const start = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST", headers: { ...auth(c), "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": src.headers.get("content-type") ?? "video/mp4", "X-Upload-Content-Length": String(bytes.byteLength) },
    body: JSON.stringify(meta),
  });
  const loc = start.headers.get("location");
  if (!start.ok || !loc) throw new Error(`YouTube upload: ${(await start.text()).slice(0, 200)}`);
  const done = await api<{ id: string }>(loc, { method: "PUT", headers: { "Content-Type": src.headers.get("content-type") ?? "video/mp4" }, body: bytes, label: "YouTube upload" });
  return { id: done.id, permalink: `https://www.youtube.com/watch?v=${done.id}`, scheduled: Boolean(future) };
}
