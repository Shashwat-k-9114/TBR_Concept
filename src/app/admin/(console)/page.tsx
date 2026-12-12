import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { GATE2, OPEN_STAGES, STAGE_LABEL, STAGE_WEIGHT, type Stage } from "@/lib/db/constants";
import { daysUntil, withinDays } from "@/lib/time";
import { Bar, Head, Kpi, Pill, ago, inr, lakh, when } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const me = await requireStaff();
  const sb = await serverClient();
  const today = new Date().toISOString().slice(0, 10);
  const [leads, apps, regs, spons, due, recent, gate] = await Promise.all([
    sb.from("leads").select("id,stage,value_inr,kind,created_at"),
    sb.from("applications").select("status"),
    sb.from("registrations").select("status,event_id"),
    sb.from("sponsorships").select("status,amount_inr,cleared_inr"),
    sb.from("leads").select("id,title,next_action,next_action_on,stage").lte("next_action_on", today).not("stage", "in", "(won,lost)").order("next_action_on").limit(8),
    sb.from("activities").select("id,body,kind,created_at,lead_id").order("created_at", { ascending: false }).limit(10),
    sb.from("site_settings").select("value").eq("key", "gate2").maybeSingle(),
  ]);
  const g = { ...GATE2, ...((gate.data?.value as object) ?? {}) };
  const L = leads.data ?? [];
  const open = L.filter((l) => OPEN_STAGES.includes(l.stage as Stage));
  const weighted = open.reduce((a, l) => a + Number(l.value_inr) * STAGE_WEIGHT[l.stage as Stage], 0);
  const signed = (spons.data ?? []).filter((s) => ["signed", "advance_cleared", "paid"].includes(s.status)).reduce((a, s) => a + Number(s.amount_inr), 0)
    + L.filter((l) => l.kind === "sponsor" && ["signed", "cleared", "won"].includes(l.stage)).reduce((a, l) => a + Number(l.value_inr), 0);
  const cleared = (spons.data ?? []).reduce((a, s) => a + Number(s.cleared_inr), 0);
  const daysToGate = daysUntil(g.date);
  const byStage = OPEN_STAGES.map((s) => ({ s, n: open.filter((l) => l.stage === s).length, v: open.filter((l) => l.stage === s).reduce((a, l) => a + Number(l.value_inr), 0) }));
  const A = apps.data ?? [];
  const R = regs.data ?? [];
  const week = L.filter((l) => withinDays(l.created_at, 7)).length;

  return (
    <>
      <Head eyebrow={`Good ${new Date().getHours() < 12 ? "morning" : "day"}, ${(me.full_name ?? me.email).split(/[ @]/)[0]}`} title="Dashboard" lede="Pipeline, candidates, events and what needs you today."
        actions={<><Link className="adm-btn" href="/admin/leads/new">New lead</Link><Link className="adm-btn adm-btn-primary" href="/admin/email">Send email</Link></>} />

      <div className="con-kpis">
        <Kpi label="Open pipeline" value={lakh(open.reduce((a, l) => a + Number(l.value_inr), 0))} sub={`${open.length} leads`} />
        <Kpi label="Weighted" value={lakh(weighted)} sub="by stage probability" />
        <Kpi label="New this week" value={week} sub="leads" />
        <Kpi label="Applications" value={A.length} sub={`${A.filter((a) => a.status === "received").length} to review`} />
        <Kpi label="Registrations" value={R.length} sub={`${R.filter((r) => r.status === "pending").length} to approve`} />
      </div>

      <div className="con-grid con-grid-2">
        <section className="con-card">
          <div className="con-card-head"><h2>Gate 2 · Alignment Room 2027</h2><span className="con-pill" data-tone={daysToGate < 21 ? "bad" : "gold"}>{daysToGate > 0 ? `${daysToGate} days` : "today"}</span></div>
          <p className="adm-muted" style={{ fontSize: "0.85rem" }}>Decision on {when(g.date)}. Proceed to The Lalit only if both lines are met; otherwise switch to the S0 fallback.</p>
          <p style={{ marginTop: 14 }}><b>{inr(signed)}</b> signed of {inr(g.signedTarget)} <span className="adm-muted">({inr(g.signedWithLevers)} with all levers)</span></p>
          <Bar value={signed} target={g.signedTarget} ok={signed >= g.signedTarget} />
          <p style={{ marginTop: 12 }}><b>{inr(cleared)}</b> cleared of {inr(g.clearedTarget)}</p>
          <Bar value={cleared} target={g.clearedTarget} ok={cleared >= g.clearedTarget} />
          <Link href="/admin/sponsorships" className="adm-link" style={{ fontSize: "0.85rem" }}>Manage sponsorships →</Link>
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>Pipeline by stage</h2><Link href="/admin/pipeline" className="adm-link">Board →</Link></div>
          <table className="con-table"><tbody>
            {byStage.map(({ s, n, v }) => (
              <tr key={s}><td><Link href={`/admin/leads?stage=${s}`}>{STAGE_LABEL[s]}</Link></td><td className="con-num">{n}</td><td className="con-num">{inr(v)}</td></tr>
            ))}
          </tbody></table>
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>Due today or overdue</h2></div>
          {(due.data ?? []).length === 0 ? <p className="adm-muted">Nothing overdue. Good.</p> : (
            <ul className="con-timeline">{(due.data ?? []).map((d) => (
              <li key={d.id}><time>{when(d.next_action_on)}</time><Link href={`/admin/leads/${d.id}`}>{d.title}</Link><br /><span className="adm-muted">{d.next_action}</span></li>
            ))}</ul>
          )}
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>Recent activity</h2></div>
          <ul className="con-timeline">{(recent.data ?? []).map((a) => (
            <li key={a.id} data-kind={a.kind}><time>{ago(a.created_at)} · {a.kind}</time>{a.lead_id ? <Link href={`/admin/leads/${a.lead_id}`}>{a.body}</Link> : a.body}</li>
          ))}</ul>
        </section>

        <section className="con-card">
          <div className="con-card-head"><h2>Candidates</h2><Link href="/admin/applications" className="adm-link">Review →</Link></div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {["received", "screening", "shortlisted", "selected", "not_selected"].map((s) => (
              <Link key={s} href={`/admin/applications?status=${s}`} style={{ textDecoration: "none" }}><Pill v={s} /> <b>{A.filter((a) => a.status === s).length}</b></Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
