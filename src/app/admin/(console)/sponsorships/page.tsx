import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";
import { addSponsorship, addTier, updateSponsorship } from "@/lib/actions/events";
import { Field, Head, Kpi, Pill, inr } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function Sponsorships() {
  await requireStaff();
  const sb = await serverClient();
  const [{ data: tiers }, { data: deals }, { data: orgs }, { data: events }] = await Promise.all([
    sb.from("sponsor_tiers").select("*, events(title)").order("sort"),
    sb.from("sponsorships").select("*, sponsor_tiers(name,units), organisations(name)").order("created_at", { ascending: false }),
    sb.from("organisations").select("id,name").order("name").limit(2000),
    sb.from("events").select("id,title").order("starts_at", { ascending: false }),
  ]);
  const D = deals ?? [];
  const live = D.filter((d) => d.status !== "cancelled");
  const signed = live.filter((d) => ["signed", "advance_cleared", "paid"].includes(d.status)).reduce((a, d) => a + Number(d.amount_inr), 0);
  const sold = (tierId: string) => live.filter((d) => d.tier_id === tierId && d.status !== "proposed").length;
  return (
    <>
      <Head title="Sponsorships" lede="The rate card, units sold and every deal. Signed and cleared amounts feed the Gate 2 tracker on the dashboard. Amounts exclude GST." />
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
              <div><b>{(d.organisations as { name: string } | null)?.name ?? "Unassigned"}</b><br /><small className="adm-muted">{(d.sponsor_tiers as { name: string }).name}</small> <Pill v={d.status} /></div>
              <Field label="Status"><select name="status" defaultValue={d.status}><option>proposed</option><option>verbal</option><option>signed</option><option value="advance_cleared">advance cleared</option><option>paid</option><option>cancelled</option></select></Field>
              <Field label="Amount ₹"><input name="amount_inr" defaultValue={String(d.amount_inr)} inputMode="numeric" /></Field>
              <Field label="Cleared ₹"><input name="cleared_inr" defaultValue={String(d.cleared_inr)} inputMode="numeric" /></Field>
              <Field label="Signed on"><input name="signed_on" type="date" defaultValue={d.signed_on ?? ""} /></Field>
              <div><button className="adm-btn adm-btn-small">Save</button></div>
            </form>
          ))}
          {D.length === 0 && <p className="adm-muted">No deals yet. Add one below.</p>}
        </div>
      </section>
      <div className="con-grid con-grid-2">
        <section className="con-card"><h2>Rate card</h2>
          <table className="con-table"><thead><tr><th>Tier</th><th className="con-num">Price</th><th className="con-num">Sold</th></tr></thead>
            <tbody>{(tiers ?? []).map((t) => <tr key={t.id}><td><b>{t.name}</b><br /><small className="adm-muted">{(t.events as { title: string } | null)?.title}{Number(t.summit_share) < 1 ? ` · ${Number(t.summit_share) * 100}% counts to the summit` : ""}</small></td><td className="con-num">{inr(t.price_inr)}</td><td className="con-num">{sold(t.id)} / {t.units}</td></tr>)}</tbody>
          </table>
        </section>
        <div className="con-grid">
          <form action={addSponsorship} className="con-card con-form">
            <h2>Add deal</h2>
            <Field label="Tier"><select name="tier_id" required>{(tiers ?? []).map((t) => <option key={t.id} value={t.id}>{t.name} · {inr(t.price_inr)}</option>)}</select></Field>
            <Field label="Organisation"><select name="org_id"><option value="">–</option>{(orgs ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
            <div className="con-form-row"><Field label="Status"><select name="status"><option>proposed</option><option>verbal</option><option>signed</option><option value="advance_cleared">advance cleared</option></select></Field><Field label="Amount ₹" hint="Blank = tier price × summit share"><input name="amount_inr" inputMode="numeric" /></Field></div>
            <div><button className="adm-btn adm-btn-primary">Add deal</button></div>
          </form>
          <form action={addTier} className="con-card con-form">
            <h2>Add tier</h2>
            <Field label="Event"><select name="event_id">{(events ?? []).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></Field>
            <div className="con-form-row"><Field label="Name"><input name="name" required /></Field><Field label="Price ₹"><input name="price_inr" inputMode="numeric" required /></Field><Field label="Units"><input name="units" type="number" defaultValue={1} /></Field></div>
            <Field label="Benefits"><input name="benefits" /></Field>
            <div><button className="adm-btn">Add tier</button></div>
          </form>
        </div>
      </div>
    </>
  );
}
