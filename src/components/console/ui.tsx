import Link from "next/link";
import type { ReactNode } from "react";

export const inr = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n ?? 0));
export const lakh = (n: number) => `₹${(n / 100000).toFixed(n >= 1e6 ? 1 : 2).replace(/\.?0+$/, "")}L`;
export const when = (iso?: string | null, withTime = false) =>
  iso ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", ...(withTime ? { timeStyle: "short" } : {}), timeZone: "Asia/Kolkata" }).format(new Date(iso)) : "–";
export const ago = (iso: string) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
};

export function Head({ title, lede, eyebrow, actions }: { title: string; lede?: string; eyebrow?: string; actions?: ReactNode }) {
  return (
    <header className="con-head">
      <div>
        {eyebrow && <p className="adm-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {lede && <p>{lede}</p>}
      </div>
      {actions && <div className="con-actions">{actions}</div>}
    </header>
  );
}

const TONE: Record<string, string> = {
  new: "gold", contacted: "", conversation: "", proposal: "gold", verbal: "gold", signed: "ok", cleared: "ok", won: "ok", lost: "bad", nurture: "dim",
  received: "gold", screening: "", shortlisted: "gold", selected: "ok", not_selected: "dim", withdrawn: "dim",
  pending: "gold", approved: "ok", waitlist: "", declined: "bad", checked_in: "ok", cancelled: "dim",
  draft: "dim", published: "ok", open: "gold", closed: "dim", live: "ok", done: "dim",
  sent: "ok", delivered: "ok", failed: "bad", bounced: "bad", skipped: "dim", opened: "ok", clicked: "ok", complained: "bad",
  proposed: "", advance_cleared: "ok", paid: "ok", owned: "gold", in_progress: "gold", dropped: "dim",
};
export const Pill = ({ v }: { v: string }) => <span className="con-pill" data-tone={TONE[v] ?? ""}>{v.replace(/_/g, " ")}</span>;

export const Kpi = ({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) => (
  <div className="con-kpi"><span>{label}</span><b>{value}</b>{sub && <small>{sub}</small>}</div>
);

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="con-empty"><b>{title}</b>{children}</div>
);

export function Tabs({ items, current }: { items: { href: string; label: string }[]; current: string }) {
  return (
    <nav className="con-tabs" aria-label="Sections">
      {items.map((i) => <Link key={i.href} href={i.href} aria-current={i.href === current ? "page" : undefined}>{i.label}</Link>)}
    </nav>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="con-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export const Bar = ({ value, target, ok }: { value: number; target: number; ok?: boolean }) => (
  <div className={`con-bar${ok ? " is-ok" : ""}`} role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={value}>
    <i style={{ width: `${Math.min(100, target ? (value / target) * 100 : 0)}%` }} />
  </div>
);
