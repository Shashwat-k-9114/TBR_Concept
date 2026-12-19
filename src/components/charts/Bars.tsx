import Link from "next/link";

export type BarRow = { label: string; value: number; sub?: string; href?: string; title?: string };

/** Ranked list with a thin magnitude bar behind each row; the number is always printed, so nothing needs a hover. */
export function Bars({ rows, format = (n: number) => n.toLocaleString("en-IN"), empty = "Nothing yet.", max: cap }: { rows: BarRow[]; format?: (n: number) => string; empty?: string; max?: number }) {
  if (!rows.length) return <p className="adm-muted" style={{ fontSize: "0.85rem" }}>{empty}</p>;
  const max = cap ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="bars">
      {rows.map((r) => {
        const inner = (<><span className="bars-fill" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} /><span className="bars-label" title={r.title ?? r.label}>{r.label}{r.sub && <small>{r.sub}</small>}</span><b>{format(r.value)}</b></>);
        return <li key={r.label}>{r.href ? <Link href={r.href}>{inner}</Link> : <div>{inner}</div>}</li>;
      })}
    </ul>
  );
}

/** A headline number with its change against the previous period. `good` says which direction is good news. */
export function Stat({ label, value, prev, format = (n: number) => n.toLocaleString("en-IN"), good = "up", hint }: { label: string; value: number | null; prev?: number | null; format?: (n: number) => string; good?: "up" | "down"; hint?: string }) {
  const diff = value !== null && prev ? (value - prev) / prev : null;
  const tone = diff === null || Math.abs(diff) < 0.01 ? "flat" : (diff > 0) === (good === "up") ? "good" : "bad";
  return (
    <div className="stat" title={hint}>
      <small>{label}</small>
      <b>{value === null ? "–" : format(value)}</b>
      {diff !== null && <span data-tone={tone}>{diff > 0 ? "▲" : diff < 0 ? "▼" : "•"} {Math.abs(Math.round(diff * 100))}%<em> vs previous</em></span>}
      {diff === null && hint && <span data-tone="flat">{hint}</span>}
    </div>
  );
}
