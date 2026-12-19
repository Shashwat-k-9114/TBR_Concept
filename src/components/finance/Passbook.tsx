import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Banknote, Building, Clapperboard, CreditCard, Landmark, Megaphone, MonitorSmartphone, Plane, Printer, Scale, Trophy, Users, UtensilsCrossed, Wallet } from "lucide-react";

export type PassRow = { id: string; kind: string; occurred_on: string; category: string; description: string; counterparty: string | null; amount: number; method: string };

const ICON: Record<string, typeof Wallet> = {
  Venue: Building, "Production & shoot": Clapperboard, "Editing & post": Clapperboard, "Food & hospitality": UtensilsCrossed, Travel: Plane,
  "Printing & stationery": Printer, "Marketing & ads": Megaphone, "Software & tools": MonitorSmartphone, "Legal & compliance": Scale,
  "Salaries & stipends": Users, "Prizes & certificates": Trophy, "Bank charges": Landmark,
};
const METHOD: Record<string, string> = { upi: "UPI", bank: "Bank", card: "Card", cash: "Cash", cheque: "Cheque", other: "Other" };

function dayLabel(iso: string) {
  const today = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  const yest = new Date(Date.now() + 5.5 * 3600000 - 86400000).toISOString().slice(0, 10);
  if (iso === today) return "Today";
  if (iso === yest) return "Yesterday";
  return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

/** Paytm-style passbook: money grouped by day, a coloured glyph per category, + and − amounts. */
export function Passbook({ rows }: { rows: PassRow[] }) {
  const groups: [string, PassRow[]][] = [];
  for (const r of rows) {
    const k = r.occurred_on.slice(0, 10), last = groups[groups.length - 1];
    if (last && last[0] === k) last[1].push(r); else groups.push([k, [r]]);
  }
  return (
    <div className="fin-pass">
      {groups.map(([d, list]) => (
        <div key={d} className="fin-pass-day">
          <p className="fin-pass-date">{dayLabel(d)}</p>
          <ul>
            {list.map((r) => {
              const inflow = r.kind === "income" || r.kind === "capital";
              const Icon = inflow ? (r.kind === "capital" ? Banknote : ArrowDownLeft) : r.kind === "drawing" ? ArrowUpRight : ICON[r.category] ?? CreditCard;
              return (
                <li key={r.id}>
                  <span className="fin-pass-ico" data-in={inflow || undefined}><Icon size={17} /></span>
                  <span className="fin-pass-main"><b>{r.counterparty || r.description}</b><small>{r.category} · {METHOD[r.method] ?? r.method}</small></span>
                  <span className="fin-pass-amt c-mono" data-in={inflow || undefined}>{inflow ? "+" : "−"}₹{Math.round(r.amount).toLocaleString("en-IN")}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <Link href="/admin/finance/transactions" className="fin-pass-all">All transactions →</Link>
    </div>
  );
}
