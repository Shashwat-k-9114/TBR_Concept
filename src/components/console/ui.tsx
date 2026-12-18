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

/** Page header. `help` is a guide id from lib/guides.ts: shows a “?” that opens the step-by-step guide. */
export function Head({ title, lede, eyebrow, actions, help }: { title: string; lede?: string; eyebrow?: string; actions?: ReactNode; help?: string }) {
  return (
    <header className="con-head">
      <div>
        {eyebrow && <p className="adm-eyebrow">{eyebrow}</p>}
        <h1 style={help ? { display: "flex", alignItems: "center", gap: "0.6rem" } : undefined}>{title}{help && <Link href={`/admin/help#${help}`} className="con-help-link" aria-label={`How ${title} works`} title="How this works">?</Link>}</h1>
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
Object.assign(TONE, { part_paid: "gold", void: "dim", scheduled: "gold", sending: "gold", review: "gold", idea: "dim", read: "ok", received_wa: "gold", todo: "", doing: "gold", high: "bad" });

/** Status words as a person would say them. Anything not listed is shown as-is with the first letter capitalised. */
const SAY: Record<string, string> = {
  new: "New", contacted: "Contacted", conversation: "In conversation", proposal: "Proposal sent", verbal: "Verbal yes", signed: "Signed", cleared: "Advance cleared",
  won: "Won", lost: "Lost", nurture: "Nurture", received: "New application", screening: "Screening", shortlisted: "Shortlisted", selected: "Selected",
  not_selected: "Not selected", withdrawn: "Withdrawn", pending: "Waiting for approval", approved: "Approved", waitlist: "Waitlist", declined: "Declined",
  checked_in: "Checked in", cancelled: "Cancelled", draft: "Draft", published: "Live", open: "Registration open", closed: "Closed", live: "Live today",
  done: "Done", sent: "Sent", delivered: "Delivered", failed: "Failed", bounced: "Bounced", skipped: "Not sent", opened: "Opened", clicked: "Clicked",
  complained: "Marked spam", proposed: "Proposed", advance_cleared: "Advance paid", paid: "Paid", part_paid: "Part paid", void: "Cancelled",
  scheduled: "Scheduled", sending: "Sending", review: "Waiting for approval", idea: "Idea", read: "Read", todo: "To do", doing: "Doing",
  in_progress: "In progress", owned: "Owned", dropped: "Dropped",
};
export const say = (v: string) => SAY[v] ?? (v ? v[0].toUpperCase() + v.slice(1).replace(/_/g, " ") : v);
export const Pill = ({ v }: { v: string }) => <span className="con-pill" data-tone={TONE[v] ?? ""}>{say(v)}</span>;

export const Kpi = ({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) => (
  <div className="con-kpi"><span>{label}</span><b>{value}</b>{sub && <small>{sub}</small>}</div>
);

/** An empty list should always say what to do next. */
export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: { href: string; label: string } }) => (
  <div className="con-empty"><b>{title}</b>{children}{action && <Link href={action.href} className="adm-btn adm-btn-primary" style={{ marginTop: 12, justifySelf: "center" }}>{action.label}</Link>}</div>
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
