import { LiquidButton } from "@/components/liquid/LiquidButton";
import { Reveal } from "@/components/liquid/Reveal";

/**
 * The Alignment Room 2027, from the sponsorship prospectus (Dec 2026). Tiers and inclusions only: fees are shared on request.
 * Everything here is planned; the copy says so wherever a number could be read as a promise.
 */
const TIERS: [string, string, string][] = [
  ["Presenting Partner", "One available", "Name above the title on every surface, three minutes of opening remarks, category exclusivity, 12 delegate passes and first access to the research briefing."],
  ["Principal Partner", "Two available", "Co-host one main-stage session, stage-wall and badge presence, 8 passes and a private research briefing for your team."],
  ["Knowledge & Research Partner", "One available", "Underwrite the State of Alignment 2027 study. Method credit on the report, no editorial control, 6 passes."],
  ["Recruitment Zone Partner", "One available", "Brand the interview pods and consultation lounge, with matchmaking priority and 6 passes."],
  ["Gold Partner", "Four available", "Presence on the stage wall, programme and microsite, with 4 passes."],
  ["Programme Partner", "Two available", "Co-design one breakout behind an editorial firewall, with 4 passes."],
  ["Category Partner", "One per category", "Skilling, HR-tech, EdTech or BFSI, with category exclusivity and 3 passes."],
  ["Delegate Experience Partner", "One available", "Kits, badges and lanyards carry your brand, with 2 passes."],
  ["Exhibition booth", "Twelve booths", "A furnished, branded booth in the foyer every delegate walks through, with 2 passes."],
  ["Institution Showcase Table", "Sixteen tables", "Open to every institution on identical terms. No institution can buy a better position than another."],
];

const GAINS: [string, string][] = [
  ["Access", "Curated meetings with institution heads and hiring leaders, and matchmaking in the delegate app."],
  ["Insight", "An early briefing on the State of Alignment 2027 findings, with a cut for your sector."],
  ["Credibility", "Association with a neutral, on-the-record format. Editorial independence is protected in writing."],
  ["Talent", "Consent-based introductions to campus programmes, and a route into TBR shows across the year."],
];

const PROMISES = [
  "Partners do not choose speakers, questions or findings.",
  "We guarantee deliverables, not hires.",
  "Personal data reaches you only with the individual's explicit consent.",
  "If the date moves, fees move with it or are refunded, less third-party costs already spent on your deliverables.",
  "A fulfilment report within 15 working days: meetings held, consented leads, content and coverage, counted rather than estimated.",
];

export function AlignmentRoom() {
  return (
    <section id="alignment-room" aria-labelledby="ar-h" className="mt-28 border-t border-[var(--fg)] pt-16 scroll-mt-28">
      <Reveal>
        <p className="eyebrow">Planned summit · Thursday 4 March 2027 · New Delhi, venue to be confirmed</p>
        <h2 id="ar-h" className="display h-lg mt-4 max-w-[18ch]">The Alignment Room 2027</h2>
        <p className="lede mt-5 max-w-[62ch]">
          Two ecosystems, one room, on the record. A one-day leadership summit by The Believing Room for NCR&apos;s university leaders and corporate hiring leaders.
          Every problem raised gets an owner, a date and a public follow-up, and the day includes a live Believing Room showcase.
        </p>
      </Reveal>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {[["150", "university leaders: vice-chancellors, directors, deans, placement heads"], ["150", "hiring leaders: CHROs, talent-acquisition heads, GCC leaders"], ["50", "policy, associations, skilling bodies, researchers and media"]].map(([n, d]) => (
          <div key={d} className="rounded-[1.2rem] border border-[var(--line)] p-6"><p className="display text-5xl">{n}</p><p className="mt-2 text-[var(--fg-dim)]">{d}</p></div>
        ))}
      </div>
      <p className="mt-3 text-sm text-[var(--fg-faint)]">Invitation only. These are target seats, not confirmed attendance; we report the actual mix after the event.</p>

      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {GAINS.map(([t, d]) => <div key={t} className="rounded-[1.2rem] border border-[var(--line)] p-6"><p className="eyebrow">{t}</p><p className="mt-3">{d}</p></div>)}
      </div>

      <h3 className="display mt-16 text-3xl">Partnership tiers</h3>
      <p className="mt-3 max-w-[60ch] text-[var(--fg-dim)]">Fees are shared in the rate card on request. If the final venue changes the configuration, the rate card is reissued before anything is signed.</p>
      <div className="mt-8 divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {TIERS.map(([name, avail, inc]) => (
          <div key={name} className="grid gap-2 py-5 sm:grid-cols-[15rem_9rem_1fr] sm:gap-6">
            <p className="display text-xl">{name}</p><p className="text-sm text-[var(--fg-faint)] sm:pt-1">{avail}</p><p className="text-[var(--fg-dim)]">{inc}</p>
          </div>
        ))}
      </div>

      <div className="mt-12 grid gap-8 rounded-[1.4rem] border border-[var(--accent)] p-7 sm:p-10 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="eyebrow">One available</p>
          <h3 className="display mt-3 text-3xl">Founding Ecosystem Partner</h3>
          <p className="mt-3 text-[var(--fg-dim)]">One partner for the whole year, not just one day.</p>
        </div>
        <ul className="grid gap-2">
          <li>Principal-level presence at The Alignment Room 2027</li>
          <li>Named partner of four TBR recruitment shows across 2027</li>
          <li>An annual research partnership with two releases</li>
          <li>Two seats on every recruiter panel in those shows</li>
        </ul>
      </div>

      <h3 className="display mt-14 text-2xl">Terms written down before you sign</h3>
      <ul className="mt-5 grid gap-2 sm:grid-cols-2">{PROMISES.map((p) => <li key={p} className="text-[var(--fg-dim)]">{p}</li>)}</ul>

      <div className="mt-10 flex flex-wrap gap-3">
        <LiquidButton href="/sponsors?interest=The%20Alignment%20Room%202027#enquiry" variant="primary" size="lg">Request the rate card</LiquidButton>
        <LiquidButton href="/contact" variant="glass" size="lg">Ask a question</LiquidButton>
      </div>
      <p className="mt-4 text-sm text-[var(--fg-faint)]">Planned event. Speakers, partners and venue are subject to confirmation. Tell us which audience matters to you and we propose a placement in writing within two working days.</p>
    </section>
  );
}
