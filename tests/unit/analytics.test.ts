import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/sql", () => ({ q: vi.fn(async () => []), one: vi.fn(async () => ({ salt: "s" })), dbConfigured: () => true, insert: vi.fn() }));

describe("website analytics helpers", () => {
  it("never stores ticket or invoice codes in paths", async () => {
    const { cleanPath } = await import("@/lib/analytics/collect");
    expect(cleanPath("/ticket/ab12cd34ef56?x=1")).toBe("/ticket/[code]");
    expect(cleanPath("/invoice/deadbeef/")).toBe("/invoice/[code]");
    expect(cleanPath("/events/season-02/?utm_source=ig#top")).toBe("/events/season-02");
    expect(cleanPath("")).toBe("/");
  });
  it("names sources the way people say them", async () => {
    const { sourceOf } = await import("@/lib/analytics/collect");
    expect(sourceOf("l.instagram.com", null)).toBe("Instagram");
    expect(sourceOf("t.co", null)).toBe("X");
    expect(sourceOf("google.co.in", null)).toBe("Google");
    expect(sourceOf("lnkd.in", null)).toBe("LinkedIn");
    expect(sourceOf("google.com", "instagram")).toBe("Instagram"); // UTM wins
    expect(sourceOf(null, null)).toBe("Direct");
    expect(sourceOf("chatgpt.com", null)).toBe("ChatGPT");
  });
  it("reads devices and leaves out bots", async () => {
    const { parseUa, isBot } = await import("@/lib/analytics/collect");
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
    expect(parseUa(iphone)).toEqual({ device: "Mobile", browser: "Safari", os: "iOS" });
    expect(parseUa("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0").browser).toBe("Edge");
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot("WhatsApp/2.23")).toBe(true);
    expect(isBot("Mozilla/5.0 HeadlessChrome/120")).toBe(true);
    expect(isBot(iphone)).toBe(false);
  });
});

describe("token encryption", () => {
  beforeAll(() => { process.env.AUTH_SECRET = "test-secret-0123456789"; });
  it("round-trips and detects tampering", async () => {
    const { seal, unseal } = await import("@/lib/crypto");
    const s = seal("EAAB-token");
    expect(s).not.toContain("EAAB");
    expect(unseal(s)).toBe("EAAB-token");
    const parts = s.split("."); parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith("A") ? "B" : "A") + parts[3].slice(-1);
    expect(() => unseal(parts.join("."))).toThrow();
  });
});

const conn = (platform: string, meta: Record<string, unknown> = {}) => ({ id: "c1", platform, account_id: "123", account_name: "TBR", account_handle: null, avatar_url: null, token: "t", refresh: "r", token_expires_at: null, meta, status: "active", error: null, last_sync_at: null }) as never;
const respond = (routes: [RegExp, unknown][]) => vi.fn(async (url: string) => {
  const hit = routes.find(([re]) => re.test(String(url)));
  if (!hit) return new Response(JSON.stringify({ error: { message: `unmocked ${url}` } }), { status: 404 });
  return new Response(JSON.stringify(hit[1]), { status: 200 });
});

describe("platform parsers", () => {
  it("Instagram: posts with insights and account days", async () => {
    vi.stubGlobal("fetch", respond([
      [/\/me\/media\?/, { data: [{ id: "m1", caption: "Reel", media_type: "VIDEO", media_product_type: "REELS", permalink: "https://www.instagram.com/reel/abc/", timestamp: "2026-12-01T13:00:00+0000", thumbnail_url: "https://x/t.jpg", like_count: 40, comments_count: 3 }] }],
      [/\/m1\/insights/, { data: [{ name: "views", values: [{ value: 1200 }] }, { name: "reach", values: [{ value: 900 }] }, { name: "saved", values: [{ value: 12 }] }, { name: "shares", values: [{ value: 5 }] }] }],
      [/\/me\?fields/, { user_id: "123", username: "tbr", followers_count: 1530, follows_count: 10, media_count: 44 }],
      [/\/123\/insights/, { data: [{ name: "reach", total_value: { value: 3000 } }, { name: "views", total_value: { value: 5200 } }, { name: "website_clicks", total_value: { value: 14 } }] }],
    ]));
    const ig = await import("@/lib/social/instagram");
    const media = await ig.igMedia(conn("instagram"));
    expect(media[0]).toMatchObject({ external_id: "m1", media_type: "reel", metrics: { views: 1200, reach: 900, likes: 40, comments: 3, saves: 12, shares: 5 } });
    const days = await ig.igAccountDays(conn("instagram"), 2);
    expect(days).toHaveLength(2);
    expect(days[1]).toMatchObject({ followers: 1530, views: 5200, reach: 3000, website_clicks: 14 });
  });
  it("YouTube: videos with stats and watch time, shorts detected", async () => {
    vi.stubGlobal("fetch", respond([
      [/playlistItems/, { items: [{ contentDetails: { videoId: "v1" } }, { contentDetails: { videoId: "v2" } }] }],
      [/youtube\/v3\/videos/, { items: [
        { id: "v1", snippet: { title: "Episode 1", publishedAt: "2026-11-01T10:00:00Z" }, statistics: { viewCount: "5000", likeCount: "300", commentCount: "20" }, contentDetails: { duration: "PT24M10S" } },
        { id: "v2", snippet: { title: "Short", publishedAt: "2026-11-02T10:00:00Z" }, statistics: { viewCount: "9000" }, contentDetails: { duration: "PT45S" } }] }],
      [/dimensions=video/, { rows: [["v1", 1800, 12]] }],
    ]));
    const yt = await import("@/lib/social/youtube");
    const m = await yt.ytMedia(conn("youtube", { uploads: "UU1" }));
    expect(m[0]).toMatchObject({ media_type: "video", permalink: "https://www.youtube.com/watch?v=v1", metrics: { views: 5000, likes: 300, comments: 20, watch_minutes: 1800, shares: 12 } });
    expect(m[1]).toMatchObject({ media_type: "short", permalink: "https://youtube.com/shorts/v2" });
  });
  it("LinkedIn: page posts with share statistics", async () => {
    vi.stubGlobal("fetch", respond([
      [/\/rest\/posts\?/, { elements: [{ id: "urn:li:share:1", commentary: "Season 02", publishedAt: 1764000000000 }] }],
      [/organizationalEntityShareStatistics.*shares=List/, { elements: [{ share: "urn:li:share:1", totalShareStatistics: { impressionCount: 800, uniqueImpressionsCount: 600, clickCount: 30, likeCount: 25, commentCount: 4, shareCount: 2 } }] }],
    ]));
    const li = await import("@/lib/social/linkedin");
    const m = await li.liMedia(conn("linkedin"));
    expect(m[0]).toMatchObject({ permalink: "https://www.linkedin.com/feed/update/urn:li:share:1", metrics: { views: 800, reach: 600, clicks: 30, likes: 25, comments: 4, shares: 2 } });
  });
});
