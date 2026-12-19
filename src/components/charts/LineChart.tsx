"use client";
import { compact } from "@/lib/analytics/format";

import { useId, useRef, useState } from "react";

export type Series = { name: string; color?: string; values: (number | null)[] };

const nice = (max: number) => {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max)), m = max / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
};

/** Time-series line chart: 2px lines, recessive grid, crosshair + one tooltip listing every series, keyboard-reachable, table view below. */
export function LineChart({ labels, series, height = 200, format = compact, title, fromZero = true }: { labels: string[]; series: Series[]; height?: number; format?: (n: number) => string; title: string; fromZero?: boolean }) {
  const W = 640, H = height, L = 48, R = series.length > 1 && series.length <= 4 ? 78 : 14, T = 12, B = 24;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const whole = all.every((v) => Number.isInteger(v)), peak = Math.max(1, ...all), low = all.length ? Math.min(...all) : 0;
  // Four even steps of a round size (1, 2, 2.5, 5 × 10ⁿ). Whole-number counts never get fractional ticks.
  // Totals like followers can start above zero so a 5% change is visible; counts per day always start at zero.
  const base0 = fromZero || low <= 0 ? 0 : low;
  let step = Math.max(whole ? 1 : 0, nice((peak - base0) / 4 || 1));
  const bottom = fromZero ? 0 : Math.floor(base0 / step) * step;
  if (bottom + step * 4 < peak) step = nice((peak - bottom) / 3.9);
  const n = bottom + step * 3 >= peak ? 3 : 4, top = bottom + step * n;
  const x = (i: number) => L + (labels.length <= 1 ? 0 : (i * (W - L - R)) / (labels.length - 1));
  const y = (v: number) => T + (1 - (v - bottom) / (top - bottom)) * (H - T - B);
  const [hover, setHover] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const id = useId();
  const gid = `g${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const pick = (clientX: number) => {
    const r = svg.current!.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(labels.length - 1, Math.round(((px - L) / (W - L - R)) * (labels.length - 1)))));
  };
  const ticks = Array.from({ length: n + 1 }, (_, k) => bottom + step * k);
  // If the short form repeats (1.4k, 1.4k), print the full numbers instead.
  const tickText = (() => { const t = ticks.map(format); return new Set(t).size < t.length ? ticks.map((v) => Math.round(v).toLocaleString("en-IN")) : t; })();
  const every = Math.max(1, Math.ceil(labels.length / 6));
  const empty = all.length === 0;
  return (
    <figure className="ch">
      <div className="ch-plot">
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}${empty ? ": no data yet" : ""}`} tabIndex={empty ? -1 : 0}
          onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={(e) => { if (e.pointerType === "mouse") setHover(null); }}
          onKeyDown={(e) => { if (e.key === "ArrowRight") setHover((h) => Math.min(labels.length - 1, (h ?? -1) + 1)); if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? labels.length) - 1)); }}
          onBlur={() => setHover(null)}>
          {ticks.map((t, ti) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="ch-grid" /><text x={L - 6} y={y(t) + 4} className="ch-axis" textAnchor="end">{tickText[ti]}</text></g>)}
          {labels.map((l, i) => (i % every === 0 || i === labels.length - 1) && <text key={l + i} x={x(i)} y={H - 6} className="ch-axis" textAnchor={i === 0 ? "start" : i === labels.length - 1 ? "end" : "middle"}>{l}</text>)}
          <defs>{series.map((s, si) => <linearGradient key={s.name} id={`${gid}-a${si}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={s.color ?? "var(--ch-1)"} stopOpacity="0.32" /><stop offset="1" stopColor={s.color ?? "var(--ch-1)"} stopOpacity="0" /></linearGradient>)}</defs>
          {series.map((s, si) => {
            let d = "", pen = false;
            s.values.forEach((v, i) => { if (v === null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; });
            const lastI = s.values.map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0).pop();
            return (
              <g key={s.name}>
                {series.length <= 2 && s.values.length > 1 && s.values.every((v) => v !== null) && (
                  <path d={`${d} L${x(s.values.length - 1).toFixed(1)},${y(bottom).toFixed(1)} L${x(0).toFixed(1)},${y(bottom).toFixed(1)} Z`} fill={`url(#${gid}-a${si})`} className="ch-area" />
                )}
                <path d={d} fill="none" stroke={s.color ?? "var(--ch-1)"} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="ch-line" style={{ ["--glow" as string]: `color-mix(in srgb, ${s.color ?? "var(--ch-1)"} 55%, transparent)` }} />
                {s.values.length === 1 && s.values[0] !== null && <circle cx={x(0)} cy={y(s.values[0]!)} r={4} fill={s.color ?? "var(--ch-1)"} />}
                {R > 14 && lastI !== undefined && <text x={x(lastI) + 6} y={y(s.values[lastI]!) + 4} className="ch-label">{s.name}</text>}
              </g>
            );
          })}
          {hover !== null && !empty && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="ch-cross" />
              {series.map((s) => s.values[hover] !== null && <circle key={s.name} cx={x(hover)} cy={y(s.values[hover]!)} r={4} fill={s.color ?? "var(--ch-1)"} className="ch-dot" />)}
            </g>
          )}
        </svg>
        {hover !== null && !empty && (
          <div className="ch-tip" style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${x(hover) > W * 0.6 ? "-105%" : "8px"})` }} role="status">
            <small>{labels[hover]}</small>
            {series.map((s) => <div key={s.name}><i style={{ background: s.color ?? "var(--ch-1)" }} /><b>{s.values[hover] === null ? "–" : format(s.values[hover]!)}</b>{series.length > 1 && <span>{s.name}</span>}</div>)}
          </div>
        )}
        {empty && <p className="ch-empty">No data for this period yet.</p>}
      </div>
      {series.length > 1 && <figcaption className="ch-legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color ?? "var(--ch-1)" }} />{s.name}</span>)}</figcaption>}
      {!empty && (
        <details className="ch-table">
          <summary>See as a table</summary>
          <table aria-describedby={id}><thead><tr><th>Date</th>{series.map((s) => <th key={s.name}>{s.name}</th>)}</tr></thead>
            <tbody>{labels.map((l, i) => <tr key={l + i}><td>{l}</td>{series.map((s) => <td key={s.name}>{s.values[i] === null ? "–" : s.values[i]!.toLocaleString("en-IN")}</td>)}</tr>)}</tbody></table>
          <span id={id} hidden>{title}</span>
        </details>
      )}
    </figure>
  );
}
