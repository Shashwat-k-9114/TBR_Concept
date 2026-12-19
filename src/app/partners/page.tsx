import type { Metadata } from "next";
import { PageShell } from "@/components/layout/PageShell";
import { LiquidButton } from "@/components/liquid/LiquidButton";
import { Reveal } from "@/components/liquid/Reveal";
import { OpportunityList } from "@/components/partners/Education";
import { PartnerProfiles } from "@/components/partners/Ecosystem";

import { copy, rich, type T } from "@/lib/site/copy";
export const metadata: Metadata = {
  title: "Partners",
  description: "The organisations taking part in The Believing Room: recruitment participants, venue facilities and student outreach, each described as far as it has been confirmed.",
  alternates: { canonical: "/partners" },
};

export default async function Partners() {
  const t = await copy("partners");
  return (
    <PageShell
      eyebrow={t("partners", "Partners")}
      title={<>{rich(t("the-people-and-organisations-in", "The people and organisations *in the room.*"))}</>}
      lede={t("each-organisation-under-the-role", "Each organisation under the role it actually plays. Logos only where approved.")}
      art="partners"
      actions={
        <>
          <LiquidButton href="/sponsors" variant="primary" size="lg">{t("become-a-partner", "Become a partner")}</LiquidButton>
          <LiquidButton href="/for-recruiters" variant="glass" size="lg">{t("hire-with-us", "Hire with us")}</LiquidButton>
        </>
      }
    >
      <PartnerProfiles />

      <section aria-labelledby="roles" className="mt-28 border-t border-[var(--fg)] pt-16">
        <Reveal>
          <p className="eyebrow">{t("internship-opportunities", "Internship opportunities")}</p>
          <h2 id="roles" className="display h-lg mt-4 max-w-[18ch]">{t("roles-as-companies-confirm-them", "Roles, as companies confirm them")}</h2>
        </Reveal>
        <div className="mt-12"><OpportunityList /></div>
      </section>

      <p className="mt-24 max-w-[70ch] text-sm text-[var(--fg-faint)]">{t("naming-an-organisation-here-reflects", "Naming an organisation here reflects its confirmed participation, not an endorsement of The Believing Room by it or of it by The Believing Room beyond the stated role. No guarantee of attendance, offers or outcomes is made on anyone’s behalf.")}</p>
    </PageShell>
  );
}
