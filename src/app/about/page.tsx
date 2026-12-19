import type { Metadata } from "next";
import { Eye, Handshake, Heart, Mic, Scale, ShieldCheck } from "lucide-react";
import { brand } from "@/config/site";
import { LiquidButton } from "@/components/liquid/LiquidButton";
import { Reveal } from "@/components/liquid/Reveal";
import { FactCards, HonestNote } from "@/components/layout/FactCards";
import { PageShell } from "@/components/layout/PageShell";

import { copy, rich, type T } from "@/lib/site/copy";
export const metadata: Metadata = {
  title: "Our belief",
  description: `Why ${brand.name} exists: real people, real opportunities and a fair chance to be heard.`,
  alternates: { canonical: "/about" },
};

export default async function About() {
  const t = await copy("about");
  return (
    <PageShell
      eyebrow={t("our-belief", "Our belief")}
      title={<>{rich(t("talent-is-everywhere-opportunity-shouldnt", "Talent is everywhere. *Opportunity shouldn’t be hidden.*"))}</>}
      lede={t("a-r-sum-opens-the", "A résumé opens the door. The room shows who is behind it.")}
      art="about"
      longTitle
      actions={<><LiquidButton href="/register/candidate" variant="primary" size="lg">{t("apply-as-a-candidate", "Apply as a Candidate")}</LiquidButton><LiquidButton href="/how-it-works" size="lg">{t("see-how-it-works", "See How It Works")}</LiquidButton></>}
    >
      <Reveal><p className="eyebrow mb-6">{t("one-room-three-outcomes", "One room, three outcomes")}</p></Reveal>
      <FactCards
        items={[
          { icon: Mic, title: t("candidates-are-heard", "Candidates are heard"), body: t("a-fair-chance-and-honest", "A fair chance, and honest feedback whatever the result.") },
          { icon: Handshake, title: t("recruiters-meet-talent", "Recruiters meet talent"), body: t("early-career-people-in-person", "Early-career people, in person, without weeks of screening.") },
          { icon: Eye, title: t("viewers-see-hiring", "Viewers see hiring"), body: t("what-a-real-recruitment-conversation", "What a real recruitment conversation looks like.") },
        ]}
      />
      <div className="mt-8"><HonestNote title={t("also-a-media-project", "Also a media project")}>{t("filmed-for-youtube-with-a", "Filmed for YouTube with a podcast alongside, always with participants’ permission. An independent project, not affiliated with any television programme.")}</HonestNote></div>

      <Reveal><p className="eyebrow mb-6 mt-24">{t("what-we-hold-ourselves-to", "What we hold ourselves to")}</p></Reveal>
      <FactCards
        cols={4}
        items={[
          { icon: ShieldCheck, title: t("say-only-what-is-true", "Say only what is true"), body: t("no-invented-companies-panelists-testimonials", "No invented companies, panelists, testimonials or placement numbers.") },
          { icon: Scale, title: t("be-clear-about-money", "Be clear about money"), body: t("fixed-prices-food-and-goodies", "Fixed prices, food and goodies included. A ticket never buys selection.") },
          { icon: Heart, title: t("respect-the-candidate", "Respect the candidate"), body: t("filming-and-publishing-are-separate", "Filming and publishing are separate, optional choices.") },
          { icon: Handshake, title: t("companies-decide-hiring", "Companies decide hiring"), body: t("offers-are-theirs-we-never", "Offers are theirs. We never promise outcomes for them.") },
        ]}
      />
    </PageShell>
  );
}
