import { Fragment } from "react";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { one } from "@/lib/db/sql";
import { setApplication } from "@/lib/actions/crm";
import { APP_STATUSES } from "@/lib/db/constants";
import { Field, Head, Pill, when } from "@/components/console/ui";
import { Submit } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function Application({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const a = await one<{ ref: string; season: string; status: string; full_name: string; email: string; phone: string | null; college: string | null; course: string | null; grad_year: number | null; industry: string | null; skills: string | null; pitch_summary: string | null; experience: string | null; links: Record<string, string | null>; consents: Record<string, boolean>; score: number | null; panel_notes: string | null; created_at: string }>("select * from applications where id = $1", [id]);
  if (!a) notFound();
  const links = (a.links ?? {}) as Record<string, string | null>;
  const consents = (a.consents ?? {}) as Record<string, boolean>;
  return (
    <>
      <Head help="candidates" eyebrow={`${a.ref} · ${a.season} · applied ${when(a.created_at)}`} title={a.full_name} lede={[a.college, a.course, a.grad_year].filter(Boolean).join(" · ")} actions={<Pill v={a.status} />} />
      <div className="con-split">
        <div className="con-grid">
          <section className="con-card"><h2>Pitch</h2><p className="adm-pre">{a.pitch_summary || "–"}</p></section>
          <section className="con-card"><h2>Experience</h2><p className="adm-pre">{a.experience || "–"}</p></section>
          <section className="con-card"><h2>Profile</h2>
            <dl className="con-dl">
              <dt>Email</dt><dd><a href={`mailto:${a.email}`}>{a.email}</a></dd>
              <dt>Phone</dt><dd>{a.phone ?? "–"}</dd>
              <dt>Industry</dt><dd>{a.industry ?? "–"}</dd>
              <dt>Skills</dt><dd>{a.skills ?? "–"}</dd>
              {Object.entries(links).filter(([, v]) => v).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd><a href={v!} target="_blank" rel="noreferrer noopener">{v}</a></dd></Fragment>)}
            </dl>
          </section>
          <section className="con-card"><h2>Consents</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{Object.entries(consents).map(([k, v]) => <span key={k} className="con-pill" data-tone={v ? "ok" : "dim"}>{v ? "✓" : "✗"} {k}</span>)}</div>
            {!consents.publishPitch && <p className="con-note" style={{ marginTop: 10 }}>No consent to publish the pitch. Do not use this candidate in public material.</p>}
          </section>
        </div>
        <form action={setApplication.bind(null, id)} className="con-card con-form">
          <h2>Decision</h2>
          <Field label="Status"><select name="status" defaultValue={a.status}>{APP_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select></Field>
          <Field label="Score (0–100)"><input name="score" type="number" min={0} max={100} defaultValue={a.score ?? ""} /></Field>
          <Field label="Panel notes (internal)"><textarea name="panel_notes" rows={5} defaultValue={a.panel_notes ?? ""} /></Field>
          <label className="con-check"><input type="checkbox" name="notify" defaultChecked /> Email the candidate when status becomes shortlisted, selected or not selected</label>
          <Field label="Personal note in the email (optional)"><textarea name="message" rows={3} /></Field>
          <div><Submit>Save decision</Submit></div>
        </form>
      </div>
    </>
  );
}
