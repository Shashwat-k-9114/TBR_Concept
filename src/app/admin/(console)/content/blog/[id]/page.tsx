import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { one } from "@/lib/db/sql";
import { deletePost, savePost } from "@/lib/actions/cms";
import type { Media } from "@/lib/media";
import { Field, Head } from "@/components/console/ui";
import { MediaPicker } from "@/components/console/MediaPicker";
import { MarkdownEditor } from "@/components/console/MarkdownEditor";
import { Submit, Confirm } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function EditPost({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireStaff("editor");
  const { id } = await params;
  const { saved } = await searchParams;
  const isNew = id === "new";
  if (!isNew && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const p = isNew ? null : await one<{ title: string; slug: string; status: string; excerpt: string | null; body_md: string; faq: { q: string; a: string }[]; tags: string[]; author: string; published_at: string | null; seo_title: string | null; seo_description: string | null; cover: Media | null }>(
    `select p.*, case when m.id is null then null else json_build_object('id', m.id, 'alt', m.alt, 'width', m.width, 'height', m.height, 'variants', m.variants, 'placeholder', m.placeholder) end as cover from posts p left join media m on m.id = p.cover_id where p.id = $1`, [id]);
  if (!isNew && !p) notFound();
  const faqText = (p?.faq ?? []).map((x) => `Q: ${x.q}\nA: ${x.a}`).join("\n\n");
  return (
    <>
      <Head title={isNew ? "New article" : p!.title} eyebrow={p?.status === "published" ? `Live at /blog/${p.slug}` : "Draft"}
        actions={p?.status === "published" ? <a className="adm-btn" href={`/blog/${p.slug}`} target="_blank" rel="noreferrer">View ↗</a> : undefined} />
      {saved && <p className="con-note" role="status" style={{ marginBottom: 14 }}>Saved.</p>}
      <form action={savePost.bind(null, isNew ? null : id)} className="con-split">
        <div className="con-card con-form">
          <Field label="Title"><input name="title" defaultValue={p?.title ?? ""} required maxLength={140} /></Field>
          <Field label="Excerpt" hint="One or two sentences. Shown on cards, in search results and in AI answers."><textarea name="excerpt" rows={2} defaultValue={p?.excerpt ?? ""} maxLength={300} /></Field>
          <MarkdownEditor name="body_md" initial={p?.body_md ?? ""} />
          <Field label="FAQ (optional)" hint="Q: question, A: answer, with a blank line between pairs. Becomes FAQPage structured data, which answer engines quote."><textarea name="faq" rows={6} defaultValue={faqText} /></Field>
        </div>
        <div className="con-grid">
          <div className="con-card con-form">
            <Field label="Status"><select name="status" defaultValue={p?.status ?? "draft"}><option value="draft">Draft</option><option value="published">Published</option></select></Field>
            <Field label="Publish date" hint="Blank = now. Future dates are scheduled."><input name="published_at" type="date" defaultValue={p?.published_at?.slice(0, 10) ?? ""} /></Field>
            <Field label="Web address"><input name="slug" defaultValue={p?.slug ?? ""} placeholder="from the title" /></Field>
            <Field label="Tags" hint="Comma-separated"><input name="tags" defaultValue={(p?.tags ?? []).join(", ")} /></Field>
            <Field label="Author"><input name="author" defaultValue={p?.author ?? "The Believing Room Team"} /></Field>
            <Submit>Save</Submit>
          </div>
          <div className="con-card con-form"><MediaPicker name="cover_id" label="Cover image" initial={p?.cover ?? null} /></div>
          <div className="con-card con-form">
            <h3>Search & sharing</h3>
            <Field label="SEO title" hint="≤ 60 characters"><input name="seo_title" defaultValue={p?.seo_title ?? ""} maxLength={70} /></Field>
            <Field label="Meta description" hint="≤ 155 characters"><textarea name="seo_description" rows={3} defaultValue={p?.seo_description ?? ""} maxLength={170} /></Field>
          </div>
        </div>
      </form>
      {!isNew && <form action={deletePost.bind(null, id)} style={{ marginTop: 16 }}><Confirm message="Delete this article? If it is published it disappears from the website.">Delete article</Confirm></form>}
    </>
  );
}
