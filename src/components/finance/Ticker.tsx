/** Bloomberg-style ticker tape: the company's key figures scrolling past, each with its move. Duplicated once so the loop is seamless. */
export type Tick = { label: string; value: string; move?: number | null; good?: "up" | "down" };

export function Ticker({ items }: { items: Tick[] }) {
  const row = (hidden: boolean) => (
    <ul className="fin-tick-row" aria-hidden={hidden || undefined}>
      {items.map((t) => {
        const dir = t.move == null || !Number.isFinite(t.move) || t.move === 0 ? "flat" : t.move > 0 ? "up" : "down";
        const good = dir === "flat" ? "flat" : (dir === "up") === ((t.good ?? "up") === "up") ? "good" : "bad";
        return (
          <li key={t.label}>
            <span className="fin-tick-k">{t.label}</span>
            <b className="c-mono">{t.value}</b>
            {dir !== "flat" && <span className="fin-tick-mv c-mono" data-good={good}>{dir === "up" ? "▲" : "▼"} {Math.abs(t.move! * 100).toFixed(1)}%</span>}
          </li>
        );
      })}
    </ul>
  );
  return <div className="fin-tick" role="region" aria-label="Key figures">{row(false)}{row(true)}</div>;
}
