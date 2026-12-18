import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { addSocial, deleteSocial, updateSocial } from "@/lib/actions/cms";
import { nearest, type Media } from "@/lib/media";
import { Empty, Field, Head, Pill, when } from "@/components/console/ui";
import { MediaPicker } from "@/components/console/MediaPicker";
import { Submit, Confirm } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function SocialAdmin() {
  await requireStaff("editor");
  const data = await q<{ id: string; platform: string; format: string; url: string; title: string | null; posted_on: string | null; published: boolean; sort: number; thumb_id: string | null; thumb: Media | null }>(
    `select s.*, case when m.id is null then null else json_build_object('id', m.id, 'alt', m.alt, 'width', m.width, 'height', m.height, 'variants', m.variants, 'placeholder', m.placeholder) end as thumb from social_items s left join media m on m.id = s.thumb_id order by s.sort, s.posted_on desc nulls last`);
  return (
    <>
      <Head help="website" title="Social & reels" lede="Instagram reels and posts, YouTube Shorts and videos, LinkedIn posts. They appear in the “From the room” strip on the home page and the gallery. Nothing loads from Instagram until a visitor taps, so the site stays fast." />
      <div className="con-split">
        <div>
          {data.length === 0 ? <Empty title="Nothing yet">Paste a link on the right.</Empty> : (
            <div className="con-media-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(13rem, 1fr))" }}>
              {data.map((s) => (
                <figure key={s.id} className="con-media" style={{ margin: 0 }}>
                  {s.thumb ? <img src={nearest(s.thumb, 480)} alt="" loading="lazy" style={{ aspectRatio: "9/16" }} /> : <div style={{ aspectRatio: "9/16", display: "grid", placeItems: "center", background: "var(--adm-surface-2)" }}>{s.platform}</div>}
                  <figcaption>
                    <div style={{ display: "flex", gap: 6 }}><Pill v={s.published ? "published" : "draft"} /><span className="con-pill">{s.platform} {s.format}</span></div>
                    <a href={s.url} target="_blank" rel="noreferrer" style={{ fontSize: "0.75rem", overflowWrap: "anywhere" }}>{s.url}</a>
                    <form action={updateSocial.bind(null, s.id)} className="con-form" style={{ gap: 6 }}>
                      <input name="title" defaultValue={s.title ?? ""} placeholder="Caption" aria-label="Caption" />
                      <input type="hidden" name="thumb_id" value={s.thumb_id ?? ""} />
                      <input name="sort" type="number" defaultValue={s.sort} aria-label="Order" />
                      <label className="con-check"><input type="checkbox" name="published" defaultChecked={s.published} /> Live</label>
                      <Submit kind="default" small>Save</Submit>
                    </form>
                    <small className="adm-muted">{when(s.posted_on)}</small>
                    <form action={deleteSocial.bind(null, s.id)}><Confirm kind="link" message="Remove this from the website's reels strip?">Delete</Confirm></form>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>
        <form action={addSocial} className="con-card con-form">
          <h2>Add a post or reel</h2>
          <Field label="Link" hint="Instagram, YouTube, LinkedIn or X. Platform and format are detected."><input name="url" type="url" required placeholder="https://www.instagram.com/reel/…" /></Field>
          <Field label="Caption"><input name="title" /></Field>
          <Field label="Posted on"><input name="posted_on" type="date" /></Field>
          <MediaPicker name="thumb_id" label="Cover frame (recommended, 9:16)" />
          <div><Submit pendingText="Adding…" doneText="Added ✓">Add</Submit></div>
        </form>
      </div>
    </>
  );
}
