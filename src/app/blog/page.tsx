import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/config/site";
import { posts } from "@/lib/db/public";
import { isLive } from "@/lib/time";
import { PageShell } from "@/components/layout/PageShell";
import { CmsImage } from "@/components/media/CmsImage";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Journal",
  description: "Notes from The Believing Room: how live pitching works, what recruiters look for in early-career talent, and stories from the show.",
  alternates: { canonical: "/blog", types: { "application/rss+xml": "/blog/rss.xml" } },
};

export default async function Blog() {
  const list = (await posts()).filter((p) => isLive(p.published_at));
  const ld = { "@context": "https://schema.org", "@type": "Blog", name: `${brand.name} Journal`, url: `${brand.url}/blog`, publisher: { "@type": "Organization", name: brand.name, url: brand.url },
    blogPost: list.slice(0, 20).map((p) => ({ "@type": "BlogPosting", headline: p.title, url: `${brand.url}/blog/${p.slug}`, datePublished: p.published_at })) };
  return (
    <PageShell eyebrow="Journal" title={<>From the <em>room.</em></>} lede="What we learn running a live recruitment show: for students, recruiters and campuses.">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      {list.length === 0 ? <p className="lede">The first articles are on their way.</p> : (
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p, i) => (
            <article key={p.id} className="group overflow-hidden rounded-[1.25rem] border border-[var(--line)]">
              <Link href={`/blog/${p.slug}`} className="block">
                {p.cover && <CmsImage m={p.cover} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" priority={i < 2} className="aspect-[16/10] w-full object-cover" />}
                <div className="p-6">
                  <p className="eyebrow">{new Date(p.published_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}{p.tags?.[0] ? ` · ${p.tags[0]}` : ""}</p>
                  <h2 className="display mt-3 text-2xl group-hover:underline">{p.title}</h2>
                  {p.excerpt && <p className="mt-3 text-[var(--fg-dim)]">{p.excerpt}</p>}
                </div>
              </Link>
            </article>
          ))}
        </div>
      )}
    </PageShell>
  );
}
