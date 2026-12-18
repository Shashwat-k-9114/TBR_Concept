import { itemsTotal, rupeesInWords, taxes, type Item } from "@/lib/finance";

export type InvoiceData = {
  number: string; status: string; issued_on: string | null; due_on: string | null; items: Item[]; tax_mode: string; gst_rate: string | number;
  bill_to: { name?: string | null; address?: string | null; gstin?: string | null; state?: string | null; email?: string | null }; notes: string | null; paid_inr: string | number;
};
export type Company = { legal_name?: string; address?: string; gstin?: string; pan?: string; state?: string; bank?: string; upi?: string };

const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(n);
const d = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "–");

/** The invoice as a printable A4 sheet. Self-contained styles so it prints the same from the console or the public link. */
export function InvoiceSheet({ inv, co }: { inv: InvoiceData; co: Company }) {
  const sub = itemsTotal(inv.items);
  const t = taxes(sub, inv.tax_mode, Number(inv.gst_rate) || 0.18);
  const total = sub + t.cgst + t.sgst + t.igst;
  const due = Math.max(0, total - Number(inv.paid_inr));
  const title = inv.tax_mode === "none" ? "Invoice" : "Tax Invoice";
  return (
    <article className="inv">
      <style>{`
        .inv{background:#fffdf8;color:#1d1424;max-width:820px;margin:0 auto;padding:44px 48px;font:14px/1.5 Helvetica,Arial,sans-serif;border-radius:14px;box-shadow:0 30px 60px -30px rgba(0,0,0,.6)}
        .inv h1{font:400 30px/1.1 Georgia,serif;margin:0;color:#2b1450}.inv .muted{color:#6b5d74}.inv .gold{color:#a98a4f}
        .inv table{width:100%;border-collapse:collapse}.inv th{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#6b5d74;text-align:left;border-bottom:2px solid #2b1450;padding:8px 6px}
        .inv td{padding:9px 6px;border-bottom:1px solid #e9e1d4;vertical-align:top}.inv .r{text-align:right;white-space:nowrap}
        .inv .grid{display:grid;grid-template-columns:1fr 1fr;gap:24px}.inv .tot td{border:0;padding:4px 6px}
        .inv .stamp{display:inline-block;border:2px solid #1f8a4c;color:#1f8a4c;padding:2px 10px;border-radius:6px;font-weight:700;letter-spacing:.12em;transform:rotate(-4deg)}
        @media (max-width:640px){.inv{padding:22px 16px;font-size:13px;border-radius:10px}.inv .grid{grid-template-columns:1fr}.inv .tbl{overflow-x:auto;margin:0 -4px}.inv h1{font-size:24px}}
        @media print{body{background:#fff!important}.inv{box-shadow:none;border-radius:0;max-width:none;padding:0}.no-print{display:none!important}@page{size:A4;margin:16mm}}
      `}</style>
      <header style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 16, alignItems: "flex-start", borderBottom: "1px solid #e9e1d4", paddingBottom: 18 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <img src="/brand/show-emblem-192.webp" width={56} height={56} alt="" style={{ borderRadius: "50%" }} />
          <div><b style={{ fontSize: 16 }}>{co.legal_name || "The Believing Room"}</b><div className="muted" style={{ fontSize: 12, whiteSpace: "pre-line" }}>{co.address}</div>
            <div className="muted" style={{ fontSize: 12 }}>{[co.gstin && `GSTIN ${co.gstin}`, co.pan && `PAN ${co.pan}`].filter(Boolean).join(" · ")}</div></div>
        </div>
        <div style={{ textAlign: "right" }}><h1>{title}</h1><div className="gold" style={{ fontWeight: 600 }}>{inv.number}</div>
          {inv.status === "paid" && <div className="stamp" style={{ marginTop: 8 }}>PAID</div>}{inv.status === "void" && <div className="stamp" style={{ marginTop: 8, color: "#b3261e", borderColor: "#b3261e" }}>VOID</div>}</div>
      </header>
      <section className="grid" style={{ margin: "20px 0" }}>
        <div><div className="muted" style={{ fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase" }}>Billed to</div>
          <b>{inv.bill_to.name}</b><div style={{ whiteSpace: "pre-line" }}>{inv.bill_to.address}</div>
          <div className="muted">{[inv.bill_to.state, inv.bill_to.gstin && `GSTIN ${inv.bill_to.gstin}`].filter(Boolean).join(" · ")}</div></div>
        <div style={{ textAlign: "right" }}><div><span className="muted">Issued</span> {d(inv.issued_on)}</div><div><span className="muted">Due</span> {d(inv.due_on)}</div>
          {co.state && <div><span className="muted">Place of supply</span> {inv.tax_mode === "igst" ? inv.bill_to.state || "–" : co.state}</div>}</div>
      </section>
      <div className="tbl"><table>
        <thead><tr><th>#</th><th>Description</th><th className="r">Qty</th><th className="r">Rate</th><th className="r">Amount</th></tr></thead>
        <tbody>{inv.items.map((it, i) => <tr key={i}><td>{i + 1}</td><td>{it.description}</td><td className="r">{it.qty}</td><td className="r">{inr(it.rate)}</td><td className="r">{inr(it.qty * it.rate)}</td></tr>)}</tbody>
      </table></div>
      <section className="grid" style={{ marginTop: 18 }}>
        <div className="muted" style={{ fontSize: 12 }}>
          <div><b style={{ color: "#1d1424" }}>Amount in words:</b> {rupeesInWords(total)}</div>
          {(co.bank || co.upi) && <div style={{ marginTop: 10, whiteSpace: "pre-line" }}><b style={{ color: "#1d1424" }}>Pay to</b>{"\n"}{co.bank}{co.upi ? `\nUPI: ${co.upi}` : ""}</div>}
          {inv.notes && <p style={{ marginTop: 10 }}>{inv.notes}</p>}
        </div>
        <table className="tot"><tbody>
          <tr><td>Subtotal</td><td className="r">{inr(sub)}</td></tr>
          {t.cgst > 0 && <tr><td>CGST 9%</td><td className="r">{inr(t.cgst)}</td></tr>}
          {t.sgst > 0 && <tr><td>SGST 9%</td><td className="r">{inr(t.sgst)}</td></tr>}
          {t.igst > 0 && <tr><td>IGST 18%</td><td className="r">{inr(t.igst)}</td></tr>}
          <tr><td style={{ borderTop: "2px solid #2b1450", paddingTop: 8 }}><b>Total</b></td><td className="r" style={{ borderTop: "2px solid #2b1450", paddingTop: 8 }}><b>{inr(total)}</b></td></tr>
          {Number(inv.paid_inr) > 0 && <><tr><td className="muted">Paid</td><td className="r muted">{inr(Number(inv.paid_inr))}</td></tr><tr><td><b>Balance due</b></td><td className="r"><b>{inr(due)}</b></td></tr></>}
        </tbody></table>
      </section>
      <footer className="muted" style={{ marginTop: 30, borderTop: "1px solid #e9e1d4", paddingTop: 12, fontSize: 11, textAlign: "center" }}>
        The Believing Room · Where Opportunity Meets Belief · thebelievingroom.com · connect@thebelievingroom.com<br />This is a computer-generated invoice.
      </footer>
    </article>
  );
}
