import { RelatedGuides } from "@/components/content/RelatedGuides";
import type { Metadata } from "next";
import { Building2, Megaphone, Presentation, Users } from "lucide-react";
import { CollegeForm } from "@/components/forms/EnquiryForms";
import { FactCards, HonestNote } from "@/components/layout/FactCards";
import { PageShell } from "@/components/layout/PageShell";
import { ShowFlow, type FlowStep } from "@/components/sections/ShowFlow";

import { copy, rich, type T } from "@/lib/site/copy";
export const metadata: Metadata = {
  title: "For colleges",
  description: "Bring your students to a live internship pitching stage. Coordinated registrations, industry exposure and campus outreach.",
  alternates: { canonical: "/for-colleges" },
};

const STEPS = (t: T): FlowStep[] => [
  { t: t("enquire", "Enquire"), d: t("tell-us-about-your-institution", "Tell us about your institution."), icon: "mail" },
  { t: t("agree", "Agree"), d: t("arrangements-are-set-per-edition", "Arrangements are set per edition."), icon: "handshake" },
  { t: t("students-apply", "Students apply"), d: t("each-student-applies-individually", "Each student applies individually."), icon: "apply" },
  { t: t("attend", "Attend"), d: t("pitch-or-watch-from-the", "Pitch, or watch from the audience."), icon: "watch" },
];

export default async function ForColleges() {
  const t = await copy("for-colleges");
  return (
    <PageShell
      eyebrow={t("for-colleges", "For colleges")}
      title={<>{rich(t("give-your-students-a-room", "Give your students *a room* to be seen in."))}</>}
      lede={t("placement-cells-open-doors-this", "Placement cells open doors. This opens a stage.")}
      art="college"
    >
      <ShowFlow steps={STEPS(t)} compact label={t("how-colleges-take-part", "How colleges take part")} />

      <div className="mt-16 grid gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
        <div className="grid content-start gap-8">
          <FactCards
            cols={2}
            items={[
              { icon: Users, title: t("students-apply-themselves", "Students apply themselves"), body: t("in-any-of-multiple-disciplines", "In any of multiple disciplines. A college encourages, it does not select.") },
              { icon: Presentation, title: t("industry-exposure", "Industry exposure"), body: t("hiring-managers-and-founders-in", "Hiring managers and founders, in a format that rewards preparation.") },
              { icon: Building2, title: t("group-attendance", "Group attendance"), body: t("we-can-discuss-audience-groups", "We can discuss audience groups. Terms are agreed per edition.") },
              { icon: Megaphone, title: t("campus-briefings", "Campus briefings"), body: t("a-session-for-interested-students", "A session for interested students, if you would like one.") },
            ]}
          />
          <HonestNote title={t("honest-expectations", "Honest expectations")}>{t("participation-does-not-guarantee-any", "Participation does not guarantee any student a slot, an offer or a placement. We never publish a student’s name, college or pitch without that student’s own permission, even if the college has partnered with us.")}</HonestNote>
        </div>
        <div className="glass glass-frost p-7 sm:p-10 [--r:1.8rem]">
          <h2 className="display text-4xl">{t("college-enquiry", "College enquiry")}</h2>
          <p className="mb-8 mt-2 text-[var(--fg-dim)]">{t("placement-officers-faculty-and-administrators", "Placement officers, faculty and administrators: tell us about your institution.")}</p>
          <CollegeForm />
        </div>
      </div>
      <RelatedGuides tag="Colleges" title="For placement cells and faculty" more="/blog?for=colleges" />
    </PageShell>
  );
}
