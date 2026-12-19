import type { Metadata } from "next";
import { brand } from "@/config/site";
import { gallery, settings, socials } from "@/lib/db/public";
import { largest } from "@/lib/media";
import { PageShell } from "@/components/layout/PageShell";
import { Gallery3D } from "@/components/media/Gallery3D";
import { SocialStrip } from "@/components/media/SocialStrip";

export const revalidate = 120;
export const metadata: Metadata = {
  title: "Gallery",
  description: "Photos and reels from The Believing Room: Season 01 was filmed on 1 November 2026 at BIT Noida, where 20 candidates pitched live to 16 recruiters and 10 were selected.",
  alternates: { canonical: "/gallery" },
};

export default async function GalleryPage() {
  const [items, reels, s] = await Promise.all([gallery(), socials(), settings()]);
  const { season01: s1 } = s;
  const ld = items.length ? { "@context": "https://schema.org", "@type": "ImageGallery", name: `${brand.name} gallery`, url: `${brand.url}/gallery`,
    image: items.slice(0, 30).map((i) => ({ "@type": "ImageObject", contentUrl: largest(i.media), caption: i.caption ?? i.media.alt, width: i.media.width, height: i.media.height })) } : null;
  return (
    <PageShell eyebrow="Gallery" title={<>Inside the <em>room.</em></>}
      lede={`Season 01 · ${new Date(s1.date).toLocaleDateString("en-IN", { dateStyle: "long" })} · ${s1.venue}. ${s1.pitched} candidates pitched live; ${s1.selected} were selected.`}>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />}
      <Gallery3D items={items} />
      {reels.length > 0 && <section className="mt-20" aria-labelledby="reels"><h2 id="reels" className="display h-lg mb-8">Reels and posts</h2><SocialStrip items={reels} /></section>}
    </PageShell>
  );
}
