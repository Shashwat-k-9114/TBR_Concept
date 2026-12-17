/** Paired monthly bars (income vs expense) as plain SVG: crisp on phones, no chart library to download. */
export function MonthBars({ data }: { data: { label: string; a: number; b: number }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  const W = 640, H = 200, pad = 26, slot = (W - pad) / Math.max(1, data.length), bw = Math.min(16, slot / 3);
  const fmt = (n: number) => (n >= 1e5 ? `${(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(Math.round(n)));
  return (
    <svg viewBox={`0 0 ${W} ${H + 24}`} width="100%" role="img" aria-label="Income and expenses by month">
      {[0.25, 0.5, 0.75, 1].map((t) => (
        <g key={t}><line x1={pad} x2={W} y1={H - H * t} y2={H - H * t} stroke="var(--line)" strokeDasharray="2 4" /><text x={0} y={H - H * t + 4} fontSize="9" fill="var(--fg-faint)">{fmt(max * t)}</text></g>
      ))}
      {data.map((d, i) => {
        const x = pad + i * slot + slot / 2;
        const ha = (d.a / max) * H, hb = (d.b / max) * H;
        return (
          <g key={d.label}>
            <rect x={x - bw - 1} y={H - ha} width={bw} height={ha} rx="3" fill="var(--adm-ok)"><title>{`${d.label} income ₹${Math.round(d.a).toLocaleString("en-IN")}`}</title></rect>
            <rect x={x + 1} y={H - hb} width={bw} height={hb} rx="3" fill="var(--accent)"><title>{`${d.label} expenses ₹${Math.round(d.b).toLocaleString("en-IN")}`}</title></rect>
            <text x={x} y={H + 16} fontSize="10" textAnchor="middle" fill="var(--fg-faint)">{d.label}</text>
          </g>
        );
      })}
    </svg>
  );
}
