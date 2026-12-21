import type { MetadataRoute } from "next";
import { brand } from "@/config/site";
import { industries } from "@/content/industries";
import { publicEpisodes, publicEvents } from "@/lib/content";
import { dbEvents, posts } from "@/lib/db/public";
import { isLive } from "@/lib/time";

export const revalidate = 3600;

const STATIC = ["", "/about", "/how-it-works", "/industries", "/partners", "/sponsors", "/events", "/register/candidate", "/register/audience", "/for-recruiters", "/for-colleges", "/the-show", "/episodes", "/podcast", "/stories", "/faq", "/contact", "/links","/privacy", "/terms", "/refund-policy", "/media-consent", "/blog", "/gallery", "/services", "/verify"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const events = publicEvents();
  const [articles, live] = await Promise.all([posts(500), dbEvents()]);
  const staticSlugs = new Set(events.map((e) => e.slug));
  const eps = await publicEpisodes();
  const abs = (p: string) => `${brand.url}${p}`;
  return [
    ...STATIC.map((p) => ({ url: abs(p || "/"), changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...industries.map((i) => ({ url: abs(`/industries/${i.slug}`), priority: 0.8 })),
    ...events.map((e) => ({ url: abs(`/events/${e.slug}`) })),
    ...eps.map((e) => ({ url: abs(`/episodes/${e.slug}`) })),
    ...live.filter((e) => !staticSlugs.has(e.slug)).map((e) => ({ url: abs(`/events/${e.slug}`), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...articles.filter((p) => isLive(p.published_at)).map((p) => ({ url: abs(`/blog/${p.slug}`), lastModified: p.updated_at, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
