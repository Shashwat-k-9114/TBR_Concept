import type { Metadata } from "next";
import Link from "next/link";
import { publicEpisodes } from "@/lib/content";
import { industries } from "@/content/industries";
import { EpisodeCard, fmtDuration, thumbOf } from "@/components/media/EpisodeCard";
import { Prelaunch } from "@/components/media/Prelaunch";
import { PageShell } from "@/components/layout/PageShell";
import { ShowIdentity } from "@/components/media/ShowArt";
import { LiquidButton } from "@/components/liquid/LiquidButton";

import { copy, rich, type T } from "@/lib/site/copy";
export const metadata: Metadata = {
  title: "The Show",
  description: "Full-length pitching episodes, standout pitches, panel conversations and behind-the-scenes films, published on YouTube with participants’ permission.",
  alternates: { canonical: "/the-show" },
};

const FORMATS = [
  ["Full episodes", "Pitches, panel questions and hiring talk."],
  ["Best pitches", "One standout pitch, cut to rewatch."],
  ["Industry highlights", "What each panel rewarded."],
  ["Behind the scenes", "Nerves and the room before the doors open."],
  ["Panel conversations", "What panelists look for."],
  ["Short clips", "Vertical highlights."],
];

export default async function TheShow() {
  const t = await copy("the-show");
  const eps = (await publicEpisodes("episode")).filter((e) => e.kind === "episode");
  const feature = eps[0];
  const rest = eps.slice(1);
  return (
    <PageShell
      eyebrow={t("the-show", "The Show")}
      title={<>{rich(t("every-pitch-is-a-story", "Every pitch is *a story.*"))}</>}
      lede={t("filmed-as-a-series-for", "Filmed as a series for YouTube. Nothing is published without the participant’s permission.")}
      art="show"
      actions={<LiquidButton href="/episodes" variant="glass" size="lg">{t("browse-episodes", "Browse episodes")}</LiquidButton>}
      body="dark"
    >
      <ShowIdentity />

      {feature ? (
        <>
          <Link href={`/episodes/${feature.slug}`} className="group grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
            <div className="relative aspect-video overflow-hidden rounded-[1.8rem] bg-graphite">
              {thumbOf(feature) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumbOf(feature)!} alt="" loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
              )}
            </div>
            <div>
              <p className="eyebrow">{t("featured", "Featured")}{feature.season && feature.number ? ` · S${feature.season} E${feature.number}` : ""}</p>
              <h2 className="display h-lg mt-3">{feature.title}</h2>
              <p className="mt-3 text-[var(--fg-dim)]">{feature.summary}</p>
              <p className="mono mt-4 text-[var(--fg-faint)]">{fmtDuration(feature.durationSec)}</p>
            </div>
          </Link>
          {rest.length > 0 && <div className="mt-20 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{rest.map((e) => <EpisodeCard key={e.id} ep={e} />)}</div>}
        </>
      ) : (
        <Prelaunch what="Episodes" />
      )}

      <div className="mt-24">
        <p className="eyebrow mb-6">{t("planned-formats", "Planned formats")}</p>
        <ul className="grid gap-px overflow-hidden rounded-[1.6rem] border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
          {FORMATS.map(([t, d]) => (
            <li key={t} className="bg-[var(--bg)] p-7"><h3 className="display text-2xl">{t}</h3><p className="mt-2 text-sm text-[var(--fg-dim)]">{d}</p></li>
          ))}
        </ul>
        <p className="eyebrow mb-3 mt-12">{t("by-industry", "By industry")}</p>
        <ul className="flex flex-wrap gap-3">{industries.map((i) => <li key={i.slug}><LiquidButton href={`/episodes?industry=${i.slug}`} variant="glass">{i.short}</LiquidButton></li>)}</ul>
      </div>
    </PageShell>
  );
}
