"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { insert, one, q } from "@/lib/db/sql";
import { brand } from "@/config/site";
import { connections, disconnect } from "@/lib/social/connections";
import { syncConnection } from "@/lib/social/sync";

export async function syncNow(): Promise<string> {
  const me = await assertStaff();
  const list = await connections();
  if (!list.length) return "No accounts connected yet.";
  const out: string[] = [];
  for (const c of list) out.push(await syncConnection(c, me.id));
  revalidatePath("/admin/analytics", "layout");
  return out.join(" · ");
}

export async function disconnectAccount(id: string) {
  const me = await assertStaff();
  const c = await one<{ platform: string; account_name: string | null }>("select platform, account_name from social_connections where id = $1", [id]);
  await disconnect(id);
  if (c) await audit(me.id, "social.disconnect", "social", null, `Disconnected ${c.platform} (${c.account_name ?? ""}). Numbers already collected are kept.`);
  revalidatePath("/admin/analytics/social");
}

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

/** A short /go/ link that counts clicks and forwards with UTM tags. */
export async function createLink(f: FormData) {
  const me = await assertStaff("editor");
  const str = (k: string) => { const v = f.get(k); return typeof v === "string" && v.trim() ? v.trim() : null; };
  let dest = str("destination") ?? "/";
  if (dest.startsWith("/")) dest = `${brand.url}${dest}`;
  // the site's own address is always fine (it is http only on a developer's machine)
  if (!/^https:\/\//.test(dest) && !dest.startsWith(`${brand.url}/`)) throw new Error("The link must start with https:// or /.");
  const title = str("title") ?? dest;
  const [ps, pm] = (str("preset") ?? "").split("|");
  const campaign = str("utm_campaign") ?? slugify(title);
  let slug = slugify(str("slug") ?? title) || "link";
  if (await one("select 1 from tracked_links where slug = $1", [slug])) slug = `${slug.slice(0, 34)}-${Math.random().toString(36).slice(2, 6)}`;
  await insert("tracked_links", { slug, destination: dest, title, utm_source: str("utm_source") ?? (ps || "link"), utm_medium: str("utm_medium") ?? (pm || "referral"), utm_campaign: campaign, utm_content: str("utm_content"), created_by: me.id });
  await audit(me.id, "link.create", "link", null, `Tracked link /go/${slug} → ${dest}`);
  revalidatePath("/admin/analytics/links");
  redirect(`/admin/analytics/links?made=${slug}`);
}

export async function deleteLink(id: string) {
  await assertStaff();
  await q("delete from tracked_links where id = $1", [id]);
  revalidatePath("/admin/analytics/links");
}
