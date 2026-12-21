import Link from "next/link";
import { industryOptions } from "@/content/industries";
import { toggleShortlist } from "@/lib/actions/talent";
import { requireRecruiter } from "@/lib/talent/access";
import { poolColleges, talentPool, type PoolFilter } from "@/lib/talent/queries";
import { PortalShell } from "@/components/portal/PortalShell";
import { initials, portalNav } from "@/components/portal/nav";
import { q } from "@/lib/db/sql";

export const dynamic = "force-dynamic";

const label = (v: string | null) => industryOptions.find((o) => o.value === v)?.label ?? v ?? "";

export default async function TalentPool({ searchParams }: { searchParams: Promise<PoolFilter> }) {
  const me = await requireRecruiter();
  const f = await searchParams;
  const [rows, colleges, totals] = await Promise.all([
    talentPool(me.id, f),
    poolColleges(),
    q<{ total: number; pitched: number; selected: number; video: number }>(
      `select count(*)::int total, count(*) filter (where attendance in ('attended', 'walk_in'))::int pitched,
              count(*) filter (where status = 'selected')::int selected, count(*) filter (where pitch_video_url is not null)::int video
       from applications where pool_visible and status <> 'withdrawn'`),
  ]);
  const t = totals[0] ?? { total: 0, pitched: 0, selected: 0, video: 0 };
  return (
    <PortalShell who={me.org_name ?? me.email} items={portalNav(me.role)} current={f.saved === "1" ? "" : "/portal/talent"} eyebrow={me.org_name ? `Recruiter · ${me.org_name}` : "Talent pool"}
      title="Talent pool" lede="Candidates who have pitched, or applied to pitch, on The Believing Room. Watch the pitch, read the panel's notes, then ask us to introduce you. Contact details stay with TBR until the candidate says yes.">
      <div className="pt-kpis">
        <div className="pt-kpi"><b>{t.total}</b><span>candidates in the pool</span></div>
        <div className="pt-kpi"><b>{t.pitched}</b><span>pitched live</span></div>
        <div className="pt-kpi"><b>{t.selected}</b><span>selected by a panel</span></div>
        <div className="pt-kpi"><b>{t.video}</b><span>with a pitch recording</span></div>
      </div>
      <form className="pt-filters" method="get">
        <input type="search" name="q" defaultValue={f.q} placeholder="Skills, course, name…" aria-label="Search the pool" />
        <select name="industry" defaultValue={f.industry ?? ""} aria-label="Discipline"><option value="">All disciplines</option>{industryOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        <select name="college" defaultValue={f.college ?? ""} aria-label="College"><option value="">All colleges</option>{colleges.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.n})</option>)}</select>
        <label className="pt-chip"><input type="checkbox" name="pitched" value="1" defaultChecked={f.pitched === "1"} /> Pitched live</label>
        <label className="pt-chip"><input type="checkbox" name="selected" value="1" defaultChecked={f.selected === "1"} /> Selected</label>
        <label className="pt-chip"><input type="checkbox" name="video" value="1" defaultChecked={f.video === "1"} /> Has recording</label>
        <label className="pt-chip"><input type="checkbox" name="saved" value="1" defaultChecked={f.saved === "1"} /> My shortlist</label>
        <button className="adm-btn adm-btn-primary">Show</button>
        <span className="adm-muted" style={{ marginLeft: "auto" }}>{rows.length} shown</span>
      </form>
      {rows.length === 0 ? <div className="pt-panel"><h2>No one matches yet</h2><p>Try fewer filters. New candidates join after every show.</p></div> : (
        <div className="pt-grid">
          {rows.map((r) => (
            <article key={r.ref} className="pt-card">
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <span className="pt-avatar" aria-hidden>{initials(r.full_name)}</span>
                <div><h3><Link href={`/portal/talent/${r.ref}`}>{r.full_name}</Link></h3><p className="pt-sub">{r.headline ?? [r.course, r.grad_year].filter(Boolean).join(" · ")}</p></div>
              </div>
              <p className="pt-sub">{r.college}</p>
              <div className="pt-badges">
                {r.status === "selected" && <span className="pt-badge" data-tone="sel">Selected</span>}
                {(r.attendance === "attended" || r.attendance === "walk_in") && <span className="pt-badge">Pitched live</span>}
                {r.pitch_video_url && <span className="pt-badge">▶ Recording</span>}
                {r.industry && <span className="pt-badge">{label(r.industry)}</span>}
              </div>
              {r.skills && <div className="pt-skills">{r.skills.split(/[,;]/).map((s) => s.trim()).filter(Boolean).slice(0, 5).map((s) => <span key={s} className="pt-tag">{s}</span>)}</div>}
              <form action={toggleShortlist.bind(null, r.ref)} className="pt-save"><button className="adm-btn" aria-pressed={r.shortlisted}>{r.shortlisted ? "★ Shortlisted" : "☆ Shortlist"}</button></form>
            </article>
          ))}
        </div>
      )}
    </PortalShell>
  );
}
