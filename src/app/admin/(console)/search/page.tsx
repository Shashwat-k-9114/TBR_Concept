import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { searchAll } from "@/lib/search";
import { ACTIONS, GUIDES, canSee } from "@/lib/guides";
import { Empty, Head } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireStaff("editor");
  const term = ((await searchParams).q ?? "").slice(0, 100);
  const hits = await searchAll(term, me);
  // Words people type when they want to do something, not find something.
  const words = term.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  const score = (text: string) => words.reduce((a, w) => a + (text.toLowerCase().includes(w) ? 1 : 0), 0);
  const actions = words.length ? ACTIONS.filter((x) => canSee(x.who, me.role)).map((x) => ({ x, n: score(`${x.label} ${x.keywords}`) })).filter((a) => a.n > 0).sort((a, b) => b.n - a.n).slice(0, 4).map((a) => a.x) : [];
  const guides = words.length ? GUIDES.filter((g) => canSee(g.who, me.role)).map((g) => ({ g, n: score(`${g.title} ${g.keywords}`) })).filter((a) => a.n > 0).sort((a, b) => b.n - a.n).slice(0, 3).map((a) => a.g) : [];
  const groups = [...new Set(hits.map((h) => h.kind))];
  return (
    <>
      <Head title="Search" lede="Find anyone or anything, or type what you want to do." />
      <form action="/admin/search" role="search" className="con-search-big">
        <input type="search" name="q" defaultValue={term} placeholder="Search everything" aria-label="Search everything" autoFocus enterKeyHint="search" />
        <button className="adm-btn adm-btn-primary">Search</button>
      </form>
      {actions.length > 0 && (
        <section className="con-card" style={{ marginBottom: 12 }}>
          <h2 style={{ fontSize: "0.78rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--fg-faint)" }}>Do it</h2>
          <div className="con-chips" style={{ marginTop: 8 }}>{actions.map((a) => <Link key={a.label} href={a.href} className="con-quick-btn"><span aria-hidden>→</span>{a.label}</Link>)}</div>
        </section>
      )}
      {guides.length > 0 && (
        <section className="con-card" style={{ marginBottom: 12 }}>
          <h2 style={{ fontSize: "0.78rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--fg-faint)" }}>How to</h2>
          <ul className="con-list con-list-flush">{guides.map((g) => <li key={g.id}><Link href={`/admin/help#${g.id}`} className="con-list-main"><b>{g.title}</b><small className="adm-muted">{g.intro}</small></Link></li>)}</ul>
        </section>
      )}
      {!term && (
        <p className="adm-muted">Try a name, an email, the last digits of a phone, a ticket code, or what you want to do: “invoice”, “check in”, “post”, “expense”.</p>
      )}
      {term.length >= 2 && hits.length === 0 && actions.length === 0 && guides.length === 0 && <Empty title={`Nothing for “${term}”`}>Try part of a name, an email, the last digits of a phone number, or a reference like TBR-…</Empty>}
      {groups.map((g) => (
        <section key={g} className="con-card" style={{ marginBottom: 12, padding: 0, overflow: "hidden" }}>
          <h2 style={{ padding: "12px 16px 4px", fontSize: "0.78rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--fg-faint)" }}>{g}s</h2>
          <ul className="con-list con-list-flush">
            {hits.filter((h) => h.kind === g).map((h) => (
              <li key={`${h.kind}-${h.id}`}><Link href={h.href} className="con-list-main"><b>{h.title}</b>{h.sub && <small className="adm-muted">{h.sub}</small>}</Link><span className="con-list-side" aria-hidden>›</span></li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
