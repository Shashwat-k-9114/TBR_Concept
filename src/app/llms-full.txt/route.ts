import { readFileSync } from "node:fs";
import { join } from "node:path";
import { faqs as builtIn } from "@/content/faq";
import { faqs as cmsFaqs, posts } from "@/lib/db/public";
import { brand } from "@/config/site";
import { isLive } from "@/lib/time";

export const revalidate = 3600;

/** llms.txt plus the full text of every FAQ and published article, for answer engines that read one file. */
export async function GET() {
  let head = "";
  try { head = readFileSync(join(process.cwd(), "public", "llms.txt"), "utf8"); } catch { head = `# ${brand.name}\n`; }
  const extra = (await cmsFaqs()).map((f) => ({ group: f.topic, q: f.question, a: f.answer }));
  const all = [...builtIn, ...extra.filter((e) => !builtIn.some((b) => b.q === e.q))];
  const faqText = [...new Set(all.map((f) => f.group))]
    .map((g) => `### ${g}\n\n${all.filter((f) => f.group === g).map((f) => `**${f.q}**\n${f.a}`).join("\n\n")}`)
    .join("\n\n");
  const articles = (await posts(200)).filter((p) => isLive(p.published_at));
  const articleText = articles
    .map((p) => `---\n\n## ${p.title}\n\nURL: ${brand.url}/blog/${p.slug}\nPublished: ${p.published_at.slice(0, 10)}\n\n${p.body_md}${p.faq?.length ? `\n\n### Questions\n\n${p.faq.map((f) => `**${f.q}**\n${f.a}`).join("\n\n")}` : ""}`)
    .join("\n\n");
  const body = `${head.trim()}\n\n# Frequently asked questions\n\n${faqText}\n\n# Articles\n\n${articleText}\n`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=3600" } });
}
