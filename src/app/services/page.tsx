import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";
import { LiquidButton } from "@/components/liquid/LiquidButton";
import { Reveal } from "@/components/liquid/Reveal";
import { PRICE_SHORT } from "@/config/site";

export const metadata: Metadata = {
  title: "Services for students, colleges and companies",
  description: "What The Believing Room offers: live pitching and a talent pool for students, campus shows and participation reports for colleges, panel seats and brokered introductions for companies.",
  alternates: { canonical: "/services" },
};

type Svc = { t: string; d: string; live: boolean };
const GROUPS: { id: string; who: string; title: string; lede: string; items: Svc[]; cta: [string, string]; more: [string, string] }[] = [
  {
    id: "students", who: "For students and graduates", title: "Be seen, not sorted.",
    lede: "Portals sort you by keywords. We put you in front of the people who hire and let your work do the talking.",
    items: [
      { t: "A live pitch on the show", d: "A few minutes on stage in front of a recruiter panel, then their questions. Filmed, with your consent for every use.", live: true },
      { t: "A talent pool profile", d: "Your pitch recording, panel notes and work samples in one profile recruiters browse. They never see your contact details; we ask you first.", live: true },
      { t: "Panel feedback and a certificate", d: "Written feedback from the panel and a certificate anyone can verify, whatever the result.", live: true },
      { t: "Pitch readiness sessions", d: "Structure, speaking and handling hard questions, in small groups before a show.", live: false },
      { t: "Mock panels", d: "A rehearsal with real interviewers and honest notes, before you face the real thing.", live: false },
    ],
    cta: ["/register/candidate", "Apply to pitch"], more: ["/blog?for=students", "Guides for students"],
  },
  {
    id: "colleges", who: "For colleges and placement cells", title: "Your students, in the room.",
    lede: "A format that rewards preparation, brings recruiters to your students, and leaves you with records you can file.",
    items: [
      { t: "A show on your campus", d: "A filmed Believing Room on your stage with a recruiter panel. Your students pitch; you host.", live: true },
      { t: "Screening rounds", d: "We shortlist your students for the next show, by discipline.", live: true },
      { t: "Campus view", d: "A private dashboard of your students' applications, attendance, results and panel feedback, with a downloadable participation report.", live: true },
      { t: "Readiness workshops", d: "Sessions that prepare students to speak, present and answer a panel.", live: false },
      { t: "Year-round hiring partnership", d: "A standing route from your campus to the companies on our panels, between shows.", live: false },
    ],
    cta: ["/for-colleges#enquiry", "Talk to us about your campus"], more: ["/blog?for=colleges", "Guides for colleges"],
  },
  {
    id: "companies", who: "For companies and recruiters", title: "Hire on what you saw.",
    lede: "Watch people think on their feet, then let us broker the conversation. Fewer, better candidates, and no inbox flood.",
    items: [
      { t: "A seat on the panel", d: "Hear shortlisted candidates pitch live, ask your own questions, and decide in the room or after.", live: true },
      { t: "Talent pool access", d: "Browse every candidate who has pitched: recordings, panel notes, skills and work samples. Shortlist the ones you like.", live: true },
      { t: "Brokered introductions", d: "Ask for an introduction, an interview or a résumé. We ask the candidate and connect you; nobody is cold-messaged.", live: true },
      { t: "Employer branding and sponsorship", d: "Agreed credits across shows and episodes, and partnership tiers at The Alignment Room 2027.", live: true },
      { t: "Hiring partner retainer", d: "We run early-career hiring for you across shows and campuses.", live: false },
    ],
    cta: ["/for-recruiters", "Join a panel or get access"], more: ["/sponsors#alignment-room", "The Alignment Room 2027"],
  },
];

export default function Services() {
  return (
    <PageShell eyebrow="Services" title={<>What we do, <em>for whom.</em></>} lede={`Three ways to use The Believing Room. Live means you can start now; planned means it is being built. ${PRICE_SHORT}; we publish prices before taking any payment.`}>
      <nav aria-label="Jump to" className="mb-14 flex flex-wrap gap-2">
        {GROUPS.map((g) => <a key={g.id} href={`#${g.id}`} className="chip">{g.who.replace("For ", "")}</a>)}
      </nav>
      {GROUPS.map((g) => (
        <section key={g.id} id={g.id} aria-labelledby={`${g.id}-h`} className="mb-24 scroll-mt-28 border-t border-[var(--fg)] pt-14">
          <Reveal>
            <p className="eyebrow">{g.who}</p>
            <h2 id={`${g.id}-h`} className="display h-lg mt-4 max-w-[18ch]">{g.title}</h2>
            <p className="lede mt-5 max-w-[60ch]">{g.lede}</p>
          </Reveal>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {g.items.map((s) => (
              <article key={s.t} className="rounded-[1.3rem] border border-[var(--line)] p-6">
                <p className="eyebrow" style={{ color: s.live ? "var(--accent)" : "var(--fg-faint)" }}>{s.live ? "Live" : "Planned"}</p>
                <h3 className="display mt-3 text-2xl">{s.t}</h3>
                <p className="mt-3 text-[var(--fg-dim)]">{s.d}</p>
              </article>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <LiquidButton href={g.cta[0]} variant="primary" size="lg">{g.cta[1]}</LiquidButton>
            <LiquidButton href={g.more[0]} variant="glass" size="lg">{g.more[1]}</LiquidButton>
          </div>
        </section>
      ))}
      <p className="text-[var(--fg-dim)]">Already working with us? <Link className="underline" href="/portal/login">Sign in to your portal</Link>.</p>
    </PageShell>
  );
}
