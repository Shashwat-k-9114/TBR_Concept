import { RelatedGuides } from "@/components/content/RelatedGuides";
import type { Metadata } from "next";
import { CandidateForm } from "@/components/forms/CandidateForm";
import { RegistrationCountdown } from "@/components/forms/RegistrationCountdown";
import { PageShell } from "@/components/layout/PageShell";
import { registrationState } from "@/lib/db/public";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Apply as a candidate",
  description: "Apply to pitch to industry panels at The Believing Room. Season 02 is a paid format; pricing will be published before any payment is taken.",
  alternates: { canonical: "/register/candidate" },
};

const Closed = () => (
  <div role="status" className="glass glass-frost p-8 sm:p-10 [--r:1.6rem]">
    <p className="eyebrow">Closed</p>
    <h2 className="display mt-3 text-4xl">Candidate registration has closed.</h2>
    <p className="mt-4 text-[var(--fg-dim)]">Thank you for your interest. Follow our channels for the next announcement.</p>
  </div>
);

export default async function CandidateRegistration({ searchParams }: { searchParams: Promise<{ industry?: string }> }) {
  const { industry } = await searchParams;
  const reg = await registrationState();
  return (
    <PageShell
      eyebrow="Candidate registration"
      title={<>Be heard <em>in the room.</em></>}
      lede="Season 02 is a paid format, and the price will be published here before any payment is taken. Nothing is charged when you apply today. No offer is guaranteed: selection is the panel’s decision."
      art="candidate"
    >
      <div className="mx-auto max-w-3xl">
        {!reg.candidateOpen ? (
          <Closed />
        ) : reg.candidateClosesAt ? (
          <RegistrationCountdown closesAt={reg.candidateClosesAt} closed={<Closed />}>
            <CandidateForm defaultIndustry={industry} />
          </RegistrationCountdown>
        ) : (
          <CandidateForm defaultIndustry={industry} />
        )}
      </div>
      <RelatedGuides tag="Students" title="Before you apply" more="/blog?for=students" />
    </PageShell>
  );
}
