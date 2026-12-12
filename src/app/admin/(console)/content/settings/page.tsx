import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { saveSetting } from "@/lib/actions/cms";
import { GATE2 } from "@/lib/db/constants";
import { Field, Head } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function Settings() {
  const me = await requireStaff("editor");
  const data = await q<{ key: string; value: Record<string, string | number | boolean> }>("select key, value from site_settings");
  const get = (k: string) => (data.find((d) => d.key === k)?.value ?? {}) as Record<string, string | number | boolean>;
  const a = get("announcement"), s = get("season01"), g = { ...GATE2, ...get("gate2") };
  return (
    <>
      <Head title="Site settings" lede="Values the website reads live. Changes appear within a minute, no deploy needed." />
      <div className="con-grid con-grid-2">
        <form action={saveSetting.bind(null, "announcement")} className="con-card con-form">
          <h2>Announcement bar</h2>
          <Field label="Text"><input name="text" defaultValue={String(a.text ?? "")} maxLength={120} /></Field>
          <Field label="Link"><input name="href" defaultValue={String(a.href ?? "")} placeholder="/register/candidate" /></Field>
          <label className="con-check"><input type="checkbox" name="active" defaultChecked={Boolean(a.active)} /> Show it</label>
          <div><button className="adm-btn adm-btn-primary">Save</button></div>
        </form>
        <form action={saveSetting.bind(null, "season01")} className="con-card con-form">
          <h2>Season 01 facts</h2>
          <p className="adm-muted" style={{ fontSize: "0.82rem" }}>Shown on the home page, About and in structured data. Keep them exactly as they happened.</p>
          <div className="con-form-row">
            <Field label="Date"><input name="date" type="date" defaultValue={String(s.date ?? "2026-11-01")} /></Field>
            <Field label="Venue"><input name="venue" defaultValue={String(s.venue ?? "BIT Noida auditorium")} /></Field>
          </div>
          <div className="con-form-row">
            <Field label="Candidates pitched"><input name="pitched" type="number" defaultValue={Number(s.pitched ?? 20)} /></Field>
            <Field label="Selected"><input name="selected" type="number" defaultValue={Number(s.selected ?? 10)} /></Field>
            <Field label="Recruiters on panel"><input name="recruiters" type="number" defaultValue={Number(s.recruiters ?? 16)} /></Field>
          </div>
          <div><button className="adm-btn adm-btn-primary">Save</button></div>
        </form>
        {me.role !== "editor" && (
          <form action={saveSetting.bind(null, "gate2")} className="con-card con-form">
            <h2>Gate 2 targets</h2>
            <Field label="Decision date"><input name="date" type="date" defaultValue={String(g.date)} /></Field>
            <div className="con-form-row">
              <Field label="Signed target ₹"><input name="signedTarget" inputMode="numeric" defaultValue={String(g.signedTarget)} /></Field>
              <Field label="With all levers ₹"><input name="signedWithLevers" inputMode="numeric" defaultValue={String(g.signedWithLevers)} /></Field>
              <Field label="Cleared target ₹"><input name="clearedTarget" inputMode="numeric" defaultValue={String(g.clearedTarget)} /></Field>
            </div>
            <div><button className="adm-btn adm-btn-primary">Save</button></div>
          </form>
        )}
      </div>
    </>
  );
}
