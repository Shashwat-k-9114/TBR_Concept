import type { Metadata } from "next";
import { defaultShareImage, metaDescription, pageTitle } from "@/lib/seo";
import { brand } from "@/config/site";
import { agenda, publicLedger, type DbEvent } from "@/lib/db/public";
import { plain, renderMarkdown } from "@/lib/markdown";
import { PageShell } from "@/components/layout/PageShell";
import { RegisterForm } from "./RegisterForm";
import { LiquidButton } from "@/components/liquid/LiquidButton";

const IST = { timeZone: "Asia/Kolkata" } as const;
const dateLine = (e: DbEvent) =>
  e.starts_at ? new Date(e.starts_at).toLocaleString("en-IN", { ...IST, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" }) + " IST" : "Date to be announced";

export function dbEventMetadata(e: DbEvent): Metadata {
  const description = metaDescription(e.summary ?? plain(e.description_md ?? ""));
  return { title: pageTitle(e.title), description, alternates: { canonical: `/events/${e.slug}` }, openGraph: { title: e.title, description, type: "website", images: [defaultShareImage] }, twitter: { card: "summary_large_image", title: e.title, description, images: [defaultShareImage.url] } };
}

/** Public page for an event managed in the console: details, agenda, registration and (after it) the public Problem Ledger. */
export async function DbEventPage({ e }: { e: DbEvent }) {
  const [items, ledger] = await Promise.all([agenda(e.id), e.status === "done" ? publicLedger(e.id) : Promise.resolve([])]);
  const confirmedVenue = e.venue && !/to be confirmed/i.test(e.venue);
  const ld = e.starts_at ? {
    "@context": "https://schema.org", "@type": "Event", name: e.title, startDate: e.starts_at, ...(e.ends_at ? { endDate: e.ends_at } : {}),
    eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", description: e.summary ?? undefined,
    location: { "@type": "Place", name: confirmedVenue ? e.venue : e.city ?? "Delhi NCR", address: { "@type": "PostalAddress", addressLocality: e.city ?? "Delhi NCR", addressCountry: "IN" } },
    organizer: { "@type": "Organization", name: brand.name, url: brand.url }, url: `${brand.url}/events/${e.slug}`,
    ...(e.status === "open" ? { offers: { "@type": "Offer", url: `${brand.url}/events/${e.slug}#register`, availability: "https://schema.org/InStock", price: 0, priceCurrency: "INR" } } : {}),
  } : null;
  const label: Record<string, string> = { draft: "Coming soon", open: e.requires_approval ? "By invitation · requests open" : "Registration open", closed: "Registration closed", live: "Happening today", done: "Concluded" };

  return (
    <PageShell eyebrow={`${e.kind} · ${label[e.status] ?? e.status}`} title={e.title} lede={e.summary ?? undefined}
      actions={e.status === "open" ? <LiquidButton href="#register" variant="primary" size="lg">{e.requires_approval ? "Request an invitation" : "Register"}</LiquidButton> : undefined}>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />}
      <div className="grid gap-14 lg:grid-cols-[1.25fr_0.75fr]">
        <div>
          <dl className="grid gap-4 border-y border-[var(--line)] py-6 sm:grid-cols-2">
            <div><dt className="eyebrow">When</dt><dd className="mt-1 text-lg">{dateLine(e)}</dd></div>
            <div><dt className="eyebrow">Where</dt><dd className="mt-1 text-lg">{confirmedVenue ? `${e.venue}, ${e.city ?? ""}` : `${e.city ?? "Delhi NCR"} · venue to be announced`}</dd></div>
          </dl>
          {e.description_md && <div className="prose-arena mt-10" dangerouslySetInnerHTML={{ __html: renderMarkdown(e.description_md) }} />}
          {items.length > 0 && (
            <section className="mt-14" aria-labelledby="agenda">
              <h2 id="agenda" className="display h-lg">Programme</h2>
              <ol className="mt-6 divide-y divide-[var(--line)] border-y border-[var(--line)]">
                {items.map((a, i) => (
                  <li key={i} className="grid gap-1 py-4 sm:grid-cols-[7rem_1fr]">
                    <span className="tabular-nums text-[var(--fg-dim)]">{new Date(a.starts_at).toLocaleTimeString("en-IN", { ...IST, hour: "numeric", minute: "2-digit" })}</span>
                    <span><b className="font-medium">{a.title}</b>{a.speakers && <span className="block text-sm text-[var(--fg-dim)]">{a.speakers}</span>}{a.room && <span className="block text-sm text-[var(--fg-dim)]">{a.room}</span>}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {ledger.length > 0 && (
            <section className="mt-14" aria-labelledby="ledger">
              <h2 id="ledger" className="display h-lg">The Problem Ledger</h2>
              <p className="mt-3 text-[var(--fg-dim)]">Every problem raised in the room, who owns it, and what happens next.</p>
              <div className="mt-6 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-[var(--line)]"><th className="py-2 pr-4">Code</th><th className="py-2 pr-4">Problem</th><th className="py-2 pr-4">Owner</th><th className="py-2">Status</th></tr></thead>
                <tbody>{ledger.map((l) => <tr key={l.code} className="border-b border-[var(--line)] align-top"><td className="py-3 pr-4 tabular-nums">{l.code}</td><td className="py-3 pr-4">{l.problem}<span className="block text-[var(--fg-dim)]">{l.next_step}</span></td><td className="py-3 pr-4">{l.owner_org}</td><td className="py-3">{l.status.replace("_", " ")}</td></tr>)}</tbody></table></div>
            </section>
          )}
        </div>
        <aside id="register" className="lg:sticky lg:top-28 lg:self-start">
          {e.status === "open" ? <RegisterForm slug={e.slug} approval={e.requires_approval} /> : (
            <div className="rounded-[1.25rem] border border-[var(--line)] p-6"><p className="eyebrow">{label[e.status]}</p><p className="mt-3 text-[var(--fg-dim)]">{e.status === "draft" ? "Registration opens soon. Join the list on the home page to hear first." : "Registration is not open."}</p></div>
          )}
        </aside>
      </div>
    </PageShell>
  );
}
