import Link from "next/link";
import { notFound } from "next/navigation";
import { industryOptions } from "@/content/industries";
import { requestTalent, toggleShortlist } from "@/lib/actions/talent";
import { requireRecruiter } from "@/lib/talent/access";
import { REQUEST_KINDS, REQUEST_STATUS, talentProfile, videoEmbed } from "@/lib/talent/queries";
import { q } from "@/lib/db/sql";
import { Flash, PortalShell } from "@/components/portal/PortalShell";
import { portalNav } from "@/components/portal/nav";

export const dynamic = "force-dynamic";

export default async function TalentProfilePage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ sent?: string; error?: string }> }) {
  const me = await requireRecruiter();
  const { ref } = await params;
  const { sent, error } = await searchParams;
  if (!/^[A-Z0-9-]{4,40}$/.test(ref)) notFound();
  const p = await talentProfile(ref, me.id);
  if (!p) notFound();
  const mine = await q<{ ref: string; kind: keyof typeof REQUEST_KINDS; status: string; created_at: string }>(
    "select ref, kind, status, created_at from talent_requests where application_id = $1 and requested_by = $2 order by created_at desc", [p.id, me.id]);
  const embed = videoEmbed(p.pitch_video_url);
  const discipline = industryOptions.find((o) => o.value === p.industry)?.label ?? p.industry;
  const pitched = p.attendance === "attended" || p.attendance === "walk_in";
  return (
    <PortalShell who={me.org_name ?? me.email} items={portalNav(me.role)} current="/portal/talent" eyebrow={[discipline, p.show].filter(Boolean).join(" · ")}
      title={p.full_name} lede={p.headline ?? [p.course, p.college, p.grad_year && `Class of ${p.grad_year}`].filter(Boolean).join(" · ")}
      actions={<><Link className="adm-btn" href="/portal/talent">← Back to the pool</Link><form action={toggleShortlist.bind(null, p.ref)}><button className="adm-btn" aria-pressed={p.shortlisted}>{p.shortlisted ? "★ Shortlisted" : "☆ Shortlist"}</button></form></>}>
      {sent === "already" && <Flash>You already have an open request for this candidate. We will update you on the Requests page.</Flash>}
      {sent && sent !== "already" && <Flash>Request sent. The team will contact the candidate and update you on the Requests page, usually within two working days.</Flash>}
      {error && <Flash tone="bad">{error}</Flash>}
      <div className="pt-profile">
        <div>
          <section className="pt-panel">
            <h2>The pitch</h2>
            {embed ? <div className="pt-video"><iframe src={embed} title={`${p.full_name}'s pitch`} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" /></div>
              : p.pitch_video_url ? <p><a href={p.pitch_video_url} target="_blank" rel="noreferrer noopener">Watch the pitch recording ↗</a></p>
              : <div className="pt-video-empty"><div><b>Recording being edited</b><br /><small>{pitched ? "This candidate pitched live. The recording will appear here once it is cleared." : "No recording yet."} You can still ask us about them.</small></div></div>}
            {p.pitch_summary && <p style={{ marginTop: 16 }}>{p.pitch_summary}</p>}
          </section>
          {p.feedback && <section className="pt-panel"><h2>What the panel said</h2><p>{p.feedback}</p></section>}
          {p.experience && <section className="pt-panel"><h2>Experience and projects</h2><p>{p.experience}</p></section>}
          <section className="pt-panel">
            <h2>Profile</h2>
            <dl className="con-dl">
              <dt>College</dt><dd>{p.college ?? "–"}</dd>
              <dt>Course</dt><dd>{[p.course, p.grad_year && `graduating ${p.grad_year}`].filter(Boolean).join(", ") || "–"}</dd>
              <dt>Discipline</dt><dd>{discipline ?? "–"}</dd>
              <dt>Skills</dt><dd>{p.skills ?? "–"}</dd>
              <dt>On stage</dt><dd>{pitched ? `Pitched live${p.show ? ` at ${p.show}` : ""}` : "Applied, did not pitch"}{p.status === "selected" ? " · selected by the panel" : ""}</dd>
              {p.portfolio && <><dt>Portfolio</dt><dd><a href={p.portfolio} target="_blank" rel="noreferrer noopener">View work ↗</a></dd></>}
              {p.github && <><dt>GitHub</dt><dd><a href={p.github} target="_blank" rel="noreferrer noopener">View code ↗</a></dd></>}
              <dt>Résumé</dt><dd>{p.has_resume ? "On file. Ask below and we send it with contact details removed." : "Not on file yet."}</dd>
            </dl>
          </section>
        </div>
        <aside className="pt-cta">
          <section className="pt-panel">
            <h2>Work with {p.full_name.split(" ")[0]}</h2>
            <p className="pt-lock">🔒 You will not see this candidate&apos;s email or phone. Tell us what you want and the TBR team will make the introduction, so every candidate is treated fairly and nobody is spammed.</p>
            <form action={requestTalent.bind(null, p.ref)} style={{ marginTop: 14 }}>
              <fieldset>
                <legend className="sr-only">What would you like us to do?</legend>
                {(Object.keys(REQUEST_KINDS) as (keyof typeof REQUEST_KINDS)[]).map((k, i) => (
                  <label key={k} className="pt-radio"><input type="radio" name="kind" value={k} defaultChecked={sent && sent in REQUEST_KINDS ? k === sent : i === 0} required /><span><b>{REQUEST_KINDS[k].label}</b><small>{REQUEST_KINDS[k].note}</small></span></label>
                ))}
              </fieldset>
              <input type="text" name="role_title" placeholder="Role, e.g. Marketing intern, 6 months" aria-label="Role" maxLength={200} />
              <textarea name="message" rows={4} placeholder="Anything we should tell the candidate: stipend, start date, location, what impressed you." aria-label="Message" maxLength={2000} />
              <button className="pt-btn-gold">Send to the TBR team</button>
            </form>
          </section>
          {mine.length > 0 && (
            <section className="pt-panel">
              <h2>Your requests</h2>
              {mine.map((m) => <p key={m.ref}><b>{REQUEST_KINDS[m.kind].short}</b> · {REQUEST_STATUS[m.status] ?? m.status}<br /><small className="adm-muted">{m.ref}</small></p>)}
            </section>
          )}
        </aside>
      </div>
    </PortalShell>
  );
}
