import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { range, dayLabel, socialSummary, webDaily, webGeo, webPages, webSources, webTotals, content } from "@/lib/analytics/queries";
import { Globe } from "@/components/charts/Globe";
import { insights } from "@/lib/analytics/insights";
import { Head } from "@/components/console/ui";
import { LineChart } from "@/components/charts/LineChart";
import { compact } from "@/lib/analytics/format";
import { Bars, Stat } from "@/components/charts/Bars";
import { AnalyticsNav, daysParam, dur } from "./nav";
import { platformLabel } from "@/lib/social";

export const dynamic = "force-dynamic";

export default async function AnalyticsOverview({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireStaff();
  const r = range(daysParam((await searchParams).days));
  const [t, tp, daily, pages, sources, social, items, acts, geo] = await Promise.all([
    webTotals(r.from, r.to), webTotals(r.prevFrom, r.prevTo), webDaily(r), webPages(r.from, r.to, 6), webSources(r.from, r.to), socialSummary(r), content(r.from, r.to), insights(r, { team: true }),
    webGeo(r.from, r.to)
  ]);
  const followers = social.reduce((s, x) => s + (x.followers ?? 0), 0), followersPrev = social.reduce((s, x) => s + (x.followersPrev ?? x.followers ?? 0), 0);
  const views = items.reduce((s, i) => s + i.views, 0), eng = items.reduce((s, i) => s + i.engagements, 0);
  const top = [...items].sort((a, b) => b.views - a.views).slice(0, 6);
  return (
    <>
      <Head help="analytics" title="Analytics" lede="Your website and social accounts in one place, with what to do next." />
      <AnalyticsNav current="" days={r.days} team />
      <section className="an-hero">
        <div className="an-globe"><Globe points={geo} title={`Where visitors came from, last ${r.days} days`} height={400} /></div>
        <div className="an-hero-side">
          <p className="adm-eyebrow">Last {r.days} days</p>
          <p className="an-hero-big"><b data-count>{(t?.visitors ?? 0).toLocaleString("en-IN")}</b><span className="c-serif">visitors</span></p>
          <p className="adm-muted">from {geo.length} places, {(t?.visits ?? 0).toLocaleString("en-IN")} visits and {(t?.conversions ?? 0).toLocaleString("en-IN")} forms sent.</p>
          <ol className="an-places">{geo.slice(0, 5).map((g, i) => <li key={g.label + i}><span>{g.label}</span><b className="c-num">{g.n.toLocaleString("en-IN")}</b></li>)}</ol>
        </div>
      </section>
      <section className="con-card" style={{ marginBottom: 16 }}>
        <div className="con-card-head"><h2>What to do next</h2><small className="adm-muted">From the last {r.days} days</small></div>
        {acts.length === 0 ? <p className="adm-muted">Nothing stands out yet. Suggestions appear as data builds up: post regularly, connect the social accounts and share tracked links.</p> : (
          <ul className="insights">{acts.map((a) => (
            <li key={a.title} data-tone={a.tone}><span aria-hidden>{a.icon}</span><div><b>{a.title}</b><small>{a.detail}</small></div>{a.action && <Link href={a.action.href} className="adm-btn adm-btn-small">{a.action.label}</Link>}</li>
          ))}</ul>
        )}
      </section>
      <h2 className="con-section">Website</h2>
      <div className="stats">
        <Stat label="Visitors" value={t?.visitors ?? 0} prev={tp?.visitors} hint="Counted per day: we don't follow people across days" />
        <Stat label="Visits" value={t?.visits ?? 0} prev={tp?.visits} />
        <Stat label="Forms sent" value={t?.conversions ?? 0} prev={tp?.conversions} />
        <Stat label="Time on site per visit" value={t && t.visits ? t.engaged_ms / t.visits : 0} prev={tp && tp.visits ? tp.engaged_ms / tp.visits : null} format={dur} />
      </div>
      <div className="con-ops">
        <section className="con-card"><h2>Visitors per day</h2><LineChart title="Visitors per day" labels={daily.map((d) => dayLabel(d.day))} series={[{ name: "Visitors", values: daily.map((d) => d.visitors) }]} /></section>
        <section className="con-card"><div className="con-card-head"><h2>Where visits come from</h2><Link href="/admin/analytics/website" className="adm-link">More →</Link></div>
          <Bars rows={sources.slice(0, 6).map((s) => ({ label: s.key, value: s.visits, sub: s.conversions ? `${s.conversions} forms` : undefined }))} empty="No visits recorded yet. They appear within minutes of the first visitor." /></section>
        <section className="con-card"><div className="con-card-head"><h2>Top pages</h2><Link href="/admin/analytics/website" className="adm-link">More →</Link></div>
          <Bars rows={pages.map((p) => ({ label: p.path, value: p.views, sub: p.avg_ms ? dur(p.avg_ms) : undefined }))} empty="No page views yet." /></section>
      </div>
      <h2 className="con-section">Social</h2>
      <div className="stats">
        <Stat label="Followers, all platforms" value={social.length ? followers : null} prev={social.length ? followersPrev : null} hint={social.length ? undefined : "Connect accounts to track"} />
        <Stat label="Views on posts this period" value={views} />
        <Stat label="Likes, comments, shares" value={eng} />
        <Stat label="Posts this period" value={items.length} />
      </div>
      <div className="con-ops">
        <section className="con-card"><div className="con-card-head"><h2>Best posts</h2><Link href="/admin/analytics/social" className="adm-link">More →</Link></div>
          <Bars rows={top.map((i) => ({ label: i.title, value: i.views, sub: platformLabel(i.platform), href: i.post_id ? `/admin/social/${i.post_id}` : i.permalink ?? undefined }))} format={compact}
            empty="No numbers yet. Connect accounts in Social, or type views on a published post." /></section>
        {social.map((s) => (
          <section key={s.platform} className="con-card"><div className="con-card-head"><h2><i className="con-plat" data-p={s.platform} /> {platformLabel(s.platform)} followers</h2><b>{s.followers?.toLocaleString("en-IN") ?? "–"}</b></div>
            <LineChart title={`${platformLabel(s.platform)} followers`} labels={r.labels.map(dayLabel)} series={[{ name: "Followers", color: `var(--ch-${s.platform === "instagram" ? "ig" : s.platform === "youtube" ? "yt" : "li"})`, values: s.series }]} height={150} fromZero={false} /></section>
        ))}
        {!social.length && <section className="con-card"><h2>Connect your accounts</h2><p className="adm-muted">See followers, reach and every post&apos;s numbers without typing them in.</p><Link href="/admin/analytics/social" className="adm-btn adm-btn-primary">Connect Instagram, YouTube, LinkedIn</Link></section>}
      </div>
      <p className="adm-muted" style={{ fontSize: "0.78rem", marginTop: 16 }}>Website numbers come from the site&apos;s own privacy-first analytics: no cookies, no IP addresses stored, people who ask not to be tracked are skipped. <Link href="/privacy#analytics">How it works</Link>.</p>
    </>
  );
}
