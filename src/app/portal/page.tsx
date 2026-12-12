import Link from "next/link";
import { requireSignedIn } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { Empty, Pill, when } from "@/components/console/ui";

export const dynamic = "force-dynamic";

const APP_COPY: Record<string, string> = {
  received: "Received. Every application is read by a person; we write to everyone, whatever the outcome.",
  screening: "In screening. We may contact you for a short conversation.",
  shortlisted: "Shortlisted. Watch your inbox for the next step.",
  selected: "Selected to pitch. Congratulations.",
  not_selected: "Not selected this season. Please apply again next season.",
  withdrawn: "Withdrawn.",
};

export default async function Portal() {
  const me = await requireSignedIn();
  const [apps, regs] = await Promise.all([
    q<{ ref: string; season: string; status: string; created_at: string; college: string | null }>("select ref, season, status, created_at, college from applications where email = $1 order by created_at desc", [me.email]),
    q<{ ref: string; status: string; kind: string; ticket_code: string; title: string; starts_at: string | null; venue: string | null; city: string | null; slug: string }>(
      "select r.ref, r.status, r.kind, r.ticket_code, e.title, e.starts_at, e.venue, e.city, e.slug from registrations r join events e on e.id = r.event_id where r.email = $1 order by r.created_at desc", [me.email]),
  ]);
  return (
    <div style={{ maxWidth: 860, margin: "0 auto", padding: "2rem 1.1rem 4rem" }}>
      <header className="con-head">
        <div><p className="adm-eyebrow">The Believing Room</p><h1>Your portal</h1><p>{me.email}</p></div>
        <div className="con-actions"><Link className="adm-btn" href="/">Website</Link><form action="/auth/signout" method="post"><button className="adm-btn">Sign out</button></form></div>
      </header>
      <section className="con-card" style={{ marginBottom: 16 }}>
        <h2>Tickets</h2>
        {regs.length === 0 ? <p className="adm-muted">No event registrations under this email.</p> : regs.map((r) => {
          const ev = r;
          return (
            <div key={r.ref} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 0", borderTop: "1px solid var(--line)" }}>
              {(r.status === "approved" || r.status === "checked_in") && <img src={`/api/ticket/${r.ticket_code}/qr`} width={84} height={84} alt="" style={{ borderRadius: 8 }} />}
              <div style={{ flex: 1 }}><b>{ev.title}</b><br /><small className="adm-muted">{when(ev.starts_at, true)} · {[ev.venue, ev.city].filter(Boolean).join(", ")}</small><br /><Pill v={r.status} /> <small className="adm-muted">{r.ref}</small></div>
              {(r.status === "approved" || r.status === "checked_in") && <Link className="adm-btn adm-btn-primary" href={`/ticket/${r.ticket_code}`}>Open pass</Link>}
            </div>
          );
        })}
      </section>
      <section className="con-card">
        <h2>Applications</h2>
        {apps.length === 0 ? <Empty title="No applications under this email"><Link href="/register/candidate">Apply to pitch →</Link></Empty> : apps.map((a) => (
          <div key={a.ref} style={{ padding: "12px 0", borderTop: "1px solid var(--line)" }}>
            <b>{a.season} · {a.ref}</b> <Pill v={a.status} /><br /><small className="adm-muted">Applied {when(a.created_at)} · {a.college}</small>
            <p style={{ marginTop: 6 }}>{APP_COPY[a.status]}</p>
          </div>
        ))}
      </section>
      <p className="adm-muted" style={{ marginTop: 16, fontSize: "0.85rem" }}>To change or withdraw anything, or to ask us to delete your data, email connect@thebelievingroom.com.</p>
    </div>
  );
}
