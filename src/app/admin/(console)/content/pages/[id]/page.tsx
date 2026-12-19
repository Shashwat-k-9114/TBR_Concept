import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { overrides } from "@/lib/site/copy";
import { sitePage } from "@/lib/site/registry";
import { saveSiteCopy } from "@/lib/actions/site";
import { Head } from "@/components/console/ui";
import { SiteCopyEditor } from "@/components/console/SiteCopyEditor";

export const dynamic = "force-dynamic";

export default async function EditSitePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const me = await requireStaff(id === "site" ? "team" : "editor");
  void me;
  const page = sitePage(id);
  if (!page) notFound();
  const o = await overrides(id);
  const rows = page.fields.map((f) => ({ ...f, value: typeof o[f.key] === "string" ? (o[f.key] as string) : f.default, hrefValue: typeof o[`${f.key}@href`] === "string" ? (o[`${f.key}@href`] as string) : f.href }));
  const view = page.paths.find((p) => p !== "layout" && !p.includes("*")) ?? (id === "site" ? "/contact" : null);
  const sp = await searchParams;
  return (
    <>
      <Head eyebrow="Website · Pages and text" title={page.label}
        actions={<><Link href="/admin/content/pages" className="adm-btn">All pages</Link>{view && <a href={view} target="_blank" rel="noreferrer" className="adm-btn">View page ↗</a>}</>} />
      {sp.error && <p className="con-flash" data-tone="bad" role="alert">{sp.error}</p>}
      {sp.saved && !sp.error && <p className="con-flash" role="status">Published. The page updates within a minute.</p>}
      <SiteCopyEditor action={saveSiteCopy.bind(null, id)} rows={rows} />
    </>
  );
}
