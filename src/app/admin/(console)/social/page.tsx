import Link from "next/link";
import { Glyph, PLATFORM_NAME } from "@/components/social/Glyph";
import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { connectedPlatforms } from "@/lib/social/sync";
import { istDate } from "@/lib/time";
import { Head, Kpi, Pill, when } from "@/components/console/ui";
import { SocialTabs } from "./tabs";
import { SocialCalendar } from "@/components/console/SocialCalendar";

export const dynamic = "force-dynamic";
const STATUSES = ["idea", "draft", "review", "approved", "scheduled", "published", "failed"];

export default async function Social({ searchParams }: { searchParams: Promise<{ m?: string; view?: string; who?: string }> }) {
  const me = await requireStaff("editor");
  const { m, view = "calendar", who } = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(m ?? "") ? m! : istDate().slice(0, 7);
  const [y, mo] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, mo - 1, 1));
  const gridStart = new Date(first.getTime() - ((first.getUTCDay() + 6) % 7) * 86400000); // Monday-first
  const gridEnd = new Date(gridStart.getTime() + 42 * 86400000);
  const [posts, counts] = await Promise.all([
    q<{ id: string; title: string; status: string; platforms: string[]; format: string; scheduled_at: string | null; day: string | null; assignee: string | null; mine: boolean }>(
      `select p.id, p.title, p.status, p.platforms, p.format, p.scheduled_at, to_char(p.scheduled_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as day,
              coalesce(u.full_name, u.email) assignee, (p.assignee_id = $3 or p.created_by = $3) mine
       from social_posts p left join users u on u.id = p.assignee_id
       where ((p.scheduled_at >= $1 and p.scheduled_at < $2) or ($4 = 'board' and true) or p.scheduled_at is null)
         and ($5::text is null or p.assignee_id = $3 or p.created_by = $3)
       order by p.scheduled_at nulls last`, [gridStart.toISOString(), gridEnd.toISOString(), me.id, view, who === "me" ? "me" : null]),
    q<{ status: string; n: number }>("select status, count(*)::int n from social_posts where scheduled_at > now() - interval '60 days' or scheduled_at is null group by status"),
  ]);
  const live = await connectedPlatforms();
  const prev = new Date(Date.UTC(y, mo - 2, 1)).toISOString().slice(0, 7), next = new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 7);
  const c = (s: string) => counts.find((x) => x.status === s)?.n ?? 0;
  const base = `/admin/social?m=${month}${who ? `&who=${who}` : ""}`;
  return (
    <>
      <Head help="social" title="Social media calendar" lede="Plan, write, review and publish every post in one place. Content strategists draft and submit; the team approves; approved Instagram posts can publish themselves on time."
        actions={<><Link className="adm-btn" href="/admin/social/library#log">Log a live post</Link><Link className="adm-btn adm-btn-primary" href="/admin/social/new">New post</Link></>} />
      <div className="con-kpis">
        <Kpi label="Ideas & drafts" value={c("idea") + c("draft")} />
        <Kpi label="Waiting for review" value={c("review")} />
        <Kpi label="Approved / scheduled" value={c("approved") + c("scheduled")} />
        <Kpi label="Published (60 days)" value={c("published")} />
        <Kpi label="Auto-publishing" value={live.size ? <span className="kpi-glyphs">{[...live].map((x) => <Glyph key={x} p={x} size={26} />)}</span> : "Off"} sub={live.size ? `${[...live].map((x) => PLATFORM_NAME[x] ?? x).join(", ")} post on time` : "connect accounts in Analytics"} />
      </div>
      <SocialTabs current={view === "board" ? "board" : "calendar"} query={`m=${month}${who ? `&who=${who}` : ""}`} />
      <div className="con-filters">
        {view !== "board" && <><Link className="adm-btn adm-btn-small" href={`/admin/social?m=${prev}${who ? `&who=${who}` : ""}`}>←</Link><b style={{ minWidth: 140, textAlign: "center" }}>{first.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}</b><Link className="adm-btn adm-btn-small" href={`/admin/social?m=${next}${who ? `&who=${who}` : ""}`}>→</Link></>}
        <span className="adm-spacer" />
        <Link className="adm-btn adm-btn-small" href={`/admin/social?m=${month}&view=${view}${who === "me" ? "" : "&who=me"}`}>{who === "me" ? "Show everyone's" : "Show mine"}</Link>
      </div>
      {view === "board" ? (
        <div className="con-kanban">
          {STATUSES.map((s) => {
            const col = posts.filter((p) => p.status === s);
            return (
              <section key={s} className="con-col"><h3>{s}<span>{col.length}</span></h3>
                {col.map((p) => <Link key={p.id} href={`/admin/social/${p.id}`} className="con-lead"><b>{p.title}</b><small><span>{p.platforms.join(" · ")} · {p.format}</span><span>{p.scheduled_at ? when(p.scheduled_at) : "no date"}</span></small>{p.assignee && <small>{p.assignee}</small>}</Link>)}
              </section>
            );
          })}
        </div>
      ) : (
        <>
          <SocialCalendar start={gridStart.toISOString().slice(0, 10)} month={month} posts={posts.filter((p) => p.day)} />
          {posts.some((p) => !p.day) && (
            <section className="con-card" style={{ marginTop: 14 }}><h2>Not scheduled yet</h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{posts.filter((p) => !p.day).map((p) => <Link key={p.id} href={`/admin/social/${p.id}`} className="con-chip" data-s={p.status} style={{ maxWidth: 260 }}>{p.title} · <Pill v={p.status} /></Link>)}</div>
            </section>
          )}
        </>
      )}
    </>
  );
}
