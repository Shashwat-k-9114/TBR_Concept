"use client";

import { useState } from "react";

/** Weekday × time grid on one sequential blue ramp. Each cell is its own hover/focus target. */
export function Heatmap({ rows, cols, values, unit = "", title, note }: { rows: string[]; cols: string[]; values: number[][]; unit?: string; title: string; note?: string }) {
  const max = Math.max(0, ...values.flat());
  const [tip, setTip] = useState<string | null>(null);
  const RAMP = ["#1d1622", "#0e3d7e", "#1757ac", "#2370cd", "#338ced", "#6aabf1", "#9dc8f7"];
  const shade = (v: number) => (v <= 0 || !max ? "var(--adm-surface-2)" : RAMP[Math.min(RAMP.length - 1, 1 + Math.floor((v / max) * (RAMP.length - 1.001)))]);
  return (
    <figure className="ch">
      <div className="hm" style={{ gridTemplateColumns: `3rem repeat(${cols.length}, minmax(0, 1fr))` }} role="table" aria-label={title}>
        <span />
        {cols.map((c) => <span key={c} className="hm-col" role="columnheader">{c}</span>)}
        {rows.map((r, i) => (
          <div key={r} role="row" style={{ display: "contents" }}>
            <span className="hm-row" role="rowheader">{r}</span>
            {cols.map((c, j) => {
              const v = values[i]?.[j] ?? 0, label = `${r} ${c}: ${v ? `${v.toLocaleString("en-IN")}${unit}` : "no data"}`;
              return <span key={c} role="cell" tabIndex={0} aria-label={label} className="hm-cell" style={{ background: shade(v) }}
                onPointerEnter={() => setTip(label)} onPointerLeave={() => setTip(null)} onFocus={() => setTip(label)} onBlur={() => setTip(null)} />;
            })}
          </div>
        ))}
      </div>
      <figcaption className="hm-foot"><span>{tip ?? note ?? "Darker = more. Hover or tap a cell for the number."}</span>
        <span className="hm-scale" aria-hidden><small>less</small>{RAMP.slice(1).map((c) => <i key={c} style={{ background: c }} />)}<small>more</small></span></figcaption>
    </figure>
  );
}
