import type { Metadata } from "next";
import { defaultShareImage, metaDescription, pageTitle } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brand } from "@/config/site";
import { post, posts } from "@/lib/db/public";
import { largest } from "@/lib/media";
import { plain, renderMarkdown } from "@/lib/markdown";
import { isLive } from "@/lib/time";
import { PageShell } from "@/components/layout/PageShell";
import { CmsImage } from "@/components/media/CmsImage";

export const revalidate = 300;
export const dynamicParams = true;
export async function generateStaticParams() { return (await posts(50)).map((p) => ({ slug: p.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await post((await params).slug);
  if (!p) return {};
  const description = metaDescription(p.seo_description ?? p.excerpt ?? plain(p.body_md));
  const image = p.cover ? largest(p.cover) : undefined;
  return {
    title: pageTitle(p.seo_title ?? p.title), description, alternates: { canonical: `/blog/${p.slug}` },
    openGraph: { type: "article", title: p.title, description, publishedTime: p.published_at, modifiedTime: p.updated_at, authors: [p.author], tags: p.tags, images: image ? [{ url: image, width: p.cover!.width, height: p.cover!.height, alt: p.cover!.alt }] : [defaultShareImage] },
    twitter: { card: "summary_large_image", title: p.title, description, images: [image ?? defaultShareImage.url] },
  };
}

export default async function Article({ params }: { params: Promise<{ slug: string }> }) {
  const p = await post((await params).slug);
  if (!p || !isLive(p.published_at)) notFound();
  const words = plain(p.body_md).split(" ").length;
  const url = `${brand.url}/blog/${p.slug}`;
  const ld = [
    { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: p.excerpt ?? undefined, url, mainEntityOfPage: url, datePublished: p.published_at, dateModified: p.updated_at,
      wordCount: words, keywords: p.tags?.join(", "), inLanguage: "en-IN", image: p.cover ? largest(p.cover) : undefined,
      author: { "@type": "Organization", name: p.author, url: brand.url }, publisher: { "@type": "Organization", name: brand.name, url: brand.url, logo: { "@type": "ImageObject", url: `${brand.url}/brand/icon-512.png` } } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: brand.url }, { "@type": "ListItem", position: 2, name: "Journal", item: `${brand.url}/blog` }, { "@type": "ListItem", position: 3, name: p.title, item: url }] },
    ...(p.faq?.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: p.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
  ];
  return (
    <PageShell eyebrow={`Journal · ${new Date(p.published_at).toLocaleDateString("en-IN", { dateStyle: "long" })} · ${Math.max(1, Math.round(words / 220))} min read`} title={p.title} lede={p.excerpt ?? undefined} longTitle={p.title.length > 60}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <article className="mx-auto max-w-[44rem]">
        {p.cover && <CmsImage m={p.cover} sizes="(min-width: 768px) 44rem, 100vw" priority className="mb-10 w-full rounded-[1.25rem]" />}
        <div className="prose-arena" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.body_md) }} />
        {p.faq?.length > 0 && (
          <section className="mt-14" aria-labelledby="article-faq">
            <h2 id="article-faq" className="display h-lg">Questions</h2>
            <div className="mt-6 divide-y divide-[var(--line)] border-y border-[var(--line)]">
              {p.faq.map((f) => <details key={f.q} className="py-5"><summary className="cursor-pointer text-lg font-medium">{f.q}</summary><p className="mt-3 text-[var(--fg-dim)]">{f.a}</p></details>)}
            </div>
          </section>
        )}
        <p className="mt-12 text-[var(--fg-dim)]">{p.author}{p.tags?.length ? ` · ${p.tags.join(" · ")}` : ""}</p>
        <p className="mt-4"><Link href="/blog" className="underline">← All articles</Link></p>
      </article>
    </PageShell>
  );
}
