import { RelatedGuides } from "@/components/content/RelatedGuides";
import type { Metadata } from "next";
import { LiquidButton } from "@/components/liquid/LiquidButton";
import { PageShell } from "@/components/layout/PageShell";
import { ShowFlow } from "@/components/sections/ShowFlow";

import { copy, rich, type T } from "@/lib/site/copy";
export const metadata: Metadata = {
  title: "How it works",
  description: "From application to opportunity: apply, shortlist, pitch, decision and result. What is confirmed and what is still planned.",
  alternates: { canonical: "/how-it-works" },
};

// The full rules stay here, one tap away, so the page itself can be read in seconds.
const steps = (t: T) => [
  { t: t("apply", "Apply"), s: "Open now", d: t("tell-us-about-your-skills", "Tell us about your skills and ambitions: who you are, your discipline, a short description of your pitch, a résumé link, and optionally other links. You receive a reference straight away. Season 02 is a paid format; the price is published before any payment is taken.") },
  { t: t("shortlist", "Shortlist"), s: "Team review", d: t("our-team-reviews-applications-and", "Our team reviews applications and shortlists candidates for panel fit. Being shortlisted does not guarantee a live slot or an offer. Shortlisted candidates are then asked to confirm their place.") },
  { t: t("pitch", "Pitch"), s: "Planned", d: t("introduce-yourself-present-your-abilities", "Introduce yourself, present your abilities and answer the panel’s questions, live, in front of recruiters and an audience. Format and time limits are finalised per edition.") },
  { t: t("decision", "Decision"), s: "Companies decide", d: t("companies-evaluate-candidates-skills-communication", "Companies evaluate candidates’ skills, communication and potential. Each company decides for itself.") },
  { t: t("the-result", "The Result"), s: "Company decision", d: t("selected-candidates-may-receive-an", "Selected candidates may receive an internship offer. Others receive constructive review guidance. No outcome is guaranteed by registration or payment.") },
];

export default async function HowItWorks() {
  const t = await copy("how-it-works");
  return (
    <PageShell
      eyebrow={t("the-process", "The process")}
      title={<>{rich(t("from-application-to-opportunity", "From application *to opportunity.*"))}</>}
      lede={t("four-steps-a-clear-line", "Four steps. A clear line between applying, being shortlisted, pitching and being hired.")}
      art="candidate"
      actions={<LiquidButton href="/register/candidate" variant="primary" size="lg">{t("apply-as-a-candidate", "Apply as a Candidate")}</LiquidButton>}
    >
      <div className="mb-20 mt-4"><ShowFlow label={t("the-four-steps", "The four steps")} /></div>
      <h2 className="eyebrow mb-4">{t("the-rules-stage-by-stage", "The rules, stage by stage")}</h2>
      <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {steps(t).map((s, i) => (
          <details key={s.t} className="group py-5">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-4">
              <span className="eyebrow w-8">{String(i + 1).padStart(2, "0")}</span>
              <span className="display flex-1 text-2xl">{s.t}</span>
              <span className="eyebrow hidden !text-[var(--accent)] sm:inline">{s.s}</span>
              <span aria-hidden className="text-2xl transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 max-w-[64ch] pl-12 text-[var(--fg-dim)]">{s.d}</p>
          </details>
        ))}
      </div>
      <p className="mt-8 max-w-[64ch] text-sm text-[var(--fg-faint)]">{t("planned-means-a-format-not", "“Planned” means a format not yet confirmed by the organisers. It will be updated here as Season 01 is announced.")}</p>
      <RelatedGuides tag="Students" title="Guides for students" more="/blog?for=students" />
    </PageShell>
  );
}
