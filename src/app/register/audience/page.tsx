import type { Metadata } from "next";
import { AudienceForm } from "@/components/forms/AudienceForm";
import { PageShell } from "@/components/layout/PageShell";
import { registrationState } from "@/lib/db/public";

export const revalidate = 60;
import { ShowFlow, type FlowStep } from "@/components/sections/ShowFlow";

export const metadata: Metadata = {
  title: "Audience tickets",
  description: "Watch live student pitches and industry panels. Season 02 audience tickets are paid; pricing will be announced.",
  alternates: { canonical: "/register/audience" },
};

const STEPS: FlowStep[] = [
  { t: "Register interest", d: "Nothing is charged now.", icon: "ticket" },
  { t: "Get the details", d: "We email the date and venue.", icon: "mail" },
  { t: "Arrive and eat", d: "Food is included.", icon: "meal" },
  { t: "Watch live", d: "See how panels question.", icon: "watch" },
];

export default async function AudienceRegistration() {
  const reg = await registrationState();
  return (
    <PageShell
      eyebrow="Audience"
      title={<>Be in <em>the room.</em></>}
      lede="Season 02 tickets are paid, and the price will be published before any payment is taken. A ticket is entry only: it is not a route to selection or an internship."
      art="audience"
    >
      {reg.audienceOpen ? (
        <>
          <div className="mb-16"><ShowFlow steps={STEPS} compact label="How audience tickets work" /></div>
          <AudienceForm />
        </>
      ) : (
        <div role="status" className="glass glass-frost mx-auto max-w-3xl p-8 sm:p-10 [--r:1.6rem]">
          <p className="eyebrow">Paused</p>
          <h2 className="display mt-3 text-4xl">Audience registration is paused.</h2>
          <p className="mt-4 text-[var(--fg-dim)]">We aren’t taking audience registrations right now. Follow our channels for when it reopens.</p>
        </div>
      )}
    </PageShell>
  );
}
