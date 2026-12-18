import "server-only";
import { dbConfigured, q } from "@/lib/db/sql";
import type { Media } from "@/lib/media";

/** Public reads: published rows only, never anything private. Each falls back to empty if the database is unreachable. */
async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  if (!dbConfigured()) return fallback;
  try { return await fn(); } catch (e) { console.error("[public]", (e as Error).message); return fallback; }
}
const MEDIA = (alias: string) => `case when ${alias}.id is null then null else json_build_object('id', ${alias}.id, 'alt', ${alias}.alt, 'width', ${alias}.width, 'height', ${alias}.height, 'variants', ${alias}.variants, 'placeholder', ${alias}.placeholder, 'credit', ${alias}.credit) end`;

export type Season01 = { date: string; venue: string; pitched: number; selected: number; recruiters: number };
export const SEASON01_DEFAULT: Season01 = { date: "2026-11-01", venue: "BIT Noida auditorium", pitched: 20, selected: 10, recruiters: 16 };

export async function settings() {
  const rows = await safe(() => q<{ key: string; value: Record<string, unknown> }>("select key, value from site_settings where key in ('season01', 'announcement')"), []);
  const get = (k: string) => rows.find((r) => r.key === k)?.value ?? {};
  return {
    season01: { ...SEASON01_DEFAULT, ...(get("season01") as Partial<Season01>) },
    announcement: get("announcement") as { text?: string; href?: string; active?: boolean },
  };
}

/** Whether candidate applications and audience tickets are open. Set from Website → Settings; falls back to config/site.ts. */
export type RegistrationState = { candidateOpen: boolean; candidateClosesAt: string | null; audienceOpen: boolean };
export async function registrationState(now = Date.now()): Promise<RegistrationState> {
  const { registration, submissionsOpen } = await import("@/config/site");
  const row = await safe(() => q<{ value: { candidate_open?: boolean; candidate_closes_at?: string | null; audience_open?: boolean } }>("select value from site_settings where key = 'registration'"), []);
  const v = row[0]?.value;
  const closesAt = v ? (v.candidate_closes_at || null) : registration.candidateClosesAt;
  const switchOn = v ? Boolean(v.candidate_open) : submissionsOpen.candidate;
  return { candidateOpen: switchOn && (!closesAt || now < Date.parse(closesAt)), candidateClosesAt: closesAt, audienceOpen: v ? Boolean(v.audience_open) : submissionsOpen.audience };
}

export type GalleryItem = { id: string; caption: string | null; album: string; featured: boolean; media: Media };
export const gallery = (limit = 200) => safe(() => q<GalleryItem>(
  `select g.id, g.caption, g.album, g.featured, ${MEDIA("m")} as media from gallery_items g join media m on m.id = g.media_id
   where g.published and g.consent_ok order by g.sort, g.created_at limit $1`, [limit]), []);

export type Social = { id: string; platform: string; format: string; url: string; title: string | null; posted_on: string | null; thumb: Media | null };
export const socials = (limit = 24) => safe(() => q<Social>(
  `select s.id, s.platform, s.format, s.url, s.title, s.posted_on, ${MEDIA("m")} as thumb from social_items s left join media m on m.id = s.thumb_id
   where s.published order by s.sort, s.posted_on desc nulls last limit $1`, [limit]), []);

export type Post = { id: string; slug: string; title: string; excerpt: string | null; body_md: string; tags: string[]; author: string; published_at: string; updated_at: string; seo_title: string | null; seo_description: string | null; faq: { q: string; a: string }[]; cover: Media | null };
const POST = `select p.id, p.slug, p.title, p.excerpt, p.body_md, p.tags, p.author, p.published_at, p.updated_at, p.seo_title, p.seo_description, p.faq, ${MEDIA("m")} as cover
  from posts p left join media m on m.id = p.cover_id where p.status = 'published' and p.published_at <= now()`;
export const posts = (limit = 100) => safe(() => q<Post>(`${POST} order by p.published_at desc limit $1`, [limit]), []);
export const post = (slug: string) => safe(async () => (await q<Post>(`${POST} and p.slug = $1`, [slug]))[0] ?? null, null);

export type Partner = { id: string; name: string; kind: string; url: string | null; season: string | null; logo: Media | null };
export const partners = () => safe(() => q<Partner>(`select p.id, p.name, p.kind, p.url, p.season, ${MEDIA("m")} as logo from partners p left join media m on m.id = p.logo_id where p.published order by p.sort`), []);
export const faqs = () => safe(() => q<{ topic: string; question: string; answer: string }>("select topic, question, answer from faqs where published order by sort"), []);

export type DbEvent = { id: string; slug: string; title: string; kind: string; status: string; starts_at: string | null; ends_at: string | null; venue: string | null; city: string | null; capacity: number | null; summary: string | null; description_md: string | null; requires_approval: boolean };
export const dbEvent = (slug: string) => safe(async () => (await q<DbEvent>(
  "select id, slug, title, kind, status, starts_at, ends_at, venue, city, capacity, summary, description_md, requires_approval from events where slug = $1 and is_public", [slug]))[0] ?? null, null);
export const dbEvents = () => safe(() => q<{ slug: string; title: string; status: string; starts_at: string | null }>("select slug, title, status, starts_at from events where is_public"), []);
export const agenda = (eventId: string) => safe(() => q<{ starts_at: string; ends_at: string | null; title: string; room: string | null; speakers: string | null; kind: string }>(
  "select starts_at, ends_at, title, room, speakers, kind from agenda_items where event_id = $1 order by starts_at, sort", [eventId]), []);
export const publicLedger = (eventId: string) => safe(() => q<{ code: string; problem: string; owner_org: string | null; next_step: string | null; due_on: string | null; status: string }>(
  "select code, problem, owner_org, next_step, due_on, status from ledger_items where event_id = $1 and is_public order by code", [eventId]), []);
