import "server-only";
import { api, type Connection } from "./connections";
import { isoDay, type DayStats, type Identity, type MediaItem, type PublishInput, type PublishResult, type TokenSet } from "./types";

/** LinkedIn Community Management API (company page). Versioned REST endpoints. */
const VERSION = () => process.env.LINKEDIN_VERSION ?? "202606";
const H = (c: Connection | string, extra: Record<string, string> = {}) => ({ Authorization: `Bearer ${typeof c === "string" ? c : c.token}`, "LinkedIn-Version": VERSION(), "X-Restli-Protocol-Version": "2.0.0", ...extra });
const R = "https://api.linkedin.com/rest";
const org = (c: Connection) => `urn:li:organization:${c.account_id}`;
const enc = encodeURIComponent;

export async function liExchange(code: string, redirectUri: string): Promise<TokenSet> {
  const body = new URLSearchParams({ grant_type: "authorization_code", code, client_id: process.env.LINKEDIN_CLIENT_ID!, client_secret: process.env.LINKEDIN_CLIENT_SECRET!, redirect_uri: redirectUri });
  const t = await api<{ access_token: string; expires_in: number; refresh_token?: string; scope?: string }>("https://www.linkedin.com/oauth/v2/accessToken", { method: "POST", body, label: "LinkedIn sign-in" });
  return { token: t.access_token, expires_in: t.expires_in, refresh: t.refresh_token ?? null, scopes: t.scope?.split(/[ ,]/) };
}

/** Refresh tokens are only issued to approved partner apps; otherwise the page has to be reconnected every 60 days. */
export async function liRefresh(c: Connection): Promise<TokenSet> {
  if (!c.refresh) throw Object.assign(new Error("LinkedIn access lasts 60 days. Connect it again to keep the numbers flowing."), { expired: true });
  const body = new URLSearchParams({ grant_type: "refresh_token", refresh_token: c.refresh, client_id: process.env.LINKEDIN_CLIENT_ID!, client_secret: process.env.LINKEDIN_CLIENT_SECRET! });
  const t = await api<{ access_token: string; expires_in: number; refresh_token?: string }>("https://www.linkedin.com/oauth/v2/accessToken", { method: "POST", body, label: "LinkedIn token refresh" });
  return { token: t.access_token, expires_in: t.expires_in, refresh: t.refresh_token ?? null };
}

/** The first company page this person administers. */
export async function liIdentity(token: string): Promise<Identity> {
  const acl = await api<{ elements?: { organization: string }[] }>(`${R}/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED`, { headers: H(token), label: "LinkedIn pages" });
  const urn = acl.elements?.[0]?.organization;
  if (!urn) throw new Error("This LinkedIn account isn't an admin of any company page.");
  const id = urn.split(":").pop()!;
  const o = await api<{ localizedName?: string; vanityName?: string }>(`${R}/organizations/${id}`, { headers: H(token), label: "LinkedIn page" }).catch(() => ({} as { localizedName?: string; vanityName?: string }));
  return { account_id: id, account_name: o.localizedName ?? "Company page", account_handle: o.vanityName ? `linkedin.com/company/${o.vanityName}` : null, avatar_url: null };
}

type Stat = { impressionCount?: number; uniqueImpressionsCount?: number; clickCount?: number; likeCount?: number; commentCount?: number; shareCount?: number; engagement?: number };

export async function liAccountDays(c: Connection, days: number): Promise<DayStats[]> {
  const end = Date.now(), start = end - days * 86400000;
  const ti = `(timeRange:(start:${start},end:${end}),timeGranularityType:DAY)`;
  const [size, shares, followers] = await Promise.all([
    api<{ firstDegreeSize?: number }>(`${R}/networkSizes/${enc(org(c))}?edgeType=COMPANY_FOLLOWED_BY_MEMBER`, { headers: H(c), label: "LinkedIn followers" }).catch(() => ({ firstDegreeSize: undefined })),
    api<{ elements?: { timeRange: { start: number }; totalShareStatistics: Stat }[] }>(`${R}/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${enc(org(c))}&timeIntervals=${ti}`, { headers: H(c), label: "LinkedIn page statistics" }).catch(() => ({ elements: [] })),
    api<{ elements?: { timeRange: { start: number }; followerGains?: { organicFollowerGain?: number; paidFollowerGain?: number } }[] }>(`${R}/organizationalEntityFollowerStatistics?q=organizationalEntity&organizationalEntity=${enc(org(c))}&timeIntervals=${ti}`, { headers: H(c), label: "LinkedIn follower statistics" }).catch(() => ({ elements: [] })),
  ]);
  const byDay = new Map<string, DayStats>();
  const at = (ms: number) => { const d = isoDay(new Date(ms + 5.5 * 3600000)); if (!byDay.has(d)) byDay.set(d, { day: d }); return byDay.get(d)!; };
  for (const e of shares.elements ?? []) { const s = e.totalShareStatistics; Object.assign(at(e.timeRange.start), { views: s.impressionCount, reach: s.uniqueImpressionsCount, website_clicks: s.clickCount, engagements: (s.likeCount ?? 0) + (s.commentCount ?? 0) + (s.shareCount ?? 0) + (s.clickCount ?? 0) }); }
  for (const e of followers.elements ?? []) Object.assign(at(e.timeRange.start), { followers_gained: (e.followerGains?.organicFollowerGain ?? 0) + (e.followerGains?.paidFollowerGain ?? 0) });
  Object.assign(at(end), { followers: size.firstDegreeSize });
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}

export async function liMedia(c: Connection, limit = 50): Promise<MediaItem[]> {
  const list = await api<{ elements?: { id: string; commentary?: string; publishedAt?: number; createdAt?: number; content?: { media?: { id: string }; multiImage?: unknown; article?: unknown } }[] }>(
    `${R}/posts?author=${enc(org(c))}&q=author&count=${limit}&sortBy=LAST_MODIFIED`, { headers: H(c, { "X-RestLi-Method": "FINDER" }), label: "LinkedIn posts" });
  const posts = list.elements ?? [];
  if (!posts.length) return [];
  const shares = posts.filter((p) => p.id.includes(":share:")).map((p) => enc(p.id));
  const ugc = posts.filter((p) => p.id.includes(":ugcPost:")).map((p) => enc(p.id));
  const qs = [shares.length ? `shares=List(${shares.join(",")})` : "", ugc.length ? `ugcPosts=List(${ugc.join(",")})` : ""].filter(Boolean).join("&");
  const st = await api<{ elements?: { share?: string; ugcPost?: string; totalShareStatistics: Stat }[] }>(`${R}/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${enc(org(c))}&${qs}`, { headers: H(c), label: "LinkedIn post statistics" }).catch(() => ({ elements: [] }));
  const by = new Map((st.elements ?? []).map((e) => [e.share ?? e.ugcPost ?? "", e.totalShareStatistics]));
  return posts.map((p) => {
    const s = by.get(p.id) ?? {};
    return { external_id: p.id, permalink: `https://www.linkedin.com/feed/update/${p.id}`, caption: p.commentary ?? null, media_type: p.content?.multiImage ? "carousel" : p.content?.article ? "article" : p.content?.media ? "post" : "post",
      thumbnail_url: null, posted_at: p.publishedAt || p.createdAt ? new Date(p.publishedAt ?? p.createdAt!).toISOString() : null,
      metrics: { views: s.impressionCount, reach: s.uniqueImpressionsCount, clicks: s.clickCount, likes: s.likeCount, comments: s.commentCount, shares: s.shareCount } };
  });
}

/** LinkedIn's post text format reserves these characters. */
const escapeText = (t: string) => t.replace(/[\\|{}@[\]()<>#*_~]/g, (ch) => `\\${ch}`);

async function uploadImage(c: Connection, url: string) {
  const init = await api<{ value: { uploadUrl: string; image: string } }>(`${R}/images?action=initializeUpload`, { method: "POST", headers: H(c, { "Content-Type": "application/json" }), body: JSON.stringify({ initializeUploadRequest: { owner: org(c) } }), label: "LinkedIn image" });
  const img = await fetch(url);
  if (!img.ok) throw new Error("Couldn't read the image.");
  const put = await fetch(init.value.uploadUrl, { method: "PUT", headers: { Authorization: `Bearer ${c.token}` }, body: new Uint8Array(await img.arrayBuffer()) });
  if (!put.ok) throw new Error(`LinkedIn image upload failed (${put.status}).`);
  return init.value.image;
}

/** Text with up to 9 images. LinkedIn video goes up by hand for now. The hourly job publishes at the scheduled time. */
export async function liPublish(c: Connection, p: PublishInput): Promise<PublishResult> {
  if (p.videoUrl && !p.images.length) throw new Error("Posting video to LinkedIn isn't automatic yet. Post it from LinkedIn and paste the link.");
  const ids: string[] = [];
  for (const u of p.images.slice(0, 9)) ids.push(await uploadImage(c, u));
  const body = {
    author: org(c), commentary: escapeText(p.caption.slice(0, 3000)), visibility: "PUBLIC",
    distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] }, lifecycleState: "PUBLISHED", isReshareDisabledByAuthor: false,
    ...(ids.length === 1 ? { content: { media: { id: ids[0] } } } : ids.length > 1 ? { content: { multiImage: { images: ids.map((id) => ({ id })) } } } : {}),
  };
  const r = await fetch(`${R}/posts`, { method: "POST", headers: H(c, { "Content-Type": "application/json" }), body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`LinkedIn publishing: ${(await r.text()).slice(0, 200)}`);
  const id = r.headers.get("x-restli-id") ?? "";
  return { id, permalink: id ? `https://www.linkedin.com/feed/update/${id}` : null };
}
