"use client";

import { useState } from "react";
import { compact } from "@/lib/analytics/format";

type Row = { label: string; income: number; expense: number };

/** Money in and out by month: paired bars on a zero baseline, net shown in the tooltip and the table. Crisp 2D for reading; depth comes from light. */
export function FlowChart({ rows }: { rows: Row[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 240, L = 46, B = 26, T = 10;
  const peak = Math.max(1, ...rows.flatMap((r) => [r.income, r.expense]));
  // Round tick steps (1, 2, 2.5, 5 × 10ⁿ) so the axis reads 0, 1L, 2L… rather than 1.3L, 3.8L.
  const step = (() => { const raw = peak / 4, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; })();
  const ticksN = Math.max(1, Math.ceil(peak / step)), nice = step * ticksN;
  const slot = (W - L) / rows.length, bw = Math.min(18, slot * 0.28);
  const y = (v: number) => T + (1 - v / nice) * (H - T - B);
  const fmt = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
  const h = hover == null ? null : rows[hover];
  return (
    <div className="fin-flow">
      <div className="ch-plot" style={{ position: "relative" }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Income and expenses by month" onPointerLeave={(e) => { if (e.pointerType === "mouse") setHover(null); }}>
          <defs>
            <linearGradient id="fin-in" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#6ee7b7" /><stop offset="1" stopColor="#059669" stopOpacity="0.55" /></linearGradient>
            <linearGradient id="fin-out" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#d97706" stopOpacity="0.55" /></linearGradient>
          </defs>
          {Array.from({ length: ticksN + 1 }, (_, k) => step * k).map((v) => <g key={v}><line x1={L} x2={W} y1={y(v)} y2={y(v)} className="ch-grid" /><text x={L - 8} y={y(v) + 4} className="ch-axis" textAnchor="end">{compact(v)}</text></g>)}
          {rows.map((r, i) => {
            const cx = L + slot * i + slot / 2;
            return (
              <g key={r.label} className="fin-flow-g" data-on={hover === i || undefined} style={{ animationDelay: `${i * 40}ms` }}
                onPointerMove={() => setHover(i)} onPointerDown={() => setHover(i)} tabIndex={0} onFocus={() => setHover(i)} aria-label={`${r.label}: in ${fmt(r.income)}, out ${fmt(r.expense)}`}>
                <rect x={L + slot * i} y={T} width={slot} height={H - T - B} fill="transparent" />
                {hover === i && <rect x={L + slot * i + 2} y={T} width={slot - 4} height={H - T - B} rx="8" className="fin-flow-hl" />}
                <rect x={cx - bw - 1.5} y={y(r.income)} width={bw} height={Math.max(0, H - B - y(r.income))} rx="4" fill="url(#fin-in)" className="fin-bar" />
                <rect x={cx + 1.5} y={y(r.expense)} width={bw} height={Math.max(0, H - B - y(r.expense))} rx="4" fill="url(#fin-out)" className="fin-bar" />
                <text x={cx} y={H - 8} className="ch-axis" textAnchor="middle">{r.label}</text>
              </g>
            );
          })}
        </svg>
        {h && (
          <div className="ch-tip fin-flow-tip" style={{ left: `${((L + slot * hover! + slot / 2) / W) * 100}%`, transform: `translateX(${hover! > rows.length * 0.6 ? "-105%" : "10px"})` }} role="status">
            <b>{h.label}</b>
            <div><i style={{ background: "#34d399" }} />In <span className="c-mono">{fmt(h.income)}</span></div>
            <div><i style={{ background: "#fbbf24" }} />Out <span className="c-mono">{fmt(h.expense)}</span></div>
            <div className="fin-flow-net" data-good={h.income - h.expense >= 0 ? "good" : "bad"}>Net <span className="c-mono">{fmt(h.income - h.expense)}</span></div>
          </div>
        )}
      </div>
      <div className="ch-legend"><span><i style={{ background: "#34d399" }} />Money in</span><span><i style={{ background: "#fbbf24" }} />Money out</span></div>
      <details className="ch-table"><summary>See as a table</summary>
        <table className="con-table"><thead><tr><th>Month</th><th className="con-num">In</th><th className="con-num">Out</th><th className="con-num">Net</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.label}><td>{r.label}</td><td className="con-num">{fmt(r.income)}</td><td className="con-num">{fmt(r.expense)}</td><td className="con-num">{fmt(r.income - r.expense)}</td></tr>)}</tbody></table>
      </details>
    </div>
  );
}
