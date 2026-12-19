import Link from "next/link";

const TABS = [["", "Overview", true], ["/website", "Website", true], ["/social", "Social", false], ["/links", "Tracked links", false]] as const;

export function AnalyticsNav({ current, days, team }: { current: string; days?: number; team: boolean }) {
  return (
    <div className="con-filters" style={{ justifyContent: "space-between", marginBottom: 14 }}>
      <nav className="con-tabs" aria-label="Analytics" style={{ margin: 0 }}>
        {TABS.filter(([, , t]) => team || !t).map(([p, l]) => <Link key={p} href={`/admin/analytics${p}${days ? `?days=${days}` : ""}`} aria-current={current === p ? "page" : undefined}>{l}</Link>)}
      </nav>
      {days && current !== "/links" && (
        <nav className="range" aria-label="Period">
          {[7, 30, 90].map((d) => <Link key={d} href={`/admin/analytics${current}?days=${d}`} aria-current={days === d ? "page" : undefined}>{d} days</Link>)}
        </nav>
      )}
    </div>
  );
}

export const daysParam = (v?: string) => ([7, 30, 90].includes(Number(v)) ? Number(v) : 30);
export const dur = (ms: number) => (ms < 60000 ? `${Math.round(ms / 1000)}s` : `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`);
