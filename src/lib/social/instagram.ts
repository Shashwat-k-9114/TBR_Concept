import "server-only";
import { api, type Connection } from "./connections";
import { isoDay, type DayStats, type Identity, type MediaItem, type MediaMetrics, type PublishInput, type PublishResult, type TokenSet } from "./types";

/** Instagram API with Instagram Login (graph.instagram.com). Business or Creator accounts only. */
const V = () => process.env.IG_GRAPH_VERSION ?? "v23.0";
const G = (path: string, params: Record<string, string>, token: string) => `https://graph.instagram.com/${V()}/${path}?${new URLSearchParams({ ...params, access_token: token })}`;

export async function igExchange(code: string, redirectUri: string): Promise<TokenSet & { user_id: string }> {
  const body = new URLSearchParams({ client_id: process.env.INSTAGRAM_APP_ID!, client_secret: process.env.INSTAGRAM_APP_SECRET!, grant_type: "authorization_code", redirect_uri: redirectUri, code });
  const s = await api<{ access_token?: string; user_id?: string | number; data?: { access_token: string; user_id: string | number; permissions?: string }[] }>(
    "https://api.instagram.com/oauth/access_token", { method: "POST", body, label: "Instagram sign-in" });
  const short = s.data?.[0] ?? { access_token: s.access_token!, user_id: s.user_id! };
  // Swap the 1-hour token for a 60-day one.
  const long = await api<{ access_token: string; expires_in: number }>(
    `https://graph.instagram.com/access_token?${new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: process.env.INSTAGRAM_APP_SECRET!, access_token: short.access_token })}`, { label: "Instagram long-lived token" });
  return { token: long.access_token, expires_in: long.expires_in, user_id: String(short.user_id) };
}

/** Long-lived tokens can be refreshed any time after 24 hours and before they expire; each refresh gives 60 more days. */
export async function igRefresh(c: Connection): Promise<TokenSet> {
  const r = await api<{ access_token: string; expires_in: number }>(`https://graph.instagram.com/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: c.token })}`, { label: "Instagram token refresh" });
  return { token: r.access_token, expires_in: r.expires_in };
}

type Me = { user_id?: string; id: string; username?: string; name?: string; profile_picture_url?: string; followers_count?: number; follows_count?: number; media_count?: number };
const me = (token: string) => api<Me>(G("me", { fields: "user_id,id,username,name,profile_picture_url,followers_count,follows_count,media_count" }, token), { label: "Instagram account" });

export async function igIdentity(token: string): Promise<Identity> {
  const m = await me(token);
  return { account_id: String(m.user_id ?? m.id), account_name: m.name ?? m.username ?? null, account_handle: m.username ? `@${m.username}` : null, avatar_url: m.profile_picture_url ?? null };
}

const TOTALS = ["reach", "views", "profile_views", "website_clicks", "accounts_engaged", "total_interactions"] as const;

async function dayTotals(c: Connection, day: string) {
  const since = Math.floor(Date.parse(`${day}T00:00:00+05:30`) / 1000), until = since + 86400;
  const out: Record<string, number> = {};
  // Ask for all at once; if the platform rejects one metric, fall back to one by one so the rest still arrive.
  const read = async (metrics: readonly string[]) => {
    const r = await api<{ data: { name: string; total_value?: { value: number } }[] }>(
      G(`${c.account_id}/insights`, { metric: metrics.join(","), period: "day", metric_type: "total_value", since: String(since), until: String(until) }, c.token), { label: "Instagram insights" });
    for (const d of r.data ?? []) if (typeof d.total_value?.value === "number") out[d.name] = d.total_value.value;
  };
  try { await read(TOTALS); } catch { for (const m of TOTALS) await read([m]).catch(() => {}); }
  return out;
}

/** Today's follower count plus the full numbers for each of the last `days` days (IST). */
export async function igAccountDays(c: Connection, days: number): Promise<DayStats[]> {
  const m = await me(c.token);
  const out: DayStats[] = [];
  const today = isoDay(new Date(Date.now() + 5.5 * 3600000));
  for (let i = days - 1; i >= 0; i--) {
    const day = isoDay(new Date(Date.parse(`${today}T00:00:00Z`) - i * 86400000));
    const t = await dayTotals(c, day);
    out.push({ day, views: t.views, reach: t.reach, profile_views: t.profile_views, website_clicks: t.website_clicks, engagements: t.total_interactions, raw: t,
      ...(day === today ? { followers: m.followers_count, following: m.follows_count, media_count: m.media_count } : {}) });
  }
  return out;
}

type IgMedia = { id: string; caption?: string; media_type?: string; media_product_type?: string; permalink?: string; timestamp?: string; thumbnail_url?: string; media_url?: string; like_count?: number; comments_count?: number };
const MEDIA_METRICS = ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions"];

export async function igMedia(c: Connection, limit = 50): Promise<MediaItem[]> {
  const list = await api<{ data: IgMedia[] }>(G("me/media", { fields: "id,caption,media_type,media_product_type,permalink,timestamp,thumbnail_url,media_url,like_count,comments_count", limit: String(limit) }, c.token), { label: "Instagram posts" });
  const out: MediaItem[] = [];
  for (const m of list.data ?? []) {
    const metrics: MediaMetrics = { likes: m.like_count, comments: m.comments_count };
    const tryRead = async (names: string[]) => {
      const r = await api<{ data: { name: string; values?: { value: number }[]; total_value?: { value: number } }[] }>(G(`${m.id}/insights`, { metric: names.join(",") }, c.token), { label: "Instagram post insights" });
      for (const d of r.data ?? []) {
        const v = d.total_value?.value ?? d.values?.[0]?.value;
        if (typeof v !== "number") continue;
        const k = d.name === "saved" ? "saves" : d.name === "total_interactions" ? "engagements" : d.name;
        (metrics as Record<string, number>)[k] = v;
      }
    };
    await tryRead(MEDIA_METRICS).catch(() => tryRead(["reach", "likes", "comments", "saved", "shares"]).catch(() => {}));
    out.push({ external_id: m.id, permalink: m.permalink ?? null, caption: m.caption ?? null, media_type: (m.media_product_type === "REELS" ? "reel" : m.media_type === "CAROUSEL_ALBUM" ? "carousel" : m.media_type === "VIDEO" ? "video" : "post"),
      thumbnail_url: m.thumbnail_url ?? (m.media_type === "IMAGE" || m.media_type === "CAROUSEL_ALBUM" ? m.media_url ?? null : null), posted_at: m.timestamp ?? null, metrics });
  }
  return out;
}

async function post(c: Connection, path: string, params: Record<string, string>) {
  return api<{ id: string }>(`https://graph.instagram.com/${V()}/${path}`, { method: "POST", body: new URLSearchParams({ ...params, access_token: c.token }), label: "Instagram publishing" });
}
async function waitReady(c: Connection, id: string) {
  for (let i = 0; i < 40; i++) {
    const s = await api<{ status_code?: string }>(G(id, { fields: "status_code" }, c.token), { label: "Instagram processing" });
    if (s.status_code === "FINISHED") return;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram couldn't process the media (${s.status_code}).`);
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error("Instagram is still processing the video. Try again in a minute.");
}

/** Single image, carousel (up to 10) or reel. Instagram has no native scheduling here: the hourly job publishes on time. */
export async function igPublish(c: Connection, p: PublishInput): Promise<PublishResult> {
  const caption = p.caption.slice(0, 2200);
  let creation: string;
  if (p.videoUrl) { creation = (await post(c, `${c.account_id}/media`, { media_type: "REELS", video_url: p.videoUrl, caption, share_to_feed: "true" })).id; await waitReady(c, creation); }
  else if (p.images.length > 1) {
    const kids: string[] = [];
    for (const image_url of p.images.slice(0, 10)) kids.push((await post(c, `${c.account_id}/media`, { image_url, is_carousel_item: "true" })).id);
    creation = (await post(c, `${c.account_id}/media`, { media_type: "CAROUSEL", children: kids.join(","), caption })).id; await waitReady(c, creation);
  } else if (p.images.length === 1) { creation = (await post(c, `${c.account_id}/media`, { image_url: p.images[0], caption })).id; await waitReady(c, creation).catch(() => {}); }
  else throw new Error("Add an image or a video before publishing to Instagram.");
  const done = await post(c, `${c.account_id}/media_publish`, { creation_id: creation });
  const info = await api<{ permalink?: string }>(G(done.id, { fields: "permalink" }, c.token), { label: "Instagram permalink" }).catch(() => ({ permalink: undefined }));
  return { id: done.id, permalink: info.permalink ?? null };
}
