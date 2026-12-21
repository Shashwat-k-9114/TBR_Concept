import { Fragment } from "react";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { one } from "@/lib/db/sql";
import { setApplication } from "@/lib/actions/crm";
import { setTalentProfile } from "@/lib/actions/talent";
import { q } from "@/lib/db/sql";
import { APP_STATUSES } from "@/lib/db/constants";
import { Field, Head, Pill, when } from "@/components/console/ui";
import { Submit } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function Application({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const a = await one<{ headline: string | null; pitch_video_url: string | null; feedback: string | null; pool_visible: boolean; attendance: string | null; event_id: string | null; ref: string; season: string; status: string; full_name: string; email: string; phone: string | null; college: string | null; course: string | null; grad_year: number | null; industry: string | null; skills: string | null; pitch_summary: string | null; experience: string | null; links: Record<string, string | null>; consents: Record<string, boolean>; score: number | null; panel_notes: string | null; created_at: string }>("select * from applications where id = $1", [id]);
  if (!a) notFound();
  const [events, asks] = await Promise.all([
    q<{ id: string; title: string }>("select id, title from events where kind = 'show' order by starts_at desc nulls last"),
    q<{ ref: string; status: string; kind: string; company: string | null }>("select t.ref, t.status, t.kind, o.name as company from talent_requests t left join organisations o on o.id = t.org_id where t.application_id = $1 order by t.created_at desc", [id]),
  ]);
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
      <div className="con-split" style={{ marginTop: 16 }}>
        <form action={setTalentProfile.bind(null, id)} className="con-card con-form">
          <h2>Talent pool profile</h2>
          <p className="con-note">This is what recruiters see in the talent pool, without the candidate&apos;s contact details or résumé file.</p>
          <label className="con-check"><input type="checkbox" name="pool_visible" defaultChecked={a.pool_visible} /> Show in the talent pool</label>
          <Field label="Headline"><input name="headline" maxLength={140} defaultValue={a.headline ?? ""} placeholder="One line recruiters read first" /></Field>
          <Field label="College" hint="Typing a known college links them to that college's campus view."><input name="college" defaultValue={a.college ?? ""} /></Field>
          <Field label="Show"><select name="event_id" defaultValue={a.event_id ?? ""}><option value="">Not linked</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></Field>
          <Field label="On stage"><select name="attendance" defaultValue={a.attendance ?? ""}><option value="">Not recorded</option><option value="attended">Pitched</option><option value="walk_in">Pitched (walk-in)</option><option value="no_show">Did not attend</option></select></Field>
          <Field label="Pitch recording" hint="YouTube (unlisted is fine) plays inside the profile. Must start with https://"><input name="pitch_video_url" type="url" defaultValue={a.pitch_video_url ?? ""} /></Field>
          <Field label="Panel feedback (shown to the candidate and to recruiters)"><textarea name="feedback" rows={5} defaultValue={a.feedback ?? ""} /></Field>
          <div><Submit>Save profile</Submit></div>
        </form>
        <section className="con-card">
          <h2>Recruiter requests</h2>
          {asks.length === 0 ? <p className="adm-muted">No company has asked about this candidate yet.</p> : asks.map((t) => <p key={t.ref}>{t.company ?? "A recruiter"} · {t.kind.replace("_", " ")} · <Pill v={t.status} /> <small className="adm-muted">{t.ref}</small></p>)}
          <p><a className="adm-btn" href="/admin/introductions">Open introductions</a></p>
        </section>
      </div>
    </>
  );
}
