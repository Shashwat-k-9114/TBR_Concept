import { brand } from "@/config/site";
import { posts } from "@/lib/db/public";
import { isLive } from "@/lib/time";

export const revalidate = 600;
const x = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

export async function GET() {
  const list = (await posts(50)).filter((p) => isLive(p.published_at));
  const items = list.map((p) => `<item><title>${x(p.title)}</title><link>${brand.url}/blog/${p.slug}</link><guid>${brand.url}/blog/${p.slug}</guid><pubDate>${new Date(p.published_at).toUTCString()}</pubDate><description>${x(p.excerpt ?? "")}</description></item>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${x(brand.name)} Journal</title><link>${brand.url}/blog</link><description>${x(brand.tagline)}</description><language>en-in</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
