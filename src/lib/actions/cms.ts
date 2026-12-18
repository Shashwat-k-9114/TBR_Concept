"use server";

import { audit } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/auth";
import { insert, insertMany, jsonb, one, q, update } from "@/lib/db/sql";
import { removeFiles } from "@/lib/storage";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
const touchPublic = (...paths: string[]) => { for (const p of ["/", "/gallery", "/blog", "/sitemap.xml", "/api/public/home", ...paths]) revalidatePath(p); };

// ---------------------------------------------------------------- media library
export async function updateMedia(id: string, alt: string, credit: string | null) {
  await assertStaff("editor");
  await q("update media set alt = $1, credit = $2 where id = $3", [alt.slice(0, 300), credit, id]);
}

export async function deleteMedia(id: string) {
  await assertStaff("editor");
  const m = await one<{ variants: { avif: string; webp: string }[]; jpeg_url: string | null }>("delete from media where id = $1 returning variants, jpeg_url", [id]);
  if (m) await removeFiles([...m.variants.flatMap((v) => [v.avif, v.webp]), ...(m.jpeg_url ? [m.jpeg_url] : [])]);
  touchPublic();
}

// ---------------------------------------------------------------- gallery
export async function addToGallery(mediaIds: string[], album: string, consentOk: boolean) {
  await assertStaff("editor");
  const n = await one<{ n: number }>("select count(*)::int as n from gallery_items");
  await insertMany("gallery_items", mediaIds.map((media_id, i) => ({ media_id, album: album || "Season 01", consent_ok: consentOk, published: false, sort: (n?.n ?? 0) + i })));
  revalidatePath("/admin/content/gallery");
}

export async function updateGalleryItem(id: string, f: FormData) {
  await assertStaff("editor");
  const consent = f.get("consent_ok") === "on";
  const item = await one<{ media_id: string }>(
    "update gallery_items set caption = $1, album = $2, consent_ok = $3, published = $4, featured = $5, sort = $6 where id = $7 returning media_id",
    [str(f, "caption"), str(f, "album") ?? "Season 01", consent, consent && f.get("published") === "on", f.get("featured") === "on", Number(str(f, "sort") ?? 0), id]);
  if (item && str(f, "alt")) await q("update media set alt = $1 where id = $2", [str(f, "alt"), item.media_id]);
  revalidatePath("/admin/content/gallery");
  touchPublic();
}

export async function removeGalleryItem(id: string) {
  await assertStaff("editor");
  await q("delete from gallery_items where id = $1", [id]);
  revalidatePath("/admin/content/gallery");
  touchPublic();
}

// ---------------------------------------------------------------- blog
export async function savePost(id: string | null, f: FormData) {
  await assertStaff("editor");
  const title = str(f, "title") ?? "Untitled";
  const publish = str(f, "status") === "published";
  const faq = (str(f, "faq") ?? "").split(/\n{2,}/).map((block) => {
    const [q, ...a] = block.split("\n");
    return q?.replace(/^Q:\s*/i, "").trim() && a.length ? { q: q.replace(/^Q:\s*/i, "").trim(), a: a.join(" ").replace(/^A:\s*/i, "").trim() } : null;
  }).filter(Boolean);
  const row = {
    title, slug: slugify(str(f, "slug") ?? title), excerpt: str(f, "excerpt"), body_md: String(f.get("body_md") ?? ""), cover_id: str(f, "cover_id"),
    tags: (str(f, "tags") ?? "").split(",").map((t) => t.trim()).filter(Boolean), author: str(f, "author") ?? "The Believing Room Team",
    status: publish ? "published" : "draft", published_at: publish ? (str(f, "published_at") ? new Date(`${str(f, "published_at")}T09:00:00+05:30`).toISOString() : new Date().toISOString()) : null,
    seo_title: str(f, "seo_title"), seo_description: str(f, "seo_description"), faq: jsonb(faq),
  };
  let data: { id: string; slug: string };
  try {
    if (id) { await update("posts", id, row); data = { id, slug: row.slug }; }
    else data = await insert<{ id: string; slug: string }>("posts", row, "id, slug");
  } catch (e) {
    throw new Error(/duplicate|unique/i.test((e as Error).message) ? "Another post already uses that web address." : (e as Error).message);
  }
  touchPublic(`/blog/${data.slug}`);
  revalidatePath("/admin/content/blog");
  redirect(`/admin/content/blog/${data.id}?saved=1`);
}

export async function deletePost(id: string) {
  await assertStaff("editor");
  await q("delete from posts where id = $1", [id]);
  touchPublic();
  redirect("/admin/content/blog");
}

// ---------------------------------------------------------------- social and reels
function detect(url: string): { platform: string; format: string } {
  const u = url.toLowerCase();
  if (u.includes("instagram.com")) return { platform: "instagram", format: u.includes("/reel") ? "reel" : "post" };
  if (u.includes("youtube.com") || u.includes("youtu.be")) return { platform: "youtube", format: u.includes("/shorts/") ? "short" : "video" };
  if (u.includes("linkedin.com")) return { platform: "linkedin", format: "post" };
  if (u.includes("x.com") || u.includes("twitter.com")) return { platform: "x", format: "post" };
  return { platform: "other", format: "post" };
}

export async function addSocial(f: FormData) {
  await assertStaff("editor");
  const url = str(f, "url");
  if (!url || !/^https:\/\//.test(url)) throw new Error("Paste the full https:// link to the post.");
  const d = detect(url);
  await insert("social_items", { url, ...d, title: str(f, "title"), thumb_id: str(f, "thumb_id"), posted_on: str(f, "posted_on") }, "id");
  revalidatePath("/admin/content/social");
  touchPublic();
}

export async function updateSocial(id: string, f: FormData) {
  await assertStaff("editor");
  await update("social_items", id, { title: str(f, "title"), published: f.get("published") === "on", sort: Number(str(f, "sort") ?? 0), thumb_id: str(f, "thumb_id") });
  revalidatePath("/admin/content/social");
  touchPublic();
}

export async function deleteSocial(id: string) {
  await assertStaff("editor");
  await q("delete from social_items where id = $1", [id]);
  revalidatePath("/admin/content/social");
  touchPublic();
}

// ---------------------------------------------------------------- partners, FAQs, settings
export async function savePartner(id: string | null, f: FormData) {
  await assertStaff("editor");
  const row = { name: str(f, "name"), kind: str(f, "kind") ?? "recruiter", url: str(f, "url"), logo_id: str(f, "logo_id"), season: str(f, "season"), published: f.get("published") === "on", sort: Number(str(f, "sort") ?? 0) };
  if (id) await update("partners", id, row); else await insert("partners", row, "id");
  revalidatePath("/admin/content/partners");
  touchPublic("/partners");
}
export async function deletePartner(id: string) {
  await assertStaff("editor");
  await q("delete from partners where id = $1", [id]);
  revalidatePath("/admin/content/partners");
  touchPublic("/partners");
}

export async function saveFaq(id: string | null, f: FormData) {
  await assertStaff("editor");
  const row = { topic: str(f, "topic") ?? "general", question: str(f, "question"), answer: str(f, "answer"), published: f.get("published") === "on", sort: Number(str(f, "sort") ?? 0) };
  if (id) await update("faqs", id, row); else await insert("faqs", row, "id");
  revalidatePath("/admin/content/faqs");
  touchPublic("/faq");
}
export async function deleteFaq(id: string) {
  await assertStaff("editor");
  await q("delete from faqs where id = $1", [id]);
  revalidatePath("/admin/content/faqs");
  touchPublic("/faq");
}

export async function saveSetting(key: string, f: FormData) {
  const me = await assertStaff("editor");
  if (!["announcement", "season01", "gate2", "registration"].includes(key)) throw new Error("Unknown setting.");
  if ((key === "gate2" || key === "registration") && me.role === "editor") throw new Error("Only the team can change this.");
  if (key === "registration") {
    const close = String(f.get("candidate_closes_at") ?? "").trim();
    const value = { candidate_open: f.get("candidate_open") === "on", candidate_closes_at: close ? new Date(`${close}:00+05:30`).toISOString() : null, audience_open: f.get("audience_open") === "on" };
    await q("insert into site_settings (key, value, updated_at) values ($1, $2, now()) on conflict (key) do update set value = excluded.value, updated_at = now()", [key, JSON.stringify(value)]);
    await audit(me.id, "settings.registration", "settings", null, `Candidate applications ${value.candidate_open ? "open" : "closed"}${value.candidate_closes_at ? ` until ${close.replace("T", " ")} IST` : ""}; audience tickets ${value.audience_open ? "open" : "closed"}`);
    revalidatePath("/admin/content/settings"); touchPublic("/register/candidate", "/register/audience");
    return;
  }
  const entries = [...f.entries()].filter(([k]) => !k.startsWith("$"));
  const value = Object.fromEntries(entries.map(([k, v]) => {
    const s = String(v).trim();
    if (s === "on") return [k, true];
    if (/^-?\d+(\.\d+)?$/.test(s)) return [k, Number(s)];
    return [k, s];
  }));
  if (key === "announcement") value.active = f.get("active") === "on";
  await q("insert into site_settings (key, value, updated_at) values ($1, $2, now()) on conflict (key) do update set value = excluded.value, updated_at = now()", [key, JSON.stringify(value)]);
  revalidatePath("/admin/content/settings");
  touchPublic();
}

export async function listMedia(limit = 60) {
  await assertStaff("editor");
  return q("select id, alt, width, height, variants, placeholder from media order by created_at desc limit $1", [Math.min(200, limit)]);
}
