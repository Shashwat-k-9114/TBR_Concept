import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { Empty, Head, Pill, when } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function BlogAdmin() {
  await requireStaff("editor");
  const data = await q<{ id: string; title: string; slug: string; status: string; published_at: string | null; updated_at: string; tags: string[] }>("select id, title, slug, status, published_at, updated_at, tags from posts order by updated_at desc");
  return (
    <>
      <Head help="website" title="Blog" lede="Articles for /blog. Each post gets Article structured data, an FAQ block if you add one, and a place in the sitemap and llms.txt." actions={<Link className="adm-btn adm-btn-primary" href="/admin/content/blog/new">New article</Link>} />
      {data.length === 0 ? <Empty title="No articles yet">Write the first one: the Season 01 recap is a strong start.</Empty> : (
        <div className="con-table-wrap"><table className="con-table">
          <thead><tr><th>Title</th><th>Status</th><th className="adm-hide-sm">Published</th><th className="adm-hide-sm">Edited</th></tr></thead>
          <tbody>{data.map((p) => (
            <tr key={p.id}><td><Link href={`/admin/content/blog/${p.id}`}>{p.title}</Link><br /><small className="adm-muted">/blog/{p.slug}{p.tags?.length ? ` · ${p.tags.join(", ")}` : ""}</small></td><td><Pill v={p.status} /></td><td className="adm-hide-sm">{when(p.published_at)}</td><td className="adm-hide-sm">{when(p.updated_at)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
