import { requireStaff } from "@/lib/auth";
import { Globe } from "@/components/charts/Globe";
import { range, dayLabel, webGeo, webBreakdown, webDaily, webEvents, webFunnels, webHours, webLive, webPages, webSources, webTotals } from "@/lib/analytics/queries";
import { Head } from "@/components/console/ui";
import { LineChart } from "@/components/charts/LineChart";
import { Bars, Stat } from "@/components/charts/Bars";
import { Heatmap } from "@/components/charts/Heatmap";
import { AnalyticsNav, daysParam, dur } from "../nav";

export const dynamic = "force-dynamic";

const EVENT_NAMES: Record<string, string> = { form_submit: "Form sent", outbound: "Clicked a link to another site", email_click: "Tapped an email address", phone_click: "Tapped a phone number",
  whatsapp_click: "Tapped WhatsApp", download: "Downloaded a file", not_found: "Hit a missing page", go: "Opened a tracked link" };

export default async function Website({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireStaff();
  const r = range(daysParam((await searchParams).days));
  const [t, tp, daily, pages, sources, campaigns, countries, cities, devices, browsers, oses, events, hours, live, funnels, geo] = await Promise.all([
    webTotals(r.from, r.to), webTotals(r.prevFrom, r.prevTo), webDaily(r), webPages(r.from, r.to, 15), webSources(r.from, r.to), webSources(r.from, r.to, "campaign"),
    webBreakdown("country", r.from, r.to), webBreakdown("city", r.from, r.to, 12), webBreakdown("device", r.from, r.to), webBreakdown("browser", r.from, r.to), webBreakdown("os", r.from, r.to),
    webEvents(r.from, r.to), webHours(r.from, r.to), webLive(), webFunnels(r.from, r.to),
    webGeo(r.from, r.to)
  ]);
  const visits = t?.visits ?? 0;
  const share = (n: number) => (visits ? `${Math.round((n / visits) * 100)}%` : "");
  return (
    <>
      <Head help="analytics" title="Website analytics" lede="Who visits the site, from where, what they read and what they do. Anonymous: no cookies, no IP addresses kept." />
      <AnalyticsNav current="/website" days={r.days} team />
      <div className="con-banner" data-tone="ok" style={{ marginBottom: 14 }}><div><b>{live?.visitors ?? 0} {live?.visitors === 1 ? "person" : "people"} on the site in the last 30 minutes</b>{live?.pages.length ? <small>Reading {live.pages.join(", ")}</small> : <small>Quiet right now.</small>}</div></div>
      <div className="stats">
        <Stat label="Visitors" value={t?.visitors ?? 0} prev={tp?.visitors} hint="Counted per day" />
        <Stat label="Visits" value={visits} prev={tp?.visits} />
        <Stat label="Page views" value={t?.pageviews ?? 0} prev={tp?.pageviews} />
        <Stat label="Left after one page" value={visits ? (t!.bounces / visits) * 100 : 0} prev={tp && tp.visits ? (tp.bounces / tp.visits) * 100 : null} format={(n) => `${Math.round(n)}%`} good="down" />
        <Stat label="Time per visit" value={visits ? t!.engaged_ms / visits : 0} prev={tp && tp.visits ? tp.engaged_ms / tp.visits : null} format={dur} />
        <Stat label="Forms sent" value={t?.conversions ?? 0} prev={tp?.conversions} />
      </div>
      <section className="con-card" style={{ marginBottom: 16 }}>
        <h2>Visitors and forms sent per day</h2>
        <LineChart title="Visitors and forms per day" labels={daily.map((d) => dayLabel(d.day))} series={[{ name: "Visitors", values: daily.map((d) => d.visitors) }, { name: "Forms sent", color: "var(--ch-web)", values: daily.map((d) => d.conversions) }]} height={220} />
      </section>
      <div className="con-ops">
        <section className="con-card"><h2>Where visits come from</h2><Bars rows={sources.map((s) => ({ label: s.key, value: s.visits, sub: `${share(s.visits)}${s.conversions ? ` · ${s.conversions} forms` : ""}` }))} empty="No visits yet." /></section>
        <section className="con-card"><h2>Campaigns (UTM tags)</h2><Bars rows={campaigns.filter((c) => c.key !== "(none)").map((c) => ({ label: c.key, value: c.visits, sub: c.conversions ? `${c.conversions} forms` : undefined }))}
          empty="No tagged visits yet. Make a tracked link in Tracked links and share that instead of the plain address." /></section>
        <section className="con-card"><h2>Pages</h2><Bars rows={pages.map((p) => ({ label: p.path, value: p.views, sub: `${p.visitors} people${p.avg_ms ? ` · ${dur(p.avg_ms)}` : ""}${p.entries ? ` · ${p.entries} landed here` : ""}`, title: p.path }))} empty="No page views yet." /></section>
        <section className="con-card"><h2>Do people finish the forms?</h2>
          <Bars rows={funnels.filter((f) => f.views).map((f) => ({ label: `${f.form[0].toUpperCase() + f.form.slice(1)} form`, value: f.views ? Math.round((f.sent / f.views) * 100) : 0, sub: `${f.sent} sent of ${f.views} who opened ${f.path}` }))} format={(n) => `${n}%`} max={100} empty="Nobody has opened a form page yet." /></section>
        <section className="con-card an-globe-card" style={{ gridColumn: "1 / -1" }}><div className="con-card-head"><h2>Where visitors are</h2><small className="adm-muted">Approximate, city level</small></div><Globe points={geo} title="Where visitors came from" height={360} /></section>
        <section className="con-card"><h2>Countries</h2><Bars rows={countries.map((c) => ({ label: c.key, value: c.visits, sub: share(c.visits) }))} empty="No visits yet." /></section>
        <section className="con-card"><h2>Cities</h2><Bars rows={cities.map((c) => ({ label: c.key, value: c.visits }))} empty="No visits yet." /><small className="adm-muted">Approximate, from the network the visitor uses.</small></section>
        <section className="con-card"><h2>Devices</h2><Bars rows={devices.map((c) => ({ label: c.key, value: c.visits, sub: share(c.visits) }))} empty="No visits yet." />
          <h3 style={{ marginTop: 12, fontSize: "0.85rem" }}>Browsers</h3><Bars rows={browsers.map((c) => ({ label: c.key, value: c.visits }))} />
          <h3 style={{ marginTop: 12, fontSize: "0.85rem" }}>Systems</h3><Bars rows={oses.map((c) => ({ label: c.key, value: c.visits }))} /></section>
        <section className="con-card" id="events"><h2>What people do</h2><Bars rows={events.map((e) => ({ label: EVENT_NAMES[e.name] ?? e.name, value: e.n, sub: e.detail ?? undefined }))} empty="No clicks or forms yet." /></section>
      </div>
      <section className="con-card" style={{ marginTop: 16 }}>
        <h2>When people visit (IST)</h2>
        <Heatmap title="Page views by weekday and time" rows={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]} cols={["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"]} values={hours} unit=" page views" note="Darker = more page views. Use it to time posts and emails." />
      </section>
      <p className="adm-muted" style={{ fontSize: "0.78rem", marginTop: 14 }}>Visitors are counted per day; the site never follows anyone across days. Visits from browsers that ask not to be tracked, signed-in people and bots are left out. Data older than about 13 months is deleted automatically.</p>
    </>
  );
}
