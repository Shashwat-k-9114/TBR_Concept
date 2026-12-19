import Link from "next/link";
import { posts } from "@/lib/db/public";
import { isLive } from "@/lib/time";

/** A short list of journal guides for one audience, linked from that audience's page. Renders nothing until articles exist. */
export async function RelatedGuides({ tag, title, more }: { tag: string; title: string; more: string }) {
  const list = (await posts(60)).filter((p) => isLive(p.published_at) && p.tags?.some((t) => t.toLowerCase() === tag.toLowerCase())).slice(0, 4);
  if (!list.length) return null;
  return (
    <section aria-labelledby={`guides-${tag}`} className="mt-24">
      <p className="eyebrow">Guides</p>
      <h2 id={`guides-${tag}`} className="display mt-3 text-4xl">{title}</h2>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {list.map((p) => (
          <li key={p.id}>
            <Link href={`/blog/${p.slug}`} className="group block h-full rounded-[1.25rem] border border-[var(--line)] p-6 transition-colors hover:border-[var(--accent)]">
              <span className="display block text-xl group-hover:underline">{p.title}</span>
              {p.excerpt && <span className="mt-2 block text-[var(--fg-dim)]">{p.excerpt}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6"><Link className="underline" href={more}>All guides</Link></p>
    </section>
  );
}
