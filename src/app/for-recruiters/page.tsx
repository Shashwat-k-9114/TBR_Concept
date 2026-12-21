import { RelatedGuides } from "@/components/content/RelatedGuides";
import type { Metadata } from "next";
import { Layers, MessageSquare, Presentation, Sparkles } from "lucide-react";
import { CompanyForm } from "@/components/forms/EnquiryForms";
import { FactCards, HonestNote } from "@/components/layout/FactCards";
import { PageShell } from "@/components/layout/PageShell";
import { ShowFlow, type FlowStep } from "@/components/sections/ShowFlow";

import { copy, rich, type T } from "@/lib/site/copy";
export const metadata: Metadata = {
  title: "For recruiters",
  description: "Meet shortlisted early-career talent, watch candidates present live and decide on your own terms. Apply as a recruiter for Season 01.",
  alternates: { canonical: "/for-recruiters" },
};

const STEPS = (t: T): FlowStep[] => [
  { t: t("apply", "Apply"), d: t("tell-us-what-you-hire", "Tell us what you hire for."), icon: "apply" },
  { t: t("get-confirmed", "Get confirmed"), d: t("named-only-once-you-confirm", "Named only once you confirm."), icon: "confirm" },
  { t: t("watch-pitches", "Watch pitches"), d: t("ask-your-own-questions", "Ask your own questions."), icon: "watch" },
  { t: t("reach-out", "Reach out"), d: t("connect-with-the-candidates-who", "Connect with the candidates who stood out."), icon: "handshake" },
];

export default async function ForRecruiters() {
  const t = await copy("for-recruiters");
  return (
    <PageShell
      eyebrow={t("for-recruiters", "For recruiters")}
      title={<>{rich(t("see-talent-in-action", "See talent *in action.*"))}</>}
      lede={t("watch-shortlisted-candidates-pitch-live", "Watch shortlisted candidates pitch live. Decide on your own terms.")}
      art="recruiter"
    >
      <ShowFlow steps={STEPS(t)} compact label={t("how-recruiting-works", "How recruiting works")} />

      <div className="mt-16 grid gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
        <div className="grid content-start gap-8">
          <FactCards
            cols={2}
            items={[
              { icon: Sparkles, title: t("early-career-talent", "Early-career talent"), body: t("candidates-who-want-to-be", "Candidates who want to be heard, shortlisted for panel fit.") },
              { icon: Layers, title: t("multiple-disciplines", "Multiple disciplines"), body: t("it-finance-sales-and-marketing", "IT, Finance, Sales and Marketing, Animation and Multimedia.") },
              { icon: Presentation, title: t("work-and-presence", "Work and presence"), body: t("see-the-work-hear-the", "See the work, hear the thinking, judge the delivery.") },
              { icon: MessageSquare, title: t("direct-conversations", "Direct conversations"), body: t("speak-with-the-candidates-you", "Talk to the candidates you choose in the room. After the show, we introduce you.") },
            ]}
          />
          <HonestNote title={t("what-we-wont-promise", "What we won’t promise")}>{t("no-number-or-quality-of", "No number or quality of candidates, no hiring outcome and no audience size. Offers, stipends and terms are yours. Any filming or branding is agreed individually, and companies are named only once confirmed.")}</HonestNote>
        </div>
        <div className="glass glass-frost p-7 sm:p-10 [--r:1.2rem]">
          <h2 className="display text-4xl">{t("apply-as-a-recruiter", "Apply as a recruiter")}</h2>
          <p className="mb-8 mt-2 text-[var(--fg-dim)]">{t("tell-us-what-you-are", "Tell us what you are hiring for. We reply by email.")}</p>
          <CompanyForm />
        </div>
      </div>
      <section aria-labelledby="pool-h" className="mt-24 grid gap-10 border-t border-[var(--fg)] pt-14 lg:grid-cols-[1fr_1fr]">
        <div>
          <p className="eyebrow">Talent pool</p>
          <h2 id="pool-h" className="display h-lg mt-4 max-w-[16ch]">Every pitch, after the show.</h2>
          <p className="lede mt-5">Recruiters on our panels get a private talent pool: each candidate&apos;s pitch recording, the panel&apos;s notes, skills and work samples, with filters for discipline, college and result.</p>
        </div>
        <ul className="grid content-start gap-4 text-[var(--fg-dim)]">
          <li><b className="text-[var(--fg)]">Shortlist</b> the candidates you liked and come back to them.</li>
          <li><b className="text-[var(--fg)]">Ask, and we broker it.</b> Request an introduction, an interview, a résumé or make an offer. We ask the candidate first, then connect you by email.</li>
          <li><b className="text-[var(--fg)]">No contact details on display.</b> Candidates are never cold-messaged, which is why they trust the room.</li>
          <li><a className="underline" href="/portal/login">Already have access? Sign in.</a> New here? Apply as a recruiter above and ask for talent pool access.</li>
        </ul>
      </section>
      <RelatedGuides tag="Companies" title="For hiring teams" more="/blog?for=companies" />
    </PageShell>
  );
}
