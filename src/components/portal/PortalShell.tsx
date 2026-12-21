import Link from "next/link";
import type { ReactNode } from "react";

type Item = { href: string; label: string };

/** Header and frame shared by the candidate, recruiter and college portals. */
export function PortalShell({ who, items, current, children, eyebrow, title, lede, actions }: {
  who: string; items: Item[]; current: string; children: ReactNode; eyebrow?: string; title: string; lede?: ReactNode; actions?: ReactNode;
}) {
  return (
    <div className="pt-wrap">
      <header className="pt-bar">
        <Link href="/" className="pt-brand" aria-label="The Believing Room, website"><img src="/brand/icon-512.png" alt="" width={34} height={34} /><span>The Believing Room</span></Link>
        <nav aria-label="Portal" className="pt-nav">
          {items.map((i) => <Link key={i.href} href={i.href} aria-current={current === i.href ? "page" : undefined}>{i.label}</Link>)}
        </nav>
        <div className="pt-who"><span title={who}>{who}</span><form action="/auth/signout" method="post"><button className="adm-btn">Sign out</button></form></div>
      </header>
      <main className="pt-main">
        <div className="pt-head">
          <div>{eyebrow && <p className="pt-eyebrow">{eyebrow}</p>}<h1>{title}</h1>{lede && <p className="pt-lede">{lede}</p>}</div>
          {actions && <div className="pt-actions">{actions}</div>}
        </div>
        {children}
      </main>
      <footer className="pt-foot">The Believing Room · Every introduction goes through our team. Questions: connect@thebelievingroom.com</footer>
    </div>
  );
}

export function Flash({ tone = "ok", children }: { tone?: "ok" | "bad"; children: ReactNode }) {
  return <p className="con-flash" data-tone={tone} role={tone === "bad" ? "alert" : "status"}>{children}</p>;
}
