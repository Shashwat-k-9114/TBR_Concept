"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { audit } from "@/lib/audit";
import { sitePage } from "@/lib/site/registry";
import { randomUUID } from "node:crypto";

const MAX = 4000;
/** Send the person back to the form with the problem in plain words (thrown errors lose their message in production). */
const fail = (to: string, msg: string): never => redirect(`${to}${to.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);
const URLISH = /^(https?:\/\/|mailto:|tel:|\/|#)/i;

/** Save a page's text. Only values that differ from the original wording are stored, so "Use original" simply removes the override. */
export async function saveSiteCopy(pageId: string, f: FormData) {
  const me = await assertStaff(pageId === "site" ? "team" : "editor");
  const page = sitePage(pageId);
  if (!page) throw new Error("Unknown page.");
  const value: Record<string, string> = {};
  const norm = (s: string) => s.replace(/\r\n/g, "\n").trim();
  for (const fld of page.fields) {
    const v = f.get(`f:${fld.key}`);
    if (typeof v === "string") {
      const s = norm(v).slice(0, MAX);
      if (fld.type === "url" && s && !URLISH.test(s)) fail(`/admin/content/pages/${pageId}`, `“${fld.label ?? fld.key}” needs a full link starting with https://`);
      if (s && s !== norm(fld.default)) value[fld.key] = s;
    }
    if (fld.href) {
      const h = f.get(`h:${fld.key}`);
      if (typeof h === "string") {
        const s = h.trim();
        if (s && !URLISH.test(s)) fail(`/admin/content/pages/${pageId}`, `The link for “${fld.default.slice(0, 40)}” must start with https://, mailto:, / or #`);
        if (s && s !== fld.href) value[`${fld.key}@href`] = s;
      }
    }
  }
  await q(`insert into site_content (key, value, updated_by, updated_at) values ($1, $2::jsonb, $3, now())
           on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`, [`page.${pageId}`, JSON.stringify(value), me.id]);
  await audit(me.id, "update", "site_content", null, `Edited website text: ${page.label} (${Object.keys(value).length} changes from the original)`);
  if (page.paths.includes("layout")) revalidatePath("/", "layout");
  for (const p of page.paths) if (p !== "layout" && !p.includes("*")) revalidatePath(p);
  if (page.paths.some((p) => p.includes("*"))) revalidatePath("/", "layout");
  if (pageId === "home") { revalidatePath("/home-page"); revalidatePath("/"); }
  revalidatePath(`/admin/content/pages/${pageId}`);
  redirect(`/admin/content/pages/${pageId}?saved=1`);
}

// ---------------------------------------------------------------- Episodes and panelists (Website → Episodes)

async function readList<T>(key: string): Promise<T[]> {
  const r = await q<{ value: unknown }>("select value from site_content where key = $1", [key]);
  return Array.isArray(r[0]?.value) ? (r[0].value as T[]) : [];
}
async function writeList(key: string, list: unknown[], by: string) {
  await q(`insert into site_content (key, value, updated_by, updated_at) values ($1, $2::jsonb, $3, now())
           on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`, [key, JSON.stringify(list), by]);
}
const touchEpisodes = () => { for (const p of ["/episodes", "/the-show", "/podcast", "/sitemap.xml", "/partners", "/sponsors"]) revalidatePath(p); revalidatePath("/episodes/[slug]", "page"); revalidatePath("/admin/content/episodes"); };
const str = (f: FormData, k: string, max = 300) => { const v = f.get(k); return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null; };
const int = (f: FormData, k: string) => { const v = Number(str(f, k)); return Number.isInteger(v) && v > 0 ? v : null; };
/** Accepts a full YouTube link (watch, youtu.be, shorts, embed) or a bare 11-character id. */
export async function youtubeId(input: string | null): Promise<string | null> {
  if (!input) return null;
  const m = input.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) ?? input.match(/^([\w-]{11})$/);
  return m ? m[1] : null;
}
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 70) || "episode";

type StoredEp = { id: string; slug: string; kind: "episode" | "podcast" | "clip"; title: string; summary: string; season: number | null; number: number | null; industry: string | null;
  durationSec: number | null; releaseDate: string | null; youtubeId: string | null; spotifyUrl: string | null; thumbnailUrl: string | null; tags: string[]; guests: { name: string; role?: string }[];
  transcript: string | null; relatedSlugs: string[]; published: boolean };

export async function saveEpisode(id: string | null, f: FormData) {
  const me = await assertStaff("editor");
  const list = await readList<StoredEp>("list.episodes");
  const title = str(f, "title", 160) ?? "";
  if (!title) fail("/admin/content/episodes", "Give the episode a title.");
  const yt = str(f, "youtube", 200);
  const ytId = await youtubeId(yt);
  if (yt && !ytId) fail("/admin/content/episodes", "That doesn't look like a YouTube link. Paste the link from YouTube's Share button.");
  const kind = (["episode", "podcast", "clip"] as const).find((k) => k === str(f, "kind")) ?? "episode";
  const mins = Number(str(f, "minutes"));
  const prev = id ? list.find((e) => e.id === id) : undefined;
  let slug = prev?.slug ?? slugify(title);
  if (!prev) { let n = 2; const base = slug; while (list.some((e) => e.slug === slug)) slug = `${base}-${n++}`; }
  const ep: StoredEp = {
    id: prev?.id ?? randomUUID(), slug, kind, title, summary: str(f, "summary", 1200) ?? "", season: int(f, "season"), number: int(f, "number"), industry: str(f, "industry", 80),
    durationSec: Number.isFinite(mins) && mins > 0 ? Math.round(mins * 60) : null, releaseDate: str(f, "released", 10), youtubeId: ytId,
    spotifyUrl: str(f, "spotify", 300), thumbnailUrl: null, tags: (str(f, "tags", 300) ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12),
    guests: (str(f, "guests", 600) ?? "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 12).map((l) => { const [name, ...role] = l.split(","); return { name: name.trim(), ...(role.length ? { role: role.join(",").trim() } : {}) }; }),
    transcript: str(f, "transcript", 60000), relatedSlugs: prev?.relatedSlugs ?? [], published: f.get("published") === "on",
  };
  if (ep.spotifyUrl && !/^https:\/\//.test(ep.spotifyUrl)) fail("/admin/content/episodes", "The Spotify link must start with https://");
  const next = prev ? list.map((e) => (e.id === prev.id ? ep : e)) : [ep, ...list];
  await writeList("list.episodes", next, me.id);
  await audit(me.id, prev ? "update" : "create", "episode", null, `${prev ? "Edited" : "Added"} ${kind}: ${title}`);
  touchEpisodes();
  redirect("/admin/content/episodes?saved=1");
}

export async function deleteEpisode(id: string) {
  const me = await assertStaff("team");
  const list = await readList<StoredEp>("list.episodes");
  const gone = list.find((e) => e.id === id);
  await writeList("list.episodes", list.filter((e) => e.id !== id), me.id);
  if (gone) await audit(me.id, "delete", "episode", null, `Removed ${gone.kind}: ${gone.title}`);
  touchEpisodes();
}

type StoredPanelist = { id: string; name: string; title: string; organization: string };
export async function savePanelist(f: FormData) {
  const me = await assertStaff("team");
  const name = str(f, "name", 120), title = str(f, "title", 160), organization = str(f, "organization", 160);
  if (!name || !title || !organization) fail("/admin/content/episodes", "A panelist needs a name, role and organisation.");
  const list = await readList<StoredPanelist>("list.panelists");
  await writeList("list.panelists", [...list, { id: randomUUID(), name, title, organization }], me.id);
  await audit(me.id, "create", "panelist", null, `Added panelist ${name} (${organization})`);
  touchEpisodes();
}
export async function deletePanelist(id: string) {
  const me = await assertStaff("team");
  const list = await readList<StoredPanelist>("list.panelists");
  await writeList("list.panelists", list.filter((p) => p.id !== id), me.id);
  touchEpisodes();
}
