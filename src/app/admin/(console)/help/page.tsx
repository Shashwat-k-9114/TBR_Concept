import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { GUIDES, canSee } from "@/lib/guides";
import { Head } from "@/components/console/ui";

export const dynamic = "force-dynamic";

export default async function Help() {
  const me = await requireStaff("editor");
  const guides = GUIDES.filter((g) => canSee(g.who, me.role));
  const groups = [...new Set(guides.map((g) => g.group))];
  return (
    <>
      <Head title="Help" lede="Short, step-by-step guides for everything in the console. Each step links to the exact screen." />
      <form action="/admin/search" role="search" className="con-search-big">
        <input type="search" name="q" placeholder="What do you want to do? e.g. invoice, check in, post" aria-label="Search help and everything else" enterKeyHint="search" />
        <button className="adm-btn adm-btn-primary">Search</button>
      </form>
      <nav className="con-help-index" aria-label="Guides">
        {groups.map((gr) => (
          <div key={gr}>
            <h2 className="con-section" style={{ marginTop: 0 }}>{gr}</h2>
            {guides.filter((g) => g.group === gr).map((g) => <a key={g.id} href={`#${g.id}`} className="con-chip-link">{g.title}</a>)}
          </div>
        ))}
      </nav>
      <div className="con-guides">
        {guides.map((g) => (
          <section key={g.id} id={g.id} className="con-card con-guide">
            <p className="con-kind" style={{ marginBottom: 6 }}>{g.group}</p>
            <h2>{g.title}</h2>
            <p className="adm-muted">{g.intro}</p>
            <ol>
              {g.steps.map((s, i) => (
                <li key={i}><span>{s.text}</span>{s.href && <Link href={s.href} className="adm-btn adm-btn-small">{s.link ?? "Go"} →</Link>}</li>
              ))}
            </ol>
            {g.tips?.map((t) => <p key={t} className="con-note" style={{ marginTop: 10 }}>{t}</p>)}
          </section>
        ))}
      </div>
      <p className="adm-muted" style={{ fontSize: "0.82rem", marginTop: 16 }}>Something not working, or a step that confused you? Tell a founder: the console is meant to be obvious, so a confusing screen is a bug.</p>
    </>
  );
}
