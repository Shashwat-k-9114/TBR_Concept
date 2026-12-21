import Link from "next/link";
import { redirect } from "next/navigation";
import { industryOptions } from "@/content/industries";
import { answerRequest, updateMyProfile } from "@/lib/actions/talent";
import { portalMember } from "@/lib/talent/access";
import { REQUEST_KINDS, videoEmbed } from "@/lib/talent/queries";
import { q } from "@/lib/db/sql";
import { Flash, PortalShell } from "@/components/portal/PortalShell";
import { portalNav } from "@/components/portal/nav";
import { Pill, when } from "@/components/console/ui";

export const dynamic = "force-dynamic";

const APP_COPY: Record<string, string> = {
  received: "Received. Every application is read by a person; we write to everyone, whatever the outcome.",
  screening: "In screening. We may contact you for a short conversation.",
  shortlisted: "Shortlisted. Watch your inbox for the next step.",
  selected: "Selected by the panel. Congratulations.",
  not_selected: "Not selected this time. Your profile stays in the talent pool unless you hide it.",
  withdrawn: "Withdrawn.",
};

type App = { id: string; ref: string; season: string; status: string; created_at: string; college: string | null; course: string | null; industry: string | null; headline: string | null; skills: string | null;
  pitch_video_url: string | null; feedback: string | null; pool_visible: boolean; attendance: string | null; links: Record<string, string | null> | null; show: string | null };

export default async function Portal({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; access?: string }> }) {
  const me = await portalMember();
  const sp = await searchParams;
  if (me.role === "company" && me.org_id) redirect("/portal/talent");
  if (me.role === "college" && me.org_id) redirect("/portal/campus");
  const [apps, regs, asks] = await Promise.all([
    q<App>(`select a.id, a.ref, a.season, a.status, a.created_at, a.college, a.course, a.industry, a.headline, a.skills, a.pitch_video_url, a.feedback, a.pool_visible, a.attendance, a.links, e.title as show
            from applications a left join events e on e.id = a.event_id where a.email = $1 order by a.created_at desc`, [me.email]),
    q<{ ref: string; status: string; kind: string; ticket_code: string; title: string; starts_at: string | null; venue: string | null; city: string | null; slug: string }>(
      "select r.ref, r.status, r.kind, r.ticket_code, e.title, e.starts_at, e.venue, e.city, e.slug from registrations r join events e on e.id = r.event_id where r.email = $1 order by r.created_at desc", [me.email]),
    q<{ id: string; ref: string; kind: keyof typeof REQUEST_KINDS; status: string; role_title: string | null; org: string | null; created_at: string }>(
      `select t.id, t.ref, t.kind, t.status, t.role_title, o.name as org, t.created_at from talent_requests t join applications a on a.id = t.application_id
       left join organisations o on o.id = t.org_id where a.email = $1 and t.status in ('asked_candidate', 'candidate_yes', 'connected') order by t.created_at desc`, [me.email]),
  ]);
  const latest = apps[0];
  const links = latest?.links ?? {};
  const embed = videoEmbed(latest?.pitch_video_url ?? null);
  return (
    <PortalShell who={me.email} items={portalNav(me.role)} current="/portal" eyebrow="Candidate portal" title={latest ? "Your stage profile" : "Your portal"}
      lede={latest ? "This is what recruiters see in the TBR talent pool, minus your contact details. Keep it sharp; companies ask us to introduce them based on it." : "Tickets and applications under this email."}>
      {sp.saved && <Flash>Saved. Recruiters see the update straight away.</Flash>}
      {sp.error && <Flash tone="bad">{sp.error}</Flash>}
      {sp.access && <Flash tone="bad">{sp.access === "talent" ? "The talent pool is for recruiters. The TBR team sets up recruiter access; write to connect@thebelievingroom.com." : "The campus view is for college staff. The TBR team sets it up; write to connect@thebelievingroom.com."}</Flash>}

      {asks.length > 0 && (
        <section className="pt-panel" style={{ borderColor: "rgb(220 187 126 / 0.6)" }}>
          <h2>Companies asking about you</h2>
          {asks.map((a) => (
            <div key={a.id} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", padding: "10px 0", borderTop: "1px solid rgb(255 255 255 / 0.08)" }}>
              <div style={{ flex: 1, minWidth: 220 }}><b>{a.org ?? "A company"}</b> · {REQUEST_KINDS[a.kind]?.short ?? a.kind}{a.role_title ? ` · ${a.role_title}` : ""}<br /><small className="adm-muted">{when(a.created_at)} · {a.ref}</small></div>
              {a.status === "asked_candidate" ? (
                <form action={answerRequest.bind(null, a.id)} style={{ display: "flex", gap: 8 }}>
                  <button className="pt-btn-gold" name="answer" value="yes">I am interested</button>
                  <button className="adm-btn" name="answer" value="no">No thanks</button>
                </form>
              ) : <Pill v={a.status === "connected" ? "done" : "approved"} />}
            </div>
          ))}
          <p className="adm-muted" style={{ marginTop: 8 }}>We never share your email or phone without your yes. The team introduces you by email.</p>
        </section>
      )}

      {latest && (
        <div className="pt-profile" style={{ marginTop: 16 }}>
          <form action={updateMyProfile} className="pt-panel pt-form">
            <h2>Edit your profile</h2>
            <input type="hidden" name="ref" value={latest.ref} />
            <label>Headline<input name="headline" maxLength={140} defaultValue={latest.headline ?? ""} placeholder="e.g. Final-year BCA, building small tools for local businesses" /></label>
            <label>Skills<input name="skills" maxLength={500} defaultValue={latest.skills ?? ""} placeholder="Comma-separated" /></label>
            <label>Pitch recording link<input name="pitch_video_url" type="url" defaultValue={latest.pitch_video_url ?? ""} placeholder="https://youtu.be/… (unlisted is fine)" /></label>
            <label>Portfolio<input name="portfolio" type="url" defaultValue={links.portfolio ?? ""} placeholder="https://" /></label>
            <label>GitHub<input name="github" type="url" defaultValue={links.github ?? ""} placeholder="https://github.com/…" /></label>
            <label>Résumé link<input name="resume" type="url" defaultValue={links.resume ?? ""} placeholder="https://drive.google.com/…" /><small className="adm-muted">Recruiters never get this link. We send a copy with your contact details removed when they ask.</small></label>
            <label className="con-check"><input type="checkbox" name="pool_visible" defaultChecked={latest.pool_visible} /> Show my profile to recruiters in the TBR talent pool</label>
            <button className="pt-btn-gold">Save profile</button>
          </form>
          <aside>
            <section className="pt-panel">
              <h2>Your pitch</h2>
              {embed ? <div className="pt-video"><iframe src={embed} title="Your pitch" allowFullScreen loading="lazy" /></div> : <div className="pt-video-empty"><small>Add a recording link and it plays here and in the talent pool.</small></div>}
              <p style={{ marginTop: 12 }}>{[latest.course, latest.college].filter(Boolean).join(" · ")}<br /><small className="adm-muted">{industryOptions.find((o) => o.value === latest.industry)?.label ?? latest.industry}</small></p>
            </section>
            {latest.feedback && <section className="pt-panel"><h2>Panel feedback</h2><p>{latest.feedback}</p></section>}
          </aside>
        </div>
      )}

      <section className="pt-panel" style={{ marginTop: 16 }}>
        <h2>Applications</h2>
        {apps.length === 0 ? <p>No applications under this email. <Link href="/register/candidate">Apply to pitch →</Link></p> : apps.map((a) => (
          <div key={a.ref} style={{ padding: "12px 0", borderTop: "1px solid rgb(255 255 255 / 0.08)" }}>
            <b>{a.show ?? a.season} · {a.ref}</b> <Pill v={a.status} />{a.attendance && <> <span className="pt-badge">{a.attendance === "no_show" ? "Did not attend" : "Pitched live"}</span></>}<br />
            <small className="adm-muted">Applied {when(a.created_at)} · {a.college}</small>
            <p style={{ marginTop: 6 }}>{APP_COPY[a.status]}</p>
          </div>
        ))}
      </section>

      <section className="pt-panel">
        <h2>Tickets</h2>
        {regs.length === 0 ? <p className="adm-muted">No event registrations under this email.</p> : regs.map((r) => (
          <div key={r.ref} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 0", borderTop: "1px solid rgb(255 255 255 / 0.08)" }}>
            {(r.status === "approved" || r.status === "checked_in") && <img src={`/api/ticket/${r.ticket_code}/qr`} width={84} height={84} alt="" style={{ borderRadius: 8 }} />}
            <div style={{ flex: 1 }}><b>{r.title}</b><br /><small className="adm-muted">{when(r.starts_at, true)} · {[r.venue, r.city].filter(Boolean).join(", ")}</small><br /><Pill v={r.status} /> <small className="adm-muted">{r.ref}</small></div>
            {(r.status === "approved" || r.status === "checked_in") && <Link className="adm-btn adm-btn-primary" href={`/ticket/${r.ticket_code}`}>Open pass</Link>}
          </div>
        ))}
      </section>
      <p className="adm-muted" style={{ marginTop: 16, fontSize: "0.9rem" }}>To withdraw, or to ask us to delete your data, email connect@thebelievingroom.com.</p>
    </PortalShell>
  );
}
