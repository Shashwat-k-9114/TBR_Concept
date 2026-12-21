import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { like, q } from "@/lib/db/sql";
import { grantPortalAccess, revokePortalAccess } from "@/lib/actions/talent";
import { Empty, Field, Head, Kpi, Pill, Tabs, when } from "@/components/console/ui";
import { Submit } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

type SP = { tab?: string; q?: string; org?: string; event?: string; saved?: string; error?: string };
const TABS = ["candidates", "audience", "recruiters", "colleges", "access"] as const;

export default async function People({ searchParams }: { searchParams: Promise<SP> }) {
  await requireStaff();
  const sp = await searchParams;
  const tab = (TABS as readonly string[]).includes(sp.tab ?? "") ? sp.tab! : "candidates";
  const org = sp.org && /^[0-9a-f-]{36}$/.test(sp.org) ? sp.org : null;
  const ev = sp.event && /^[0-9a-f-]{36}$/.test(sp.event) ? sp.event : null;
  const term = sp.q ? like(sp.q) : null;

  const [counts, events, colleges] = await Promise.all([
    q<{ cand: number; aud: number; rec: number; col: number }>(`select (select count(*) from applications)::int cand, (select count(*) from registrations where kind = 'audience')::int aud,
       (select count(distinct org_id) from event_participants where role in ('recruiter', 'panelist'))::int rec, (select count(*) from organisations where kind = 'college')::int col`),
    q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last"),
    q<{ id: string; name: string }>("select id, name from organisations where kind = 'college' order by name"),
  ]);
  const c = counts[0];
  const filters = (
    <form className="con-filters" method="get">
      <input type="hidden" name="tab" value={tab} />
      <input type="search" name="q" defaultValue={sp.q} placeholder="Name, email, college…" aria-label="Search" />
      {(tab === "candidates" || tab === "audience") && <select name="event" defaultValue={ev ?? ""} aria-label="Show"><option value="">All shows</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select>}
      {tab === "candidates" && <select name="org" defaultValue={org ?? ""} aria-label="College"><option value="">All colleges</option>{colleges.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}
      <button className="adm-btn">Filter</button>
    </form>
  );

  let body: React.ReactNode = null;
  if (tab === "candidates") {
    const rows = await q<{ id: string; full_name: string; email: string; college: string | null; org_id: string | null; status: string; attendance: string | null; show: string | null; pool_visible: boolean; requests: number }>(
      `select a.id, a.full_name, a.email, a.college, a.org_id, a.status, a.attendance, e.title as show, a.pool_visible,
              (select count(*) from talent_requests t where t.application_id = a.id)::int requests
       from applications a left join events e on e.id = a.event_id
       where ($1::uuid is null or a.org_id = $1) and ($2::uuid is null or a.event_id = $2) and ($3::text is null or a.full_name ilike $3 or a.email ilike $3 or a.college ilike $3)
       order by a.created_at desc limit 1000`, [org, ev, term]);
    body = rows.length === 0 ? <Empty title="No candidates match">Change the filters, or check the Season 01 import ran.</Empty> : (
      <div className="con-table-wrap"><table className="con-table">
        <thead><tr><th>Candidate</th><th>College</th><th className="adm-hide-sm">Show</th><th>On stage</th><th>Status</th><th className="con-num">Asks</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}><td><Link href={`/admin/applications/${r.id}`}>{r.full_name}</Link><br /><small className="adm-muted">{r.email}{r.pool_visible ? "" : " · hidden from pool"}</small></td>
            <td>{r.org_id ? <Link href={`/admin/people?tab=candidates&org=${r.org_id}`}>{r.college}</Link> : r.college}</td><td className="adm-hide-sm">{r.show ?? "–"}</td>
            <td>{r.attendance ? <Pill v={r.attendance === "no_show" ? "no_show" : "attended"} /> : "–"}</td><td><Pill v={r.status} /></td><td className="con-num">{r.requests}</td></tr>
        ))}</tbody>
      </table></div>
    );
  } else if (tab === "audience") {
    const rows = await q<{ ref: string; full_name: string; email: string; phone: string | null; status: string; show: string; interests: string[] }>(
      `select r.ref, r.full_name, r.email, r.phone, r.status, e.title as show, r.interests from registrations r join events e on e.id = r.event_id
       where r.kind = 'audience' and ($1::uuid is null or r.event_id = $1) and ($2::text is null or r.full_name ilike $2 or r.email ilike $2) order by r.created_at desc limit 1000`, [ev, term]);
    body = rows.length === 0 ? <Empty title="No audience records match" /> : (
      <div className="con-table-wrap"><table className="con-table">
        <thead><tr><th>Name</th><th className="adm-hide-sm">Phone</th><th>Show</th><th>Status</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.ref}><td>{r.full_name}<br /><small className="adm-muted">{r.email}{r.interests?.length ? ` · ${r.interests.join(", ")}` : ""}</small></td><td className="adm-hide-sm">{r.phone ?? "–"}</td><td>{r.show}</td><td><Pill v={r.status} /></td></tr>)}</tbody>
      </table></div>
    );
  } else if (tab === "recruiters") {
    const rows = await q<{ id: string; name: string; shows: string | null; contacts: string | null; requests: number; users: number }>(
      `select o.id, o.name, string_agg(distinct e.title, ', ') shows, string_agg(distinct c.email, ', ') contacts,
              (select count(*) from talent_requests t where t.org_id = o.id)::int requests, (select count(*) from users u where u.org_id = o.id)::int users
       from organisations o left join event_participants p on p.org_id = o.id left join events e on e.id = p.event_id left join contacts c on c.org_id = o.id
       where o.kind = 'company' and ($1::text is null or o.name ilike $1) group by o.id order by o.name`, [term]);
    body = rows.length === 0 ? <Empty title="No recruiters yet" /> : (
      <div className="con-table-wrap"><table className="con-table">
        <thead><tr><th>Company</th><th>Shows</th><th className="adm-hide-sm">Contact</th><th className="con-num">Portal users</th><th className="con-num">Requests</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td><Link href={`/admin/organisations/${r.id}`}>{r.name}</Link></td><td>{r.shows ?? "–"}</td><td className="adm-hide-sm">{r.contacts ?? "–"}</td><td className="con-num">{r.users}</td><td className="con-num">{r.requests}</td></tr>)}</tbody>
      </table></div>
    );
  } else if (tab === "colleges") {
    const rows = await q<{ id: string; name: string; students: number; pitched: number; selected: number; users: number }>(
      `select o.id, o.name, count(a.id)::int students, count(a.id) filter (where a.attendance in ('attended', 'walk_in'))::int pitched,
              count(a.id) filter (where a.status = 'selected')::int selected, (select count(*) from users u where u.org_id = o.id)::int users
       from organisations o left join applications a on a.org_id = o.id where o.kind = 'college' and ($1::text is null or o.name ilike $1)
       group by o.id order by students desc, o.name`, [term]);
    body = rows.length === 0 ? <Empty title="No colleges yet" /> : (
      <div className="con-table-wrap"><table className="con-table">
        <thead><tr><th>College</th><th className="con-num">Students</th><th className="con-num">Pitched</th><th className="con-num">Selected</th><th className="con-num">Portal users</th><th /></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td><Link href={`/admin/people?tab=candidates&org=${r.id}`}>{r.name}</Link></td><td className="con-num">{r.students}</td><td className="con-num">{r.pitched}</td><td className="con-num">{r.selected}</td><td className="con-num">{r.users}</td>
          <td><Link className="adm-btn" href={`/portal/campus?org=${r.id}`}>Open campus view</Link></td></tr>)}</tbody>
      </table></div>
    );
  } else {
    const users = await q<{ email: string; full_name: string | null; role: string; org: string | null; last_login_at: string | null }>(
      "select u.email, u.full_name, u.role, o.name as org, u.last_login_at from users u left join organisations o on o.id = u.org_id where u.role in ('company', 'college') order by u.role, o.name");
    body = (
      <div className="con-split">
        <section className="con-card">
          <h2>Who has portal access</h2>
          {users.length === 0 ? <p className="adm-muted">Nobody yet. Recruiters get the talent pool; college staff get their campus view.</p> : (
            <div className="con-table-wrap"><table className="con-table"><thead><tr><th>Person</th><th>Access</th><th className="adm-hide-sm">Last sign-in</th><th /></tr></thead>
              <tbody>{users.map((u) => <tr key={u.email}><td>{u.full_name ?? u.email}<br /><small className="adm-muted">{u.email}</small></td><td>{u.role === "company" ? "Talent pool" : "Campus view"} · {u.org}</td><td className="adm-hide-sm">{when(u.last_login_at)}</td>
                <td><form action={revokePortalAccess.bind(null, u.email)}><button className="adm-btn">Remove</button></form></td></tr>)}</tbody></table></div>
          )}
        </section>
        <form action={grantPortalAccess} className="con-card con-form">
          <h2>Give portal access</h2>
          <Field label="Email"><input name="email" type="email" required placeholder="name@company.com" /></Field>
          <Field label="Name (optional)"><input name="full_name" /></Field>
          <Field label="Access"><select name="role" required><option value="company">Recruiter: talent pool</option><option value="college">College: campus view</option></select></Field>
          <Field label="Organisation" hint="Company or college name. Matches an existing organisation if the name is the same."><input name="org" required list="orgs" /></Field>
          <datalist id="orgs">{colleges.map((o) => <option key={o.id} value={o.name} />)}</datalist>
          <p className="con-note">They sign in at /portal/login with a one-time code. They never see candidate contact details.</p>
          <div><Submit>Give access</Submit></div>
        </form>
      </div>
    );
  }

  return (
    <>
      <Head title="People" lede="Everyone TBR works with, divided by show and by college. Candidates, audience, recruiters and campuses in one place." />
      {sp.saved && <p className="con-flash" data-tone="ok">Saved.</p>}
      {sp.error && <p className="con-flash" data-tone="bad">{sp.error}</p>}
      <div className="con-kpis">
        <Kpi label="Candidates" value={c.cand} /><Kpi label="Audience" value={c.aud} /><Kpi label="Recruiting companies" value={c.rec} /><Kpi label="Colleges" value={c.col} />
      </div>
      <Tabs current={`/admin/people?tab=${tab}`} items={TABS.map((t) => ({ href: `/admin/people?tab=${t}`, label: t === "access" ? "Portal access" : t[0].toUpperCase() + t.slice(1) }))} />
      {tab !== "access" && filters}
      {body}
    </>
  );
}
