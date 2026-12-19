/** Stripe-style treasury card: the cash position on a slab of animated light, with a 12-month line. Tilts toward the pointer (ConsoleFx, data-tilt). */
export function BalanceCard({ cash, series, labels, delta }: { cash: string; series: number[]; labels: string[]; delta: number | null }) {
  const W = 320, H = 70, min = Math.min(...series, 0), max = Math.max(...series, 1);
  const x = (i: number) => (series.length <= 1 ? 0 : (i / (series.length - 1)) * W);
  const y = (v: number) => H - 4 - ((v - min) / (max - min || 1)) * (H - 10);
  const d = series.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <section className="fin-card" data-tilt="9" aria-label="Cash position">
      <div className="fin-card-mesh" aria-hidden />
      <div className="fin-card-top">
        <span className="fin-chip" aria-hidden><i /><i /><i /></span>
        <span className="fin-card-brand">TBR <em className="c-serif">Treasury</em></span>
      </div>
      <p className="fin-card-k">Cash position</p>
      <p className="fin-card-v c-num" data-count>{cash}</p>
      {delta != null && Number.isFinite(delta) && <p className="fin-card-d" data-good={delta >= 0 ? "good" : "bad"}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta * 100).toFixed(1)}% this month</p>}
      <svg className="fin-card-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Cash at the end of each month, ${labels[0]} to ${labels[labels.length - 1]}`}>
        <defs><linearGradient id="fin-spark" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.45" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient></defs>
        <path d={`${d} L${W},${H} L0,${H} Z`} fill="url(#fin-spark)" className="ch-area" />
        <path d={d} fill="none" stroke="#fff" strokeWidth="2" pathLength={1} className="ch-line" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="fin-card-foot"><span className="c-mono">•••• OPERATING</span><span>{labels[0]} – {labels[labels.length - 1]}</span></div>
    </section>
  );
}
