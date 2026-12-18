import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { removeGalleryItem, updateGalleryItem } from "@/lib/actions/cms";
import { nearest, type Media } from "@/lib/media";
import { Empty, Head, Pill, say } from "@/components/console/ui";
import { GalleryUpload } from "@/components/console/GalleryUpload";
import { Submit, Confirm } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function GalleryAdmin({ searchParams }: { searchParams: Promise<{ album?: string }> }) {
  await requireStaff("editor");
  const { album } = await searchParams;
  const items = await q<{ id: string; caption: string | null; album: string; consent_ok: boolean; published: boolean; featured: boolean; sort: number; media: Media }>(
    `select g.id, g.caption, g.album, g.consent_ok, g.published, g.featured, g.sort, json_build_object('id', m.id, 'alt', m.alt, 'width', m.width, 'height', m.height, 'variants', m.variants, 'placeholder', m.placeholder) as media
     from gallery_items g join media m on m.id = g.media_id where ($1::text is null or g.album = $1) order by g.sort, g.created_at`, [album || null]);
  const allAlbums = await q<{ album: string }>("select distinct album from gallery_items order by album");
  const albums = allAlbums.map((a) => a.album);
  return (
    <>
      <Head help="website" title="Gallery" lede="Photos for the website gallery and the home page. A photo can only go live once you confirm everyone recognisable in it consented to publication." />
      <GalleryUpload />
      <form className="con-filters" method="get" style={{ marginTop: 18 }}>
        <select name="album" defaultValue={album ?? ""} aria-label="Album"><option value="">All albums</option>{albums.map((a) => <option key={a} value={a}>{say(a)}</option>)}</select>
        <button className="adm-btn">Show</button><span className="adm-spacer" />
        <span className="adm-muted">{items.filter((i) => i.published).length} live · {items.length} total</span>
      </form>
      {items.length === 0 ? <Empty title="No photos yet">Upload the Season 01 photos above. They stay hidden until you publish them.</Empty> : (
        <div className="con-media-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(14rem, 1fr))" }}>
          {items.map((it) => {
            const m = it.media;
            return (
              <figure key={it.id} className="con-media" style={{ margin: 0 }}>
                <img src={nearest(m, 480)} alt={m.alt} loading="lazy" style={{ backgroundImage: m.placeholder ? `url(${m.placeholder})` : undefined }} />
                <figcaption>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{it.published ? <Pill v="published" /> : <Pill v="draft" />}{it.featured && <span className="con-pill" data-tone="gold">featured</span>}{!it.consent_ok && <span className="con-pill" data-tone="bad">consent?</span>}</div>
                  <form action={updateGalleryItem.bind(null, it.id)} className="con-form" style={{ gap: 6 }}>
                    <input name="caption" defaultValue={it.caption ?? ""} placeholder="Caption" aria-label="Caption" />
                    <input name="alt" defaultValue={m.alt} placeholder="Alt text (what's in the photo)" aria-label="Alt text" />
                    <div style={{ display: "flex", gap: 6 }}><input name="album" defaultValue={it.album} aria-label="Album" /><input name="sort" type="number" defaultValue={it.sort} aria-label="Order" style={{ width: 70 }} /></div>
                    <label className="con-check"><input type="checkbox" name="consent_ok" defaultChecked={it.consent_ok} /> Consent confirmed</label>
                    <label className="con-check"><input type="checkbox" name="published" defaultChecked={it.published} /> Live on site</label>
                    <label className="con-check"><input type="checkbox" name="featured" defaultChecked={it.featured} /> Feature on home</label>
                    <Submit kind="default" small>Save</Submit>
                  </form>
                  <form action={removeGalleryItem.bind(null, it.id)}><Confirm kind="link" message="Remove this photo from the gallery? The file stays in the media library.">Remove from gallery</Confirm></form>
                </figcaption>
              </figure>
            );
          })}
        </div>
      )}
    </>
  );
}
