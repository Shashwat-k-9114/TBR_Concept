/** Platforms the team posts on. Shared by the editor, the calendar and the published library. */
export const PLATFORMS = [
  { id: "instagram", label: "Instagram", short: "IG", limit: 2200, host: /instagram\.com/i, hint: "https://www.instagram.com/reel/…" },
  { id: "youtube", label: "YouTube", short: "YT", limit: 5000, host: /youtu\.?be/i, hint: "https://youtube.com/shorts/…" },
  { id: "linkedin", label: "LinkedIn", short: "in", limit: 3000, host: /linkedin\.com/i, hint: "https://www.linkedin.com/posts/…" },
  { id: "x", label: "X", short: "X", limit: 280, host: /(^|\.)(x|twitter)\.com/i, hint: "https://x.com/…/status/…" },
  { id: "facebook", label: "Facebook", short: "f", limit: 5000, host: /facebook\.com|fb\.watch/i, hint: "https://www.facebook.com/…" },
] as const;
export type PlatformId = (typeof PLATFORMS)[number]["id"];
export const PLATFORM_IDS = PLATFORMS.map((p) => p.id) as PlatformId[];
export const platformLabel = (id: string) => PLATFORMS.find((p) => p.id === id)?.label ?? id;
export const platformShort = (id: string) => PLATFORMS.find((p) => p.id === id)?.short ?? id;

export type Metrics = Partial<Record<PlatformId, { views?: number; likes?: number; comments?: number; shares?: number }>>;
export const METRIC_KEYS = ["views", "likes", "comments", "shares"] as const;

/** Which platform a pasted link belongs to, or null. */
export function platformOf(url: string): PlatformId | null {
  try {
    const host = new URL(url).hostname;
    return PLATFORMS.find((p) => p.host.test(host))?.id ?? null;
  } catch {
    return null;
  }
}
