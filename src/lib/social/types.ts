/** Numbers as every platform is normalised to. Missing = the platform doesn't report it. */
export type MediaMetrics = Partial<Record<"views" | "reach" | "likes" | "comments" | "shares" | "saves" | "clicks" | "watch_minutes" | "engagements", number>>;
export type DayStats = { day: string; followers?: number; following?: number; media_count?: number; views?: number; reach?: number; profile_views?: number;
  website_clicks?: number; engagements?: number; followers_gained?: number; followers_lost?: number; watch_minutes?: number; raw?: Record<string, unknown> };
export type MediaItem = { external_id: string; permalink: string | null; caption: string | null; media_type: string | null; thumbnail_url: string | null; posted_at: string | null; metrics: MediaMetrics };
export type Identity = { account_id: string; account_name: string | null; account_handle: string | null; avatar_url: string | null; meta?: Record<string, unknown> };
export type TokenSet = { token: string; refresh?: string | null; expires_in?: number | null; scopes?: string[] };
export type PublishInput = { title: string; caption: string; images: string[]; videoUrl: string | null; publishAt: string | null };
export type PublishResult = { id: string; permalink: string | null; scheduled?: boolean };

export const engagementOf = (m: MediaMetrics) => m.engagements ?? (m.likes ?? 0) + (m.comments ?? 0) + (m.shares ?? 0) + (m.saves ?? 0);
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
