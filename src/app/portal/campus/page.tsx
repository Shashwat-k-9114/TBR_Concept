import Link from "next/link";
import { industryOptions } from "@/content/industries";
import { collegeRequest } from "@/lib/actions/talent";
import { requireCollege } from "@/lib/talent/access";
import { one, q } from "@/lib/db/sql";
import { Flash, PortalShell } from "@/components/portal/PortalShell";
import { portalNav } from "@/components/portal/nav";
import { Pill, when } from "@/components/console/ui";

export const dynamic = "force-dynamic";

const SERVICES = [
  ["campus_show", "Host a show on campus", "A filmed Believing Room on your stage, with a recruiter panel."],
  ["screening_round", "Run a screening round", "We shortlist your students for the next show."],
  ["readiness_workshop", "Pitch readiness workshop", "Speaking, structure and handling panel questions, before the show."],
  ["placement_report", "Participation report", "A signed summary of your students' participation and outcomes, for NAAC and NIRF files."],
  ["other", "Something else", "Tell us what you need."],
] as const;
const label = (v: string | null) => industryOptions.find((o) => o.value === v)?.label ?? v ?? "Not given";

export default async function Campus({ searchParams }: { searchParams: Promise<{ org?: string; sent?: string; error?: string }> }) {
  const sp = await searchParams;
  const me = await requireCollege(sp.org);
  const org = await one<{ name: string; city: string | null }>("select name, city from organisations where id = $1", [me.viewOrg]);
  const [students, disciplines, shows, requests] = await Promise.all([
    q<{ ref: string; full_name: string; course: string | null; grad_year: number | null; industry: string | null; season: string; status: string; attendance: string | null; has_video: boolean; has_feedback: boolean; show: string | null }>(
      `select a.ref, a.full_name, a.course, a.grad_year, a.industry, a.season, a.status, a.attendance, a.pitch_video_url is not null as has_video, a.feedback is not null as has_feedback, e.title as show
       from applications a left join events e on e.id = a.event_id where a.org_id = $1 order by a.season desc, a.full_name`, [me.viewOrg]),
    q<{ industry: string | null; n: number }>("select industry, count(*)::int n from applications where org_id = $1 group by industry order by n desc", [me.viewOrg]),
    q<{ title: string; starts_at: string | null; venue: string | null; slug: string; status: string }>("select title, starts_at, venue, slug, status from events where kind = 'show' and is_public order by starts_at desc nulls first limit 6"),
    q<{ kind: string; status: string; created_at: string }>("select kind, status, created_at from college_requests where org_id = $1 order by created_at desc limit 20", [me.viewOrg]),
  ]);
  const pitched = students.filter((s) => s.attendance === "attended" || s.attendance === "walk_in").length;
  const selected = students.filter((s) => s.status === "selected").length;
  const max = Math.max(1, ...disciplines.map((d) => d.n));
  return (
    <PortalShell who={me.org_name ?? me.email} items={portalNav(me.role)} current="/portal/campus" eyebrow={`College · ${org?.city ?? "Campus partner"}`} title={org?.name ?? "Your campus"}
      lede="How your students are doing on The Believing Room: who applied, who pitched, who was selected, and what the panels said. Contact details and pitch content stay private to each student."
      actions={<a className="adm-btn" href={`/portal/campus/export${sp.org ? `?org=${sp.org}` : ""}`}>Download report (CSV)</a>}>
      {sp.sent && <Flash>Request received. The team will write to you within two working days.</Flash>}
      {sp.error && <Flash tone="bad">{sp.error}</Flash>}
      <div className="pt-kpis">
        <div className="pt-kpi"><b>{students.length}</b><span>students applied</span></div>
        <div className="pt-kpi"><b>{pitched}</b><span>pitched live</span></div>
        <div className="pt-kpi"><b>{selected}</b><span>selected by a panel</span></div>
        <div className="pt-kpi"><b>{students.filter((s) => s.has_feedback).length}</b><span>with panel feedback</span></div>
      </div>
      <div className="pt-profile">
        <div>
          <section className="pt-panel pt-scroll">
            <h2>Your students</h2>
            {students.length === 0 ? <p>No students from your institution have applied yet. Share the application link: <Link href="/register/candidate">thebelievingroom.com/register/candidate</Link></p> : (
              <table className="pt-table">
                <thead><tr><th>Student</th><th>Discipline</th><th>Show</th><th>On stage</th><th>Result</th></tr></thead>
                <tbody>{students.map((s) => (
                  <tr key={s.ref}><td>{s.full_name}<br /><small className="adm-muted">{[s.course, s.grad_year].filter(Boolean).join(" · ")}</small></td>
                    <td>{label(s.industry)}</td><td>{s.show ?? s.season}</td>
                    <td>{s.attendance === "attended" ? "Pitched" : s.attendance === "walk_in" ? "Pitched (walk-in)" : s.attendance === "no_show" ? "Did not attend" : "–"}</td>
                    <td><Pill v={s.status} /></td></tr>
                ))}</tbody>
              </table>
            )}
          </section>
          <section className="pt-panel">
            <h2>By discipline</h2>
            <div className="pt-bars">{disciplines.map((d) => <div key={d.industry ?? "none"}><span>{label(d.industry)}</span><i style={{ width: `${(d.n / max) * 100}%` }} /><b>{d.n}</b></div>)}</div>
          </section>
        </div>
        <aside>
          <section className="pt-panel">
            <h2>Ask the team</h2>
            <form action={collegeRequest} className="pt-form">
              <div className="pt-svc" role="radiogroup" aria-label="Request">
                {SERVICES.map(([v, t, d], i) => <label key={v}><span><input type="radio" name="kind" value={v} defaultChecked={i === 0} required /> <b>{t}</b></span><small className="adm-muted">{d}</small></label>)}
              </div>
              <label>Details<textarea name="message" rows={4} placeholder="Dates, number of students, disciplines, anything we should know." maxLength={2000} /></label>
              <button className="pt-btn-gold">Send request</button>
            </form>
            {requests.length > 0 && <div style={{ marginTop: 16 }}>{requests.map((r, i) => <p key={i}><small>{when(r.created_at)} · {r.kind.replace(/_/g, " ")} · <Pill v={r.status} /></small></p>)}</div>}
          </section>
          <section className="pt-panel">
            <h2>Shows</h2>
            {shows.map((s) => <p key={s.slug}><Link href={`/events/${s.slug}`}>{s.title}</Link><br /><small className="adm-muted">{when(s.starts_at)} · {s.venue ?? "Venue to be announced"}</small></p>)}
          </section>
        </aside>
      </div>
    </PortalShell>
  );
}
