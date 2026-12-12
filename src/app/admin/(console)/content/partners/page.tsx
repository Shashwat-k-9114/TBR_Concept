import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { deletePartner, savePartner } from "@/lib/actions/cms";
import { nearest, type Media } from "@/lib/media";
import { Field, Head } from "@/components/console/ui";
import { MediaPicker } from "@/components/console/MediaPicker";

export const dynamic = "force-dynamic";
const KINDS = ["recruiter", "sponsor", "college", "media", "community"];

export default async function PartnersAdmin() {
  await requireStaff("editor");
  const sb = await serverClient();
  const { data } = await sb.from("partners").select("*, logo:media!partners_logo_id_fkey(*)").order("kind").order("sort");
  return (
    <>
      <Head title="Partners" lede="Recruiters, sponsors, colleges and media partners shown on the site. Only add an organisation once it has agreed to be named." />
      <div className="con-split">
        <div className="con-grid">
          {(data ?? []).map((p) => (
            <form key={p.id} action={savePartner.bind(null, p.id)} className="con-card con-form">
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                {p.logo && <img src={nearest(p.logo as Media, 480)} alt="" width={64} style={{ background: "#fff", borderRadius: 8, padding: 4 }} />}
                <b>{p.name}</b>
              </div>
              <div className="con-form-row">
                <Field label="Name"><input name="name" defaultValue={p.name} required /></Field>
                <Field label="Type"><select name="kind" defaultValue={p.kind}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field>
                <Field label="Season"><input name="season" defaultValue={p.season ?? ""} /></Field>
                <Field label="Order"><input name="sort" type="number" defaultValue={p.sort} /></Field>
              </div>
              <Field label="Website"><input name="url" type="url" defaultValue={p.url ?? ""} /></Field>
              <input type="hidden" name="logo_id" value={p.logo_id ?? ""} />
              <label className="con-check"><input type="checkbox" name="published" defaultChecked={p.published} /> Show on site</label>
              <div className="con-actions"><button className="adm-btn adm-btn-small">Save</button><button formAction={deletePartner.bind(null, p.id)} className="adm-btn adm-btn-small adm-btn-danger">Delete</button></div>
            </form>
          ))}
        </div>
        <form action={savePartner.bind(null, null)} className="con-card con-form">
          <h2>Add partner</h2>
          <Field label="Name"><input name="name" required /></Field>
          <div className="con-form-row"><Field label="Type"><select name="kind">{KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field><Field label="Season"><input name="season" placeholder="S01" /></Field></div>
          <Field label="Website"><input name="url" type="url" /></Field>
          <MediaPicker name="logo_id" label="Logo (PNG or SVG export on transparent)" />
          <label className="con-check"><input type="checkbox" name="published" defaultChecked /> Show on site</label>
          <div><button className="adm-btn adm-btn-primary">Add</button></div>
        </form>
      </div>
    </>
  );
}
