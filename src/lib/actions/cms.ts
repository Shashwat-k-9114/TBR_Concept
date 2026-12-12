"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
const touchPublic = (...paths: string[]) => { for (const p of ["/", "/gallery", "/blog", "/sitemap.xml", ...paths]) revalidatePath(p); };

// ---------------------------------------------------------------- media library
export async function updateMedia(id: string, alt: string, credit: string | null) {
  await assertStaff("editor");
  const sb = await serverClient();
  await sb.from("media").update({ alt: alt.slice(0, 300), credit }).eq("id", id);
}

export async function deleteMedia(id: string) {
  await assertStaff("editor");
  const sb = await serverClient();
  const { data: m } = await sb.from("media").select("path,variants").eq("id", id).single();
  if (m) {
    const files = (m.variants as { w: number }[]).flatMap((v) => [`${m.path}/w${v.w}.avif`, `${m.path}/w${v.w}.webp`]);
    await sb.storage.from("media").remove(files);
  }
  await sb.from("media").delete().eq("id", id);
  touchPublic();
}

// ---------------------------------------------------------------- gallery
export async function addToGallery(mediaIds: string[], album: string, consentOk: boolean) {
  await assertStaff("editor");
  const sb = await serverClient();
  const { count } = await sb.from("gallery_items").select("id", { count: "exact", head: true });
  await sb.from("gallery_items").insert(mediaIds.map((media_id, i) => ({ media_id, album: album || "Season 01", consent_ok: consentOk, published: false, sort: (count ?? 0) + i })));
  revalidatePath("/admin/content/gallery");
}

export async function updateGalleryItem(id: string, f: FormData) {
  await assertStaff("editor");
  const sb = await serverClient();
  const consent = f.get("consent_ok") === "on";
  const { data: item } = await sb.from("gallery_items").update({
    caption: str(f, "caption"), album: str(f, "album") ?? "Season 01", consent_ok: consent, published: consent && f.get("published") === "on",
    featured: f.get("featured") === "on", sort: Number(str(f, "sort") ?? 0),
  }).eq("id", id).select("media_id").single();
  if (item && str(f, "alt")) await sb.from("media").update({ alt: str(f, "alt") }).eq("id", item.media_id);
  revalidatePath("/admin/content/gallery");
  touchPublic();
}

export async function removeGalleryItem(id: string) {
  await assertStaff("editor");
  const sb = await serverClient();
  await sb.from("gallery_items").delete().eq("id", id);
  revalidatePath("/admin/content/gallery");
  touchPublic();
}

// ---------------------------------------------------------------- blog
export async function savePost(id: string | null, f: FormData) {
  await assertStaff("editor");
  const sb = await serverClient();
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
    seo_title: str(f, "seo_title"), seo_description: str(f, "seo_description"), faq,
  };
  const q = id ? sb.from("posts").update(row).eq("id", id).select("id,slug").single() : sb.from("posts").insert(row).select("id,slug").single();
  const { data, error } = await q;
  if (error) throw new Error(error.message.includes("duplicate") ? "Another post already uses that web address." : error.message);
  touchPublic(`/blog/${data.slug}`);
  revalidatePath("/admin/content/blog");
  redirect(`/admin/content/blog/${data.id}?saved=1`);
}

export async function deletePost(id: string) {
  await assertStaff("editor");
  const sb = await serverClient();
  await sb.from("posts").delete().eq("id", id);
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
  const sb = await serverClient();
  const d = detect(url);
  await sb.from("social_items").insert({ url, ...d, title: str(f, "title"), thumb_id: str(f, "thumb_id"), posted_on: str(f, "posted_on") });
  revalidatePath("/admin/content/social");
  touchPublic();
}

export async function updateSocial(id: string, f: FormData) {
  await assertStaff("editor");
  const sb = await serverClient();
  await sb.from("social_items").update({ title: str(f, "title"), published: f.get("published") === "on", sort: Number(str(f, "sort") ?? 0), thumb_id: str(f, "thumb_id") }).eq("id", id);
  revalidatePath("/admin/content/social");
  touchPublic();
}

export async function deleteSocial(id: string) {
  await assertStaff("editor");
  const sb = await serverClient();
  await sb.from("social_items").delete().eq("id", id);
  revalidatePath("/admin/content/social");
  touchPublic();
}

// ---------------------------------------------------------------- partners, FAQs, settings
export async function savePartner(id: string | null, f: FormData) {
  await assertStaff("editor");
  const sb = await serverClient();
  const row = { name: str(f, "name"), kind: str(f, "kind") ?? "recruiter", url: str(f, "url"), logo_id: str(f, "logo_id"), season: str(f, "season"), published: f.get("published") === "on", sort: Number(str(f, "sort") ?? 0) };
  if (id) await sb.from("partners").update(row).eq("id", id); else await sb.from("partners").insert(row);
  revalidatePath("/admin/content/partners");
  touchPublic("/partners");
}
export async function deletePartner(id: string) {
  await assertStaff("editor");
  const sb = await serverClient();
  await sb.from("partners").delete().eq("id", id);
  revalidatePath("/admin/content/partners");
  touchPublic("/partners");
}

export async function saveFaq(id: string | null, f: FormData) {
  await assertStaff("editor");
  const sb = await serverClient();
  const row = { topic: str(f, "topic") ?? "general", question: str(f, "question"), answer: str(f, "answer"), published: f.get("published") === "on", sort: Number(str(f, "sort") ?? 0) };
  if (id) await sb.from("faqs").update(row).eq("id", id); else await sb.from("faqs").insert(row);
  revalidatePath("/admin/content/faqs");
  touchPublic("/faq");
}
export async function deleteFaq(id: string) {
  await assertStaff("editor");
  const sb = await serverClient();
  await sb.from("faqs").delete().eq("id", id);
  revalidatePath("/admin/content/faqs");
  touchPublic("/faq");
}

export async function saveSetting(key: string, f: FormData) {
  const me = await assertStaff("editor");
  if (key === "gate2" && me.role === "editor") throw new Error("Only the team can change Gate 2.");
  const sb = await serverClient();
  const entries = [...f.entries()].filter(([k]) => !k.startsWith("$"));
  const value = Object.fromEntries(entries.map(([k, v]) => {
    const s = String(v).trim();
    if (s === "on") return [k, true];
    if (/^-?\d+(\.\d+)?$/.test(s)) return [k, Number(s)];
    return [k, s];
  }));
  if (key === "announcement") value.active = f.get("active") === "on";
  await sb.from("site_settings").upsert({ key, value, updated_at: new Date().toISOString() });
  revalidatePath("/admin/content/settings");
  touchPublic();
}

export async function listMedia(limit = 60) {
  await assertStaff("editor");
  const sb = await serverClient();
  const { data } = await sb.from("media").select("id,alt,width,height,variants,placeholder").order("created_at", { ascending: false }).limit(limit);
  return data ?? [];
}
