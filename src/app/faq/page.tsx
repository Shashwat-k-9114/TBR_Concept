import type { Metadata } from "next";
import { faqs as builtIn } from "@/content/faq";
import { faqs as cmsFaqs } from "@/lib/db/public";

export const revalidate = 300;
const TOPIC: Record<string, string> = { general: "General", students: "Candidates", recruiters: "Recruiters", colleges: "Colleges", sponsors: "Sponsors", summit: "Summit" };
import { PageShell } from "@/components/layout/PageShell";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Straight answers for students, colleges and companies: finding internships in India, avoiding fake offers, AICTE and UGC internship rules, hiring interns, and how The Believing Room works.",
  alternates: { canonical: "/faq" },
};

const slug = (g: string) => g.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default async function Faq() {
  const extra = (await cmsFaqs()).map((f) => ({ group: TOPIC[f.topic] ?? f.topic, q: f.question, a: f.answer }));
  const faqs = [...builtIn, ...extra.filter((e) => !builtIn.some((b) => b.q === e.q))];
  const groups = [...new Set(faqs.map((f) => f.group))];
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <PageShell eyebrow="FAQ" title={<>Straight <em>answers.</em></>} lede="If something isn’t covered, write to us from the contact page.">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="grid gap-16">
        {groups.map((g) => (
          <section key={g} aria-labelledby={`faq-${slug(g)}`} className="grid gap-6 lg:grid-cols-[0.5fr_1.5fr]">
            <h2 id={`faq-${slug(g)}`} className="display h-lg">{g}</h2>
            <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
              {faqs.filter((f) => f.group === g).map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium">
                    {f.q}
                    <span aria-hidden className="text-2xl transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 max-w-[64ch] text-[var(--fg-dim)]">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </PageShell>
  );
}
