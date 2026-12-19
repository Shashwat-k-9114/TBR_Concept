import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { SITE_PAGES } from "@/lib/site/registry";
import { Head, ago } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function SitePages() {
  const me = await requireStaff("editor");
  const team = me.role === "founder" || me.role === "team";
  const rows = await q<{ key: string; n: number; updated_at: string }>("select key, (select count(*)::int from jsonb_object_keys(value)) n, updated_at from site_content where key like 'page.%'");
  const info = (id: string) => rows.find((r) => r.key === `page.${id}`);
  return (
    <>
      <Head help="website" eyebrow="Website" title="Pages and text" lede="Change any heading, paragraph or button on the public website. Changes go live within a minute of publishing; the original wording is always one tap away." />
      <div className="site-pages">
        {SITE_PAGES.filter((p) => team || p.id !== "site").map((p) => {
          const i = info(p.id);
          const path = p.paths.find((x) => x !== "layout" && !x.includes("*"));
          return (
            <Link key={p.id} href={`/admin/content/pages/${p.id}`} className="site-page" data-tilt="5">
              <span className="site-page-path c-mono">{p.id === "site" ? "every page" : path ?? p.paths[0]}</span>
              <b>{p.label}</b>
              <small>{p.fields.length} pieces of text{i?.n ? ` · ${i.n} edited` : ""}{i ? ` · ${ago(i.updated_at)}` : ""}</small>
            </Link>
          );
        })}
      </div>
      <p className="adm-muted" style={{ marginTop: 18 }}>Photos, blog posts, FAQs, partner logos and events have their own sections in the menu. Page titles in search results stay as they are.</p>
    </>
  );
}
