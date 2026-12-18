import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { searchAll } from "@/lib/search";
import { Empty, Head } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireStaff("editor");
  const term = ((await searchParams).q ?? "").slice(0, 100);
  const hits = await searchAll(term, me);
  const groups = [...new Set(hits.map((h) => h.kind))];
  return (
    <>
      <Head title="Search" lede="Leads, people, candidates, tickets, invoices, posts and tasks. Search by name, email, phone, reference or ticket code." />
      <form action="/admin/search" role="search" className="con-search-big">
        <input type="search" name="q" defaultValue={term} placeholder="Search everything" aria-label="Search everything" autoFocus enterKeyHint="search" />
        <button className="adm-btn adm-btn-primary">Search</button>
      </form>
      {term.length >= 2 && hits.length === 0 && <Empty title={`Nothing for “${term}”`}>Try part of a name, an email, the last digits of a phone number, or a reference like TBR-…</Empty>}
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
