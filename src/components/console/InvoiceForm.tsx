"use client";

import { istDate } from "@/lib/time";
import { useMemo, useState } from "react";
import { saveInvoice } from "@/lib/actions/finance";
import { itemsTotal, taxes, type Item } from "@/lib/finance";

type Org = { id: string; name: string; city: string | null };
type Lead = { id: string; title: string; org_id: string | null; name: string | null; email: string | null; value_inr: string; product: string | null };
const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(n);

export function InvoiceForm({ orgs, events, leads, preselectLead, preselectOrg, initial }: {
  preselectOrg?: string;
  orgs: Org[]; events: { id: string; title: string }[]; leads: Lead[]; preselectLead?: string;
  initial?: { id: string; items: Item[]; tax_mode: string; bill_to: Record<string, string | null>; org_id: string | null; lead_id: string | null; event_id: string | null; issued_on: string | null; due_on: string | null; notes: string | null };
}) {
  const pre = leads.find((l) => l.id === (initial?.lead_id ?? preselectLead));
  const [items, setItems] = useState<Item[]>(initial?.items ?? (pre ? [{ description: pre.product ?? pre.title, qty: 1, rate: Number(pre.value_inr) || 0 }] : [{ description: "", qty: 1, rate: 0 }]));
  const [mode, setMode] = useState(initial?.tax_mode ?? "none");
  const [bill, setBill] = useState<Record<string, string>>({ name: "", address: "", gstin: "", email: pre?.email ?? "", state: "", ...(!initial && !pre && preselectOrg ? { name: orgs.find((o) => o.id === preselectOrg)?.name ?? "" } : {}), ...(Object.fromEntries(Object.entries(initial?.bill_to ?? {}).map(([k, v]) => [k, v ?? ""]))) });
  const [orgId, setOrgId] = useState(initial?.org_id ?? pre?.org_id ?? preselectOrg ?? "");
  const sub = itemsTotal(items);
  const t = taxes(sub, mode);
  const total = sub + t.cgst + t.sgst + t.igst;
  const due = useMemo(() => istDate(15), []);
  const set = (i: number, k: keyof Item, v: string) => setItems(items.map((x, j) => (j === i ? { ...x, [k]: k === "description" ? v : Number(v) } : x)));

  return (
    <form action={saveInvoice.bind(null, initial?.id ?? null)} className="con-split">
      <div className="con-card con-form">
        <h2>Line items</h2>
        {items.map((it, i) => (
          <div key={i} className="con-form-row con-line" style={{ alignItems: "end", gridTemplateColumns: "minmax(0,3fr) 5rem 8rem 2rem" }}>
            <label className="con-field"><span>Description</span><input value={it.description} onChange={(e) => set(i, "description", e.target.value)} required={i === 0} /></label>
            <label className="con-field"><span>Qty</span><input type="number" min={0} step="any" value={it.qty} onChange={(e) => set(i, "qty", e.target.value)} /></label>
            <label className="con-field"><span>Rate ₹</span><input type="number" min={0} step="any" value={it.rate} onChange={(e) => set(i, "rate", e.target.value)} /></label>
            <button type="button" className="adm-icon-btn" aria-label="Remove line" onClick={() => setItems(items.filter((_, j) => j !== i))} disabled={items.length === 1}>×</button>
          </div>
        ))}
        <div><button type="button" className="adm-btn adm-btn-small" onClick={() => setItems([...items, { description: "", qty: 1, rate: 0 }])}>Add line</button></div>
        <input type="hidden" name="items" value={JSON.stringify(items)} />
        <label className="con-field"><span>GST</span>
          <select name="tax_mode" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="none">No GST (not registered yet)</option>
            <option value="cgst_sgst">CGST 9% + SGST 9% (client in the same state)</option>
            <option value="igst">IGST 18% (client in another state)</option>
          </select></label>
        <table className="con-table" style={{ marginTop: 6 }}><tbody>
          <tr><td>Subtotal</td><td className="con-num">{inr(sub)}</td></tr>
          {t.cgst > 0 && <tr><td>CGST 9%</td><td className="con-num">{inr(t.cgst)}</td></tr>}
          {t.sgst > 0 && <tr><td>SGST 9%</td><td className="con-num">{inr(t.sgst)}</td></tr>}
          {t.igst > 0 && <tr><td>IGST 18%</td><td className="con-num">{inr(t.igst)}</td></tr>}
          <tr><td><b>Total</b></td><td className="con-num"><b>{inr(total)}</b></td></tr>
        </tbody></table>
        <label className="con-field"><span>Notes on the invoice</span><textarea name="notes" rows={3} defaultValue={initial?.notes ?? "Thank you for partnering with The Believing Room."} /></label>
      </div>
      <div className="con-grid">
        <div className="con-card con-form">
          <h2>Bill to</h2>
          <label className="con-field"><span>From a CRM lead (optional)</span>
            <select name="lead_id" defaultValue={initial?.lead_id ?? preselectLead ?? ""} onChange={(e) => { const l = leads.find((x) => x.id === e.target.value); if (l) { setOrgId(l.org_id ?? ""); setBill((b) => ({ ...b, email: l.email ?? b.email, name: b.name || (orgs.find((o) => o.id === l.org_id)?.name ?? l.name ?? "") })); } }}>
              <option value="">–</option>{leads.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select></label>
          <label className="con-field"><span>Organisation</span>
            <select name="org_id" value={orgId} onChange={(e) => { setOrgId(e.target.value); const o = orgs.find((x) => x.id === e.target.value); if (o) setBill((b) => ({ ...b, name: o.name })); }}>
              <option value="">–</option>{orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select></label>
          {(["name", "address", "gstin", "state", "email"] as const).map((k) => (
            <label key={k} className="con-field"><span>{{ name: "Legal name", address: "Address", gstin: "Client GSTIN (optional)", state: "State", email: "Email for sending" }[k]}</span>
              {k === "address" ? <textarea name={`bill_${k}`} rows={2} value={bill[k]} onChange={(e) => setBill({ ...bill, [k]: e.target.value })} /> : <input name={`bill_${k}`} type={k === "email" ? "email" : "text"} value={bill[k]} onChange={(e) => setBill({ ...bill, [k]: e.target.value })} required={k === "name"} />}
            </label>
          ))}
        </div>
        <div className="con-card con-form">
          <div className="con-form-row">
            <label className="con-field"><span>Issued on</span><input type="date" name="issued_on" defaultValue={initial?.issued_on ?? new Date().toISOString().slice(0, 10)} /></label>
            <label className="con-field"><span>Due on</span><input type="date" name="due_on" defaultValue={initial?.due_on ?? due} /></label>
          </div>
          <label className="con-field"><span>Event (for event P&amp;L)</span><select name="event_id" defaultValue={initial?.event_id ?? ""}><option value="">–</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label>
          <button className="adm-btn adm-btn-primary" type="submit">{initial ? "Save invoice" : "Create invoice"}</button>
        </div>
      </div>
    </form>
  );
}
