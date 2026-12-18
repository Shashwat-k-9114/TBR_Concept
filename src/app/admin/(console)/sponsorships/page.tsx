import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { addSponsorship, addTier, updateSponsorship } from "@/lib/actions/events";
import { Field, Head, Kpi, Pill, inr } from "@/components/console/ui";
import { Submit } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function Sponsorships() {
  await requireStaff();
  const [tiers, D, orgs, events] = await Promise.all([
    q<{ id: string; name: string; price_inr: string; units: number; summit_share: string; event_title: string | null }>("select t.id, t.name, t.price_inr, t.units, t.summit_share, e.title as event_title from sponsor_tiers t left join events e on e.id = t.event_id order by t.sort, t.name"),
    q<{ id: string; tier_id: string; status: string; amount_inr: string; cleared_inr: string; signed_on: string | null; tier: string; org: string | null }>(
      "select s.id, s.tier_id, s.status, s.amount_inr, s.cleared_inr, s.signed_on, t.name as tier, o.name as org from sponsorships s join sponsor_tiers t on t.id = s.tier_id left join organisations o on o.id = s.org_id order by s.created_at desc"),
    q<{ id: string; name: string }>("select id, name from organisations order by name limit 2000"),
    q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last"),
  ]);
  const live = D.filter((d) => d.status !== "cancelled");
  const signed = live.filter((d) => ["signed", "advance_cleared", "paid"].includes(d.status)).reduce((a, d) => a + Number(d.amount_inr), 0);
  const sold = (tierId: string) => live.filter((d) => d.tier_id === tierId && d.status !== "proposed").length;
  return (
    <>
      <Head help="sponsors" title="Sponsorships" lede="The rate card, units sold and every deal. Signed and cleared amounts feed the Gate 2 tracker on the dashboard. Amounts exclude GST." />
      <div className="con-kpis">
        <Kpi label="Proposed" value={inr(live.filter((d) => d.status === "proposed").reduce((a, d) => a + Number(d.amount_inr), 0))} />
        <Kpi label="Verbal" value={inr(live.filter((d) => d.status === "verbal").reduce((a, d) => a + Number(d.amount_inr), 0))} />
        <Kpi label="Signed" value={inr(signed)} />
        <Kpi label="Cleared" value={inr(live.reduce((a, d) => a + Number(d.cleared_inr), 0))} />
      </div>
      <section className="con-card" style={{ marginBottom: 16 }}>
        <h2>Deals</h2>
        <div className="con-grid">
          {D.map((d) => (
            <form key={d.id} action={updateSponsorship.bind(null, d.id)} className="con-form-row" style={{ alignItems: "end", borderBottom: "1px solid var(--line)", paddingBottom: 12 }}>
              <div><b>{d.org ?? "Unassigned"}</b><br /><small className="adm-muted">{d.tier}</small> <Pill v={d.status} /></div>
              <Field label="Status"><select name="status" defaultValue={d.status}><option>proposed</option><option>verbal</option><option>signed</option><option value="advance_cleared">advance cleared</option><option>paid</option><option>cancelled</option></select></Field>
              <Field label="Amount ₹"><input name="amount_inr" defaultValue={String(d.amount_inr)} inputMode="numeric" /></Field>
              <Field label="Cleared ₹"><input name="cleared_inr" defaultValue={String(d.cleared_inr)} inputMode="numeric" /></Field>
              <Field label="Signed on"><input name="signed_on" type="date" defaultValue={d.signed_on ?? ""} /></Field>
              <div><Submit kind="default" small>Save</Submit></div>
            </form>
          ))}
          {D.length === 0 && <p className="adm-muted">No deals yet. Add one below.</p>}
        </div>
      </section>
      <div className="con-grid con-grid-2">
        <section className="con-card"><h2>Rate card</h2>
          <table className="con-table"><thead><tr><th>Tier</th><th className="con-num">Price</th><th className="con-num">Sold</th></tr></thead>
            <tbody>{tiers.map((t) => <tr key={t.id}><td><b>{t.name}</b><br /><small className="adm-muted">{t.event_title}{Number(t.summit_share) < 1 ? ` · ${Number(t.summit_share) * 100}% counts to the summit` : ""}</small></td><td className="con-num">{inr(t.price_inr)}</td><td className="con-num">{sold(t.id)} / {t.units}</td></tr>)}</tbody>
          </table>
        </section>
        <div className="con-grid">
          <form action={addSponsorship} className="con-card con-form">
            <h2>Add deal</h2>
            <Field label="Tier"><select name="tier_id" required>{tiers.map((t) => <option key={t.id} value={t.id}>{t.name} · {inr(t.price_inr)}</option>)}</select></Field>
            <Field label="Organisation"><select name="org_id"><option value="">–</option>{orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
            <div className="con-form-row"><Field label="Status"><select name="status"><option>proposed</option><option>verbal</option><option>signed</option><option value="advance_cleared">advance cleared</option></select></Field><Field label="Amount ₹" hint="Blank = tier price × summit share"><input name="amount_inr" inputMode="numeric" /></Field></div>
            <div><Submit pendingText="Adding…" doneText="Added ✓">Add deal</Submit></div>
          </form>
          <form action={addTier} className="con-card con-form">
            <h2>Add tier</h2>
            <Field label="Event"><select name="event_id">{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></Field>
            <div className="con-form-row"><Field label="Name"><input name="name" required /></Field><Field label="Price ₹"><input name="price_inr" inputMode="numeric" required /></Field><Field label="Units"><input name="units" type="number" defaultValue={1} /></Field></div>
            <Field label="Benefits"><input name="benefits" /></Field>
            <div><Submit kind="default" pendingText="Adding…" doneText="Added ✓">Add tier</Submit></div>
          </form>
        </div>
      </div>
    </>
  );
}
