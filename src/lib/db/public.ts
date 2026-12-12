import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseConfigured } from "@/lib/supa/config";
import type { Media } from "@/lib/media";

/** Cookie-free anon client for public pages, so they stay statically cacheable (ISR) and RLS shows only published rows. */
let anon: SupabaseClient | null = null;
const sb = () => (anon ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } }));

/** Joined rows come back typed loosely from PostgREST; T is the shape we select. Any failure yields the fallback. */
async function safe<T>(fn: () => PromiseLike<{ data: unknown }>, fallback: T): Promise<T> {
  if (!supabaseConfigured()) return fallback;
  try { return ((await fn()).data as T | null) ?? fallback; } catch { return fallback; }
}

export type Season01 = { date: string; venue: string; pitched: number; selected: number; recruiters: number };
export const SEASON01_DEFAULT: Season01 = { date: "2026-11-01", venue: "BIT Noida auditorium", pitched: 20, selected: 10, recruiters: 16 };

export async function settings() {
  const rows = await safe(() => sb().from("site_settings").select("key,value"), [] as { key: string; value: Record<string, unknown> }[]);
  const get = (k: string) => rows.find((r) => r.key === k)?.value ?? {};
  return {
    season01: { ...SEASON01_DEFAULT, ...(get("season01") as Partial<Season01>) },
    announcement: get("announcement") as { text?: string; href?: string; active?: boolean },
  };
}

export type GalleryItem = { id: string; caption: string | null; album: string; featured: boolean; media: Media };
export const gallery = (limit = 200) =>
  safe(() => sb().from("gallery_items").select("id,caption,album,featured,media(id,alt,width,height,variants,placeholder,credit)").order("sort").limit(limit), [] as unknown as GalleryItem[]);

export type Social = { id: string; platform: string; format: string; url: string; title: string | null; posted_on: string | null; thumb: Media | null };
export const socials = (limit = 24) =>
  safe(() => sb().from("social_items").select("id,platform,format,url,title,posted_on,thumb:media!social_items_thumb_id_fkey(id,alt,width,height,variants,placeholder)").order("sort").order("posted_on", { ascending: false }).limit(limit), [] as unknown as Social[]);

export type Post = { id: string; slug: string; title: string; excerpt: string | null; body_md: string; tags: string[]; author: string; published_at: string; updated_at: string; seo_title: string | null; seo_description: string | null; faq: { q: string; a: string }[]; cover: Media | null };
const POST = "id,slug,title,excerpt,body_md,tags,author,published_at,updated_at,seo_title,seo_description,faq,cover:media!posts_cover_id_fkey(id,alt,width,height,variants,placeholder)";
export const posts = (limit = 100) => safe(() => sb().from("posts").select(POST).order("published_at", { ascending: false }).limit(limit), [] as unknown as Post[]);
export const post = (slug: string) => safe(() => sb().from("posts").select(POST).eq("slug", slug).maybeSingle(), null as unknown as Post | null);

export const partners = () => safe(() => sb().from("partners").select("id,name,kind,url,season,logo:media!partners_logo_id_fkey(id,alt,width,height,variants,placeholder)").order("sort"), [] as unknown as { id: string; name: string; kind: string; url: string | null; season: string | null; logo: Media | null }[]);
export const faqs = () => safe(() => sb().from("faqs").select("topic,question,answer").order("sort"), [] as { topic: string; question: string; answer: string }[]);

export type DbEvent = { id: string; slug: string; title: string; kind: string; status: string; starts_at: string | null; ends_at: string | null; venue: string | null; city: string | null; capacity: number | null; summary: string | null; description_md: string | null; requires_approval: boolean };
export const dbEvent = (slug: string) => safe(() => sb().from("events").select("id,slug,title,kind,status,starts_at,ends_at,venue,city,capacity,summary,description_md,requires_approval").eq("slug", slug).maybeSingle(), null as DbEvent | null);
export const dbEvents = () => safe(() => sb().from("events").select("slug,title,status,starts_at,updated:created_at"), [] as { slug: string; title: string; status: string; starts_at: string | null }[]);
export const agenda = (eventId: string) => safe(() => sb().from("agenda_items").select("starts_at,ends_at,title,room,speakers,kind").eq("event_id", eventId).order("starts_at"), [] as { starts_at: string; ends_at: string | null; title: string; room: string | null; speakers: string | null; kind: string }[]);
export const publicLedger = (eventId: string) => safe(() => sb().from("ledger_items").select("code,problem,owner_org,next_step,due_on,status").eq("event_id", eventId).order("code"), [] as { code: string; problem: string; owner_org: string | null; next_step: string | null; due_on: string | null; status: string }[]);
export const tiers = (eventId: string) => safe(() => sb().from("sponsor_tiers").select("name,price_inr,units,benefits").eq("event_id", eventId).order("sort"), [] as { name: string; price_inr: number; units: number; benefits: string | null }[]);
