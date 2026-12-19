import type { Metadata } from "next";
import { Check, X } from "lucide-react";
import { WaitlistForm } from "@/components/forms/WaitlistForm";
import { FactCards } from "@/components/layout/FactCards";
import { PageShell } from "@/components/layout/PageShell";

import { copy, rich, type T } from "@/lib/site/copy";
export const metadata: Metadata = {
  title: "Stories",
  description: "Participant journeys and verified outcomes, published only when they exist and with permission.",
  alternates: { canonical: "/stories" },
};

export default async function Stories() {
  const t = await copy("stories");
  return (
    <PageShell
      eyebrow={t("stories", "Stories")}
      title={<>{rich(t("outcomes-once-there-are-any", "Outcomes, *once there are any.*"))}</>}
      lede={t("no-event-has-been-held", "No event has been held yet, so there are no stories, placement figures or testimonials. We won’t make any up.")}
      art="stories"
    >
      <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-start">
        <div className="grid gap-4">
          <FactCards
            cols={2}
            items={[
              { icon: Check, title: t("will-appear", "Will appear"), body: t("participant-stories-with-permission-offers", "Participant stories, with permission. Offers only once the student and the company both confirm.") },
              { icon: X, title: t("will-not-appear", "Will not appear"), body: t("placement-totals-we-cannot-verify", "Placement totals we cannot verify, or any quote the speaker has not approved.") },
            ]}
          />
        </div>
        <div className="glass glass-frost h-fit max-w-md p-8 [--r:1.6rem]">
          <p className="eyebrow mb-4">{t("hear-when-the-first-stories", "Hear when the first stories land")}</p>
          <WaitlistForm kind="updates" cta={t("notify-me", "Notify me")} note={t("participant-stories-and-event-announcements", "participant stories and event announcements")} />
        </div>
      </div>
    </PageShell>
  );
}
