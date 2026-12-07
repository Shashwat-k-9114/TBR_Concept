/*
 * The Audition Booth: the site's forms, shot as a live take through a camera viewfinder.
 * Every role posts to the existing Next.js endpoint /api/submit/<form>, with the same fields and rules
 * as the server's zod schemas (src/lib/validation.ts in the main repo).
 */

const CFG = Object.assign(
  {
    api: "", // same origin by default
    // Mirrors src/config/site.ts → submissionsOpen / candidateRegistrationOpen. Flip when Season 02 opens.
    candidateOpen: false,
    audienceOpen: false,
    liveHosts: ["thebelievingroom.com", "www.thebelievingroom.com", "localhost", "127.0.0.1"],
  },
  window.TBR_CONFIG || {},
);
const LIVE = !/[?&]demo\b/.test(location.search) && (CFG.liveHosts.includes(location.hostname) || (/\.vercel\.app$/.test(location.hostname) && !/^tbr-concept/.test(location.hostname)));
const YEAR = new Date().getFullYear();

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const clean = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
const normPhone = (s) => String(s ?? "").replace(/[\s\-()]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 200;
const isUrl = (s) => { if (!/^https?:\/\//i.test(s)) return false; try { new URL(s); return true; } catch { return false; } };

const INDUSTRIES = [
  { value: "it-technology", label: "IT & Technology", sub: "Show them how you build." },
  { value: "finance-accounting", label: "Finance & Accounting", sub: "Make the numbers speak." },
  { value: "sales-marketing", label: "Sales & Marketing", sub: "Sell the idea." },
  { value: "animation-multimedia", label: "Animation & Multimedia", sub: "Let the work move them." },
];
const SPONSOR_INTERESTS = ["Presenting Partner", "Industry Partner", "Community / Supporting Partner", "In-Kind Production Partner", "Advertising or brand visibility", "Not sure yet"];
const BUDGETS = ["Prefer to discuss", "Under ₹50,000", "₹50,000 – ₹1,50,000", "₹1,50,000 – ₹3,00,000", "Above ₹3,00,000", "In-kind contribution only"];
const TERMS = '<a href="https://www.thebelievingroom.com/terms" target="_blank" rel="noopener">participation terms</a>';
const PRIVACY = '<a href="https://www.thebelievingroom.com/privacy" target="_blank" rel="noopener">privacy notice</a>';

/* ------------------------------ field kit -------------------------------- */
const F = {
  text: (name, label, min, max, o = {}) => ({ name, label, type: "text", min, max, required: min > 0, ...o }),
  email: (name = "email", label = "Email", o = {}) => ({ name, label, type: "email", required: true, auto: "email", ...o }),
  phone: (required = true, o = {}) => ({ name: "phone", label: "Mobile number", type: "tel", required, auto: "tel", placeholder: "98xxxxxxxx", ...o }),
  url: (name, label, required = false, o = {}) => ({ name, label, type: "url", required, placeholder: "https://", ...o }),
  area: (name, label, min, max, o = {}) => ({ name, label, type: "textarea", min, max, required: min > 0, ...o }),
  choice: (name, label, options, o = {}) => ({ name, label, type: "choice", options, required: true, ...o }),
  multi: (name, label, options, o = {}) => ({ name, label, type: "multi", options, required: false, ...o }),
  consent: (name, html, required = true) => ({ name, html, type: "consent", required }),
  num: (name, label, min, max, required, o = {}) => ({ name, label, type: "number", nmin: min, nmax: max, required, ...o }),
};

/* --------------------------------- roles --------------------------------- */
const ROLES = {
  candidate: {
    title: "I want to pitch",
    sub: "Apply as a candidate",
    scene: "THE PITCH",
    glyph: "◉",
    takes: () => [
      { q: "Every great pitch starts with a name.", hint: "As it should appear on screen and on your certificate.", fields: [F.text("fullName", "Full name", 2, 120, { auto: "name", placeholder: "Your full name" })] },
      { q: "Where do we send your call sheet?", hint: "We only use these to reach you about the show.", fields: [F.email(), F.phone()] },
      { q: "Where are you learning right now?", fields: [F.text("college", "College or university", 2, 200), F.text("course", "Course or degree", 2, 160, { placeholder: "B.Tech CSE, BBA, MCA…" }), F.num("gradYear", "Graduation year", YEAR - 1, YEAR + 8, true, { placeholder: String(YEAR + 1) })] },
      { q: "Which spotlight is yours?", hint: "Pick the discipline you will pitch in.", fields: [F.choice("industry", "Discipline", INDUSTRIES)] },
      { q: "What can you do that a room should see?", hint: "Skills, tools, crafts. Keep it sharp.", fields: [F.area("skills", "Your skills", 2, 400, { rows: 3, placeholder: "React, Figma, financial modelling, public speaking…" })] },
      { q: "Show us the receipts.", hint: "A résumé link is required. Drive, Dropbox or your own site all work.", fields: [F.url("resumeUrl", "Résumé link", true), F.url("linkedinUrl", "LinkedIn"), F.url("portfolioUrl", "Portfolio or reel"), F.url("githubUrl", "GitHub")] },
      { q: "You have the mic. What's your pitch?", hint: "In a few lines: who you are, what you can do, why a company should believe in you. At least 40 characters.", fields: [F.area("pitchSummary", "Your pitch", 40, 1200, { rows: 6 })] },
      { q: "Anything you've already built or done?", hint: "Internships, projects, clubs, freelance work. Optional, but it helps.", fields: [F.area("experience", "Experience", 0, 1500, { rows: 4 })] },
      {
        q: "The fine print, in plain words.",
        hint: "The show is filmed. You decide what we can publish.",
        fields: [
          F.consent("consentTerms", `I accept the ${TERMS}. I am 18 or older and will carry valid photo ID.`),
          F.consent("consentPrivacy", `I have read the ${PRIVACY}.`),
          F.consent("consentFilming", "I'm comfortable being filmed on stage.", false),
          F.consent("consentPublishPitch", "You may publish my pitch on YouTube and social media.", false),
          F.consent("consentShowNameCollege", "You may show my name and college on screen.", false),
          F.consent("consentPromoClips", "You may use short clips of me in promotion.", false),
          F.consent("consentUpdates", "Email me when the next season opens.", false),
        ],
      },
    ],
    stamp: "Talent detected",
    next: "Our team reviews every application and shortlists for panel fit. If you're shortlisted, you'll hear from us by email with your slot.",
  },
  audience: {
    title: "I want to watch",
    sub: "Reserve an audience seat",
    scene: "THE HOUSE",
    glyph: "◐",
    takes: () => [
      { q: "Who's taking the seat?", fields: [F.text("name", "Your name", 2, 120, { auto: "name" })] },
      { q: "How do we reach you?", fields: [F.email(), F.phone()] },
      { q: "How many seats?", hint: "Bring friends. Today the audience, tomorrow the candidate.", fields: [F.num("quantity", "Seats", 1, 1000, true, { placeholder: "1", stepper: true }), { name: "attendeeNames", label: "Names of the others (one per line)", type: "lines", required: false, when: (d) => +d.quantity > 1 }] },
      {
        q: "Before the doors open.",
        fields: CFG.audienceOpen
          ? [
              F.consent("consentTerms", `I accept the ticket ${TERMS}.`),
              F.consent("consentPrivacy", `I have read the ${PRIVACY}.`),
              F.consent("consentFilming", "I understand the show is filmed and the audience may appear on camera."),
            ]
          : [
              F.consent("consentUpdates", "Email me the moment audience seats open."),
              F.consent("consentPrivacy", `I have read the ${PRIVACY}.`),
            ],
      },
    ],
    stamp: "Seat held",
    next: CFG.audienceOpen ? "Your seat request is in. We'll confirm by email with the date, venue and timings." : "Audience seats for the next season aren't open yet. You're on the list, and you'll be among the first to know.",
  },
  recruiter: {
    title: "I want to hire",
    sub: "Join as a recruiter or panelist",
    scene: "THE PANEL",
    glyph: "◎",
    takes: () => [
      { q: "Which company is walking in?", fields: [F.text("organization", "Organisation", 2, 160, { auto: "organization" })] },
      { q: "Who's our point of contact?", fields: [F.text("contactName", "Your name", 2, 120, { auto: "name" }), F.text("role", "Your role", 2, 120, { placeholder: "Founder, HR lead, Talent partner…" })] },
      { q: "Your work email, please.", fields: [F.email("email", "Work email")] },
      { q: "What kind of talent are you looking for?", fields: [F.choice("industry", "Primary industry", INDUSTRIES), F.choice("mode", "Internship mode", [{ value: "onsite", label: "On-site" }, { value: "remote", label: "Remote" }, { value: "hybrid", label: "Hybrid" }], { compact: true })] },
      { q: "Which roles might you hire for?", hint: "Rough is fine. Nothing is published without your confirmation.", fields: [F.area("functions", "Internship functions", 3, 400, { rows: 3, placeholder: "Frontend intern, growth intern, financial analyst…" }), F.num("openings", "Expected openings (optional)", 0, 5000, false), F.text("compensation", "Stipend or compensation (optional)", 0, 300)] },
      { q: "How would you like to be in the room?", fields: [F.multi("interests", "Also interested in", ["Be a panelist", "Sponsor / brand visibility", "Appear on the show or podcast"]), F.area("message", "Anything else (optional)", 0, 2000, { rows: 3 })] },
    ],
    stamp: "Partner signal received",
    next: "We review every recruiter enquiry personally and reply by email. Your company is named publicly only after you confirm.",
  },
  college: {
    title: "I want to bring my campus",
    sub: "Partner as a college",
    scene: "THE CAMPUS",
    glyph: "▣",
    takes: () => [
      { q: "Which institution are you from?", fields: [F.text("institution", "Institution", 2, 200), F.text("city", "City", 2, 100)] },
      { q: "Who's our point of contact?", fields: [F.text("contactName", "Your name", 2, 120, { auto: "name" }), F.text("role", "Your role", 2, 120, { placeholder: "Training & Placement Officer, Dean…" })] },
      { q: "How do we reach you?", fields: [F.email(), F.phone(false, { label: "Phone (optional)" })] },
      { q: "What would you like to do together?", fields: [F.multi("interests", "Interested in", ["Send students to pitch", "Coordinated registrations", "Campus outreach", "Host a screening round"]), F.num("studentCount", "Roughly how many students? (optional)", 0, 100000, false)] },
      { q: "Anything we should know?", fields: [F.area("message", "Message (optional)", 0, 2000, { rows: 4 })] },
    ],
    stamp: "Campus on the map",
    next: "We'll write back to plan the next step, whether that's a briefing, a screening round or hosting a show.",
  },
  sponsor: {
    title: "I want to back the show",
    sub: "Sponsor or partner",
    scene: "THE BACKERS",
    glyph: "✦",
    takes: () => [
      { q: "Who's backing the show?", fields: [F.text("organization", "Organisation", 2, 160), F.choice("category", "You are", [
        { value: "business", label: "A business or brand" }, { value: "recruitment_company", label: "A recruitment or staffing company" },
        { value: "education", label: "An education or training provider" }, { value: "media_brand", label: "A media or content partner" },
        { value: "individual", label: "An individual supporter" }, { value: "other", label: "Something else" }], { compact: true })] },
      { q: "Who's our point of contact?", fields: [F.text("contactName", "Your name", 2, 120, { auto: "name" }), F.text("role", "Your role (optional)", 0, 120)] },
      { q: "How do we reach you?", fields: [F.email(), F.phone(false, { label: "Phone (optional)" })] },
      { q: "What kind of partnership?", fields: [F.choice("interest", "Partnership", SPONSOR_INTERESTS.map((v) => ({ value: v, label: v })), { compact: true }), F.choice("budgetRange", "Budget (optional)", BUDGETS.map((v) => ({ value: v, label: v })), { compact: true, required: false })] },
      { q: "Tell us what you have in mind.", fields: [F.area("message", "Message (optional)", 0, 3000, { rows: 4 })] },
      { q: "Two quick confirmations.", fields: [F.consent("consentContact", "You may contact me about this enquiry."), F.consent("consentNoGuarantee", "I understand no reach, audience size or outcome is guaranteed.")] },
    ],
    stamp: "Backer on board",
    next: "Partnership amounts are shared in conversation. We'll reply with the prospectus and a time to talk.",
  },
  contact: {
    title: "I just want to say hello",
    sub: "Questions, media, anything",
    scene: "THE GREEN ROOM",
    glyph: "✉",
    takes: () => [
      { q: "Who's this?", fields: [F.text("name", "Your name", 2, 120, { auto: "name" }), F.email()] },
      { q: "What's it about?", fields: [F.choice("topic", "Topic", [
        { value: "students", label: "I'm a student" }, { value: "audience", label: "Audience tickets" }, { value: "companies", label: "I represent a company" },
        { value: "colleges", label: "I represent a college" }, { value: "media", label: "Media or collaboration" }, { value: "other", label: "Something else" }], { compact: true })] },
      { q: "Go ahead, the mic is on.", fields: [F.area("message", "Message", 10, 3000, { rows: 6 })] },
    ],
    stamp: "Message received",
    next: "A real person reads every message. Expect a reply by email.",
  },
};
const ROLE_ORDER = ["candidate", "audience", "recruiter", "college", "sponsor", "contact"];

/* ------------------------------ validation ------------------------------- */
function validate(f, d) {
  if (f.when && !f.when(d)) return "";
  const v = d[f.name];
  const L = f.label || "This";
  switch (f.type) {
    case "text": case "textarea": {
      const s = clean(v);
      if (!s && f.required) return `${L.replace(/ \(optional\)$/, "")} is required`;
      if (s && f.min && s.length < f.min) return `Needs at least ${f.min} characters (${s.length} so far)`;
      if (s.length > f.max) return `Keep it under ${f.max} characters`;
      return "";
    }
    case "email": return isEmail(clean(v).toLowerCase()) ? "" : "Enter a valid email address";
    case "tel": {
      const s = normPhone(v);
      if (!s && !f.required) return "";
      return /^[6-9]\d{9}$/.test(s) ? "" : "Enter a valid 10-digit Indian mobile number";
    }
    case "url": {
      const s = clean(v);
      if (!s) return f.required ? `${L} is required` : "";
      return s.length <= 300 && isUrl(s) ? "" : "Use a full link starting with https://";
    }
    case "number": {
      const s = String(v ?? "").trim();
      if (!s) return f.required ? `${L} is required` : "";
      const n = Number(s);
      if (!Number.isInteger(n)) return "Use a whole number";
      if (n < f.nmin || n > f.nmax) return f.name === "gradYear" ? `Use a year between ${f.nmin} and ${f.nmax}` : `Use a number between ${f.nmin} and ${f.nmax}`;
      return "";
    }
    case "choice": return !v && f.required !== false ? "Pick one to continue" : "";
    case "consent": return f.required && !v ? "Please tick this to continue" : "";
    case "lines": {
      const arr = String(v || "").split("\n").map(clean).filter(Boolean);
      if (arr.some((n) => n.length < 2 || n.length > 120)) return "Each name should be 2 to 120 characters";
      return "";
    }
    default: return "";
  }
}

/* ------------------------------- payloads -------------------------------- */
const s = (v) => clean(v);
const opt = (v) => clean(v);
function payload(role, d) {
  const b = (k) => !!d[k];
  switch (role) {
    case "candidate":
      return {
        fullName: s(d.fullName), email: s(d.email).toLowerCase(), phone: normPhone(d.phone), college: s(d.college), course: s(d.course),
        gradYear: Number(d.gradYear), industry: d.industry, skills: s(d.skills), portfolioUrl: opt(d.portfolioUrl), githubUrl: opt(d.githubUrl),
        linkedinUrl: opt(d.linkedinUrl), resumeUrl: s(d.resumeUrl), pitchSummary: s(d.pitchSummary), experience: opt(d.experience),
        consentTerms: b("consentTerms"), consentPrivacy: b("consentPrivacy"), consentFilming: b("consentFilming"), consentPublishPitch: b("consentPublishPitch"),
        consentShowNameCollege: b("consentShowNameCollege"), consentPromoClips: b("consentPromoClips"),
      };
    case "audience":
      return {
        name: s(d.name), email: s(d.email).toLowerCase(), phone: normPhone(d.phone), quantity: Number(d.quantity || 1),
        attendeeNames: String(d.attendeeNames || "").split("\n").map(clean).filter(Boolean),
        consentTerms: b("consentTerms"), consentPrivacy: b("consentPrivacy"), consentFilming: b("consentFilming"),
      };
    case "recruiter":
      return {
        organization: s(d.organization), contactName: s(d.contactName), role: s(d.role), email: s(d.email).toLowerCase(), industry: d.industry,
        functions: s(d.functions), openings: d.openings === "" || d.openings == null ? "" : Number(d.openings), mode: d.mode,
        compensation: opt(d.compensation), interests: d.interests || [], message: opt(d.message),
      };
    case "college":
      return {
        institution: s(d.institution), city: s(d.city), contactName: s(d.contactName), role: s(d.role), email: s(d.email).toLowerCase(),
        phone: d.phone ? normPhone(d.phone) : "", studentCount: d.studentCount === "" || d.studentCount == null ? "" : Number(d.studentCount),
        interests: d.interests || [], message: opt(d.message),
      };
    case "sponsor":
      return {
        organization: s(d.organization), contactName: s(d.contactName), role: opt(d.role), email: s(d.email).toLowerCase(),
        phone: d.phone ? normPhone(d.phone) : "", interest: d.interest, category: d.category, budgetRange: d.budgetRange || "",
        message: opt(d.message), consentContact: b("consentContact"), consentNoGuarantee: b("consentNoGuarantee"),
      };
    case "contact":
      return { name: s(d.name), email: s(d.email).toLowerCase(), topic: d.topic, message: s(d.message) };
  }
}
const FORM_OF = { candidate: "candidate", audience: "audience", recruiter: "company", college: "college", sponsor: "sponsor", contact: "contact" };

function summaryText(role, d) {
  const takes = ROLES[role].takes();
  const lines = [];
  for (const t of takes) for (const f of t.fields) {
    if (f.type === "consent") { if (d[f.name]) lines.push(`✓ ${f.html.replace(/<[^>]+>/g, "")}`); continue; }
    const v = Array.isArray(d[f.name]) ? d[f.name].join(", ") : d[f.name];
    if (v !== undefined && v !== "" && v !== null) lines.push(`${f.label}: ${f.type === "choice" ? labelOf(f, v) : v}`);
  }
  return lines.join("\n");
}
const labelOf = (f, v) => (f.options || []).find((o) => (o.value ?? o) === v)?.label ?? v;

/* --------------------------------- net ----------------------------------- */
async function post(form, body) {
  const res = await fetch(`${CFG.api}/api/submit/${form}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, website: "" }),
  });
  let json = {};
  try { json = await res.json(); } catch {}
  return { status: res.status, ...json };
}

async function submit(role, d) {
  if (!LIVE) {
    await new Promise((r) => setTimeout(r, 1400));
    return { ok: true, ref: null, preview: true };
  }
  // seasons not yet open: keep the details safe as an early entry instead of losing them
  if (role === "candidate" && !CFG.candidateOpen) return early(role, d, "students");
  if (role === "audience" && !CFG.audienceOpen) return early(role, d, "audience");
  const r = await post(FORM_OF[role], payload(role, d));
  if (r.status === 403 && r.error === "closed" && (role === "candidate" || role === "audience")) return early(role, d, role === "candidate" ? "students" : "audience");
  return r.status === 201 ? { ok: true, ref: r.ref } : { ok: false, ...r };
}
async function early(role, d, topic) {
  const name = s(d.fullName || d.name);
  const email = s(d.email).toLowerCase();
  const head = role === "candidate" ? "EARLY APPLICATION for the next season (submitted from the Audition Booth)" : "AUDIENCE SEAT REQUEST for the next season (submitted from the Audition Booth)";
  const message = `${head}\n\n${summaryText(role, d)}`.slice(0, 3000);
  const r = await post("contact", { name, email, topic, message });
  if (d.consentUpdates) await post("waitlist", { kind: role === "candidate" ? "student" : "audience", name, email, consentContact: true }).catch(() => {});
  return r.status === 201 ? { ok: true, ref: null, early: true } : { ok: false, ...r };
}

/* ------------------------------ the booth -------------------------------- */
export function createBooth({ onOpen, onClose } = {}) {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = new URL(__BOOTH_CSS__, import.meta.url).href;
  document.head.appendChild(css);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = document.createElement("div");
  el.className = "booth";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "boothQ");
  el.hidden = true;
  el.innerHTML = `
    <div class="b-bg" aria-hidden="true"><i class="b-beam"></i><i class="b-haze h1"></i><i class="b-haze h2"></i><i class="b-grain"></i><i class="b-scan"></i></div>
    <div class="vf" aria-hidden="true">
      <i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>
      <div class="hud top"><span class="recd"><b></b>REC <em class="tc">00:00:00:00</em></span><span class="hud-mid">THE BELIEVING ROOM · AUDITION</span><span class="takeno">STANDBY</span></div>
      <div class="hud bot"><span class="meter">${"<i></i>".repeat(14)}<em>dB</em></span><span class="strip"></span><span class="spec">ISO 800 · 1/48 · 24 FPS · 4K</span></div>
      <i class="thirds"></i>
    </div>
    <button class="b-close" type="button" aria-label="Close the audition booth"><span>Cut</span> ✕</button>
    <button class="b-sound" type="button" aria-pressed="false" aria-label="Sound effects">♪ <span>off</span></button>
    <div class="b-stage">
      <form class="b-form" novalidate autocomplete="on"></form>
    </div>
    <div class="slate" aria-hidden="true">
      <div class="sl-stick"></div>
      <div class="sl-body">
        <div class="sl-row"><span>PROD.</span><b>THE BELIEVING ROOM</b></div>
        <div class="sl-row sl-3"><div><span>SCENE</span><b class="sl-scene">—</b></div><div><span>TAKE</span><b class="sl-take">1</b></div><div><span>ROLL</span><b>S02</b></div></div>
        <div class="sl-row"><span>DIRECTOR</span><b>YOU</b><span>DATE</span><b class="sl-date"></b></div>
      </div>
    </div>
    <p class="b-live sr-only" aria-live="polite"></p>`;
  document.body.appendChild(el);

  const form = el.querySelector(".b-form");
  const tcEl = el.querySelector(".tc");
  const takeEl = el.querySelector(".takeno");
  const strip = el.querySelector(".strip");
  const bars = [...el.querySelectorAll(".meter i")];
  const slate = el.querySelector(".slate");
  const live = el.querySelector(".b-live");
  el.querySelector(".sl-date").textContent = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" }).toUpperCase();

  let role = null;
  let takes = [];
  let step = -1; // -1 = choose role, takes.length = playback/review
  const data = {};
  let level = 0;
  let raf = 0;
  let t0 = 0;
  let sound = false;
  let actx = null;
  let busy = false;
  let lastFocus = null;

  /* ---- sound: a synthesized clapper, off by default ---- */
  function clack() {
    if (!sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const len = 0.09 * actx.sampleRate;
      const buf = actx.createBuffer(1, len, actx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
      const src = actx.createBufferSource();
      src.buffer = buf;
      const bp = actx.createBiquadFilter();
      bp.type = "bandpass"; bp.frequency.value = 1800; bp.Q.value = 0.8;
      const g = actx.createGain(); g.gain.value = 0.9;
      src.connect(bp).connect(g).connect(actx.destination);
      src.start();
    } catch {}
  }
  el.querySelector(".b-sound").addEventListener("click", (e) => {
    sound = !sound;
    e.currentTarget.setAttribute("aria-pressed", String(sound));
    e.currentTarget.querySelector("span").textContent = sound ? "on" : "off";
    clack();
  });

  /* ---- HUD loop ---- */
  function hud(t) {
    raf = requestAnimationFrame(hud);
    const el2 = (t - t0) / 1000;
    const f = Math.floor((el2 % 1) * 24), sec = Math.floor(el2) % 60, min = Math.floor(el2 / 60) % 60, hr = Math.floor(el2 / 3600);
    const p = (n) => String(n).padStart(2, "0");
    tcEl.textContent = `${p(hr)}:${p(min)}:${p(sec)}:${p(f)}`;
    level *= 0.92;
    const base = 0.08 + Math.sin(el2 * 2.1) * 0.03;
    bars.forEach((b, i) => {
      const v = Math.max(0, Math.min(1, base + level * (0.55 + 0.45 * Math.sin(el2 * 9 + i * 0.7)) - i * 0.03));
      b.style.transform = `scaleY(${0.12 + v})`;
      b.classList.toggle("hot", v > 0.75 && i > 10);
    });
  }
  form.addEventListener("input", () => (level = Math.min(1.1, level + 0.35)));

  /* ---- transitions ---- */
  function slateIn(sceneName, takeNo) {
    el.querySelector(".sl-scene").textContent = sceneName;
    el.querySelector(".sl-take").textContent = takeNo;
    if (reduced) return Promise.resolve();
    slate.classList.remove("go");
    void slate.offsetWidth;
    slate.classList.add("go");
    setTimeout(clack, 330);
    return new Promise((r) => setTimeout(r, 520));
  }

  function setStrip() {
    const n = takes.length + 1;
    strip.innerHTML = step < 0 ? "" : Array.from({ length: n }, (_, i) => `<i class="${i < step ? "done" : i === step ? "now" : ""}"></i>`).join("");
    takeEl.textContent = step < 0 ? "STANDBY" : step >= takes.length ? "PLAYBACK" : `TAKE ${String(step + 1).padStart(2, "0")}/${String(takes.length).padStart(2, "0")}`;
  }

  /* ---- renderers ---- */
  function fieldHTML(f) {
    if (f.when && !f.when(data)) return "";
    const id = `bf-${f.name}`;
    const v = data[f.name] ?? "";
    const req = f.required ? "" : ' <small>optional</small>';
    const lab = f.label && /optional/i.test(f.label) ? esc(f.label) : esc(f.label || "") + (f.type === "consent" ? "" : req);
    switch (f.type) {
      case "textarea":
        return `<label class="fx fx-area" data-f="${f.name}"><span class="fl">${lab}</span>
          <textarea id="${id}" name="${f.name}" rows="${f.rows || 4}" maxlength="${f.max}" placeholder="${esc(f.placeholder || "")}">${esc(v)}</textarea>
          <span class="fmeta"><em class="err" id="${id}-e"></em><span class="cnt">${String(v).length}/${f.max}</span></span></label>`;
      case "lines":
        return `<label class="fx fx-area" data-f="${f.name}"><span class="fl">${lab}</span>
          <textarea id="${id}" name="${f.name}" rows="3" placeholder="One name per line">${esc(v)}</textarea><span class="fmeta"><em class="err" id="${id}-e"></em></span></label>`;
      case "choice":
        return `<fieldset class="fx fx-choice ${f.compact ? "compact" : ""}" data-f="${f.name}"><legend class="fl">${lab}</legend><div class="opts">${f.options
          .map((o) => {
            const val = o.value ?? o;
            return `<label class="opt"><input type="radio" name="${f.name}" value="${esc(val)}" ${v === val ? "checked" : ""}><span><b>${esc(o.label ?? o)}</b>${o.sub ? `<i>${esc(o.sub)}</i>` : ""}</span></label>`;
          })
          .join("")}</div><em class="err" id="${id}-e"></em></fieldset>`;
      case "multi":
        return `<fieldset class="fx fx-choice compact" data-f="${f.name}"><legend class="fl">${lab}</legend><div class="opts">${f.options
          .map((o) => `<label class="opt"><input type="checkbox" name="${f.name}" value="${esc(o)}" ${(data[f.name] || []).includes(o) ? "checked" : ""}><span><b>${esc(o)}</b></span></label>`)
          .join("")}</div></fieldset>`;
      case "consent":
        return `<label class="fx fx-consent ${f.required ? "req" : ""}" data-f="${f.name}"><input type="checkbox" name="${f.name}" ${v ? "checked" : ""}><span class="box" aria-hidden="true"></span><span class="ct">${f.html}${f.required ? "" : ' <small>optional</small>'}</span><em class="err" id="${id}-e"></em></label>`;
      case "number":
        return `<label class="fx" data-f="${f.name}"><span class="fl">${lab}</span>
          <span class="numrow">${f.stepper ? `<button type="button" class="stp" data-d="-1" aria-label="Fewer">−</button>` : ""}<input id="${id}" name="${f.name}" type="number" inputmode="numeric" min="${f.nmin}" max="${f.nmax}" value="${esc(v)}" placeholder="${esc(f.placeholder || "")}">${f.stepper ? `<button type="button" class="stp" data-d="1" aria-label="More">+</button>` : ""}</span>
          <em class="err" id="${id}-e"></em></label>`;
      default: {
        const type = f.type === "tel" ? "tel" : f.type === "email" ? "email" : f.type === "url" ? "url" : "text";
        const im = f.type === "tel" ? ' inputmode="tel"' : f.type === "email" ? ' inputmode="email"' : f.type === "url" ? ' inputmode="url"' : "";
        return `<label class="fx" data-f="${f.name}"><span class="fl">${lab}</span>
          <input id="${id}" name="${f.name}" type="${type}"${im} value="${esc(v)}" ${f.max ? `maxlength="${f.max}"` : ""} ${f.auto ? `autocomplete="${f.auto}"` : ""} placeholder="${esc(f.placeholder || "")}" aria-describedby="${id}-e">
          <em class="err" id="${id}-e"></em></label>`;
      }
    }
  }

  function render(dir = 1) {
    setStrip();
    let html = "";
    if (step < 0) {
      html = `<div class="take take-roles">
        <p class="cue">SCENE 00 · CASTING CALL</p>
        <h2 id="boothQ" class="q">Who walks into the room today?</h2>
        <p class="hint">Pick your door. Everything after this is one short take at a time.</p>
        <div class="roles">${ROLE_ORDER.map((k) => `<button type="button" class="role" data-role="${k}"><span class="rg">${ROLES[k].glyph}</span><b>${ROLES[k].title}</b><i>${ROLES[k].sub}</i></button>`).join("")}</div>
      </div>`;
    } else if (step < takes.length) {
      const t = takes[step];
      const R = ROLES[role];
      const early = (role === "candidate" && !CFG.candidateOpen && step === 0) ? `<p class="note">Season 02 applications open soon. Apply now and your details are saved as an early application.</p>` : "";
      html = `<div class="take">
        <p class="cue">SCENE · ${R.scene} &nbsp;/&nbsp; TAKE ${String(step + 1).padStart(2, "0")}</p>
        <h2 id="boothQ" class="q">${esc(t.q)}</h2>
        ${t.hint ? `<p class="hint">${esc(t.hint)}</p>` : ""}${early}
        <div class="fields">${t.fields.map(fieldHTML).join("")}</div>
        <div class="nav">
          <button type="button" class="btn-b back">← ${step === 0 ? "Change door" : "Previous take"}</button>
          <button type="submit" class="btn-b next">${step === takes.length - 1 ? "Playback" : "Next take"} <kbd>↵</kbd></button>
        </div>
      </div>`;
    } else {
      const R = ROLES[role];
      const rows = [];
      takes.forEach((t, ti) =>
        t.fields.forEach((f) => {
          if (f.when && !f.when(data)) return;
          let v = data[f.name];
          if (f.type === "consent") { if (!v) return; v = "Yes"; }
          if (Array.isArray(v)) v = v.join(", ");
          if (f.type === "choice") v = labelOf(f, v);
          if (v === undefined || v === "") return;
          const lab = f.type === "consent" ? f.html.replace(/<[^>]+>/g, "") : f.label;
          rows.push(`<div class="pb-row"><dt>${esc(lab)}</dt><dd>${esc(v)}</dd><button type="button" class="pb-edit" data-take="${ti}">Retake</button></div>`);
        }),
      );
      html = `<div class="take take-review">
        <p class="cue">SCENE · ${R.scene} &nbsp;/&nbsp; PLAYBACK</p>
        <h2 id="boothQ" class="q">Watch it back.</h2>
        <p class="hint">Check everything once. When you're happy, roll camera.</p>
        <dl class="pb">${rows.join("")}</dl>
        <p class="err form-err" role="alert"></p>
        <div class="nav">
          <button type="button" class="btn-b back">← Previous take</button>
          <button type="submit" class="btn-b next roll-btn"><span class="rd"></span> Roll camera</button>
        </div>
        ${LIVE ? "" : `<p class="note">Preview copy: on thebelievingroom.com this sends to your team's sheet. Here it only plays the scene.</p>`}
      </div>`;
    }
    form.innerHTML = html;
    const take = form.firstElementChild;
    if (!reduced && dir !== 0) take.classList.add(dir > 0 ? "enter" : "enter-back");
    const first = form.querySelector("input:not([type=hidden]),textarea,button.role");
    if (first && !matchMedia("(pointer: coarse)").matches) setTimeout(() => first.focus({ preventScroll: true }), reduced ? 0 : 420);
    else form.querySelector(".q")?.setAttribute("tabindex", "-1"), form.querySelector(".q")?.focus({ preventScroll: true });
    el.querySelector(".b-stage").scrollTop = 0;
    live.textContent = form.querySelector(".q")?.textContent || "";
  }

  async function go(next, dir = 1) {
    if (busy) return;
    busy = true;
    const label = next < 0 ? "CASTING" : ROLES[role]?.scene || "";
    const takeNo = next < 0 ? "0" : next >= takes.length ? "PB" : String(next + 1);
    form.classList.add("leaving");
    await slateIn(label, takeNo);
    step = next;
    form.classList.remove("leaving");
    render(dir);
    busy = false;
  }

  /* ---- data binding ---- */
  form.addEventListener("input", (e) => {
    const t = e.target;
    if (!t.name) return;
    if (t.type === "checkbox" && form.querySelectorAll(`input[name="${t.name}"]`).length > 1) {
      data[t.name] = [...form.querySelectorAll(`input[name="${t.name}"]:checked`)].map((x) => x.value);
    } else if (t.type === "checkbox") data[t.name] = t.checked;
    else data[t.name] = t.value;
    const box = t.closest(".fx");
    box?.classList.remove("bad");
    const cnt = box?.querySelector(".cnt");
    if (cnt) cnt.textContent = `${t.value.length}/${t.maxLength}`;
    if (t.name === "quantity" && step >= 0 && takes[step].fields.some((f) => f.when)) {
      const keep = t.selectionStart;
      const has = !!form.querySelector('[data-f="attendeeNames"]');
      if ((+t.value > 1) !== has) { render(0); const q = form.querySelector('[name="quantity"]'); q?.focus(); try { q.setSelectionRange(keep, keep); } catch {} }
    }
  });
  form.addEventListener("change", (e) => {
    if (e.target.type === "radio") {
      data[e.target.name] = e.target.value;
      e.target.closest(".fx")?.classList.remove("bad");
      level = 1;
    }
  });
  form.addEventListener("click", (e) => {
    const r = e.target.closest(".role");
    if (r) {
      role = r.dataset.role;
      takes = ROLES[role].takes();
      if (role === "audience" && data.quantity == null) data.quantity = "1";
      return go(0);
    }
    const st = e.target.closest(".stp");
    if (st) {
      const inp = st.parentElement.querySelector("input");
      const n = Math.max(+inp.min || 1, Math.min(+inp.max || 999, (+inp.value || 1) + +st.dataset.d));
      inp.value = n;
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (e.target.closest(".back")) return step === 0 ? go(-1, -1) : go(step - 1, -1);
    const ed = e.target.closest(".pb-edit");
    if (ed) return go(+ed.dataset.take, -1);
  });
  form.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName === "TEXTAREA" && !(e.metaKey || e.ctrlKey)) return;
    if (e.key === "Enter" && e.target.type !== "submit" && e.target.tagName !== "BUTTON") {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  function checkTake() {
    let firstBad = null;
    for (const f of takes[step].fields) {
      const err = validate(f, data);
      const box = form.querySelector(`[data-f="${f.name}"]`);
      if (!box) continue;
      const em = box.querySelector(".err");
      if (em) em.textContent = err;
      box.classList.toggle("bad", !!err);
      if (err && !firstBad) firstBad = box;
    }
    if (firstBad) {
      (firstBad.querySelector("input,textarea") || firstBad).focus({ preventScroll: false });
      firstBad.animate?.([{ transform: "translateX(0)" }, { transform: "translateX(-8px)" }, { transform: "translateX(6px)" }, { transform: "translateX(0)" }], { duration: 320 });
      live.textContent = firstBad.querySelector(".err")?.textContent || "";
      return false;
    }
    return true;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy || step < 0) return;
    if (step < takes.length) {
      if (!checkTake()) return;
      return go(step + 1);
    }
    // playback → roll camera
    busy = true;
    const btn = form.querySelector(".roll-btn");
    btn.disabled = true;
    btn.innerHTML = '<span class="rd on"></span> Rolling…';
    let r;
    try {
      r = await submit(role, data);
    } catch {
      r = { ok: false, error: "network" };
    }
    busy = false;
    if (r.ok) return detected(r);
    btn.disabled = false;
    btn.innerHTML = '<span class="rd"></span> Roll camera';
    const msg = form.querySelector(".form-err");
    if (r.error === "validation" && r.fields) {
      const bad = Object.keys(r.fields)[0];
      const ti = takes.findIndex((t) => t.fields.some((f) => f.name === bad.split(".")[0]));
      msg.textContent = `${r.fields[bad]}. Taking you back to fix it…`;
      if (ti >= 0) setTimeout(() => go(ti, -1), 1300);
      return;
    }
    const mail = `mailto:connect@thebelievingroom.com?subject=${encodeURIComponent(ROLES[role].sub)}&body=${encodeURIComponent(summaryText(role, data))}`;
    msg.innerHTML = `${esc(r.message || "We couldn't send that just now.")} <a href="${mail}">Open an email with your answers filled in</a>.`;
  });

  /* ---- the payoff ---- */
  function detected(r) {
    const R = ROLES[role];
    const who = data.fullName || data.name || data.contactName || data.organization || "You";
    const extra = [];
    if (role === "candidate" && data.industry) extra.push(["Discipline", labelOf({ options: INDUSTRIES }, data.industry)]);
    if (data.organization && role !== "candidate") extra.push(["Representing", data.organization]);
    if (data.institution) extra.push(["Campus", data.institution]);
    if (r.ref) extra.push(["Reference", r.ref]);
    const nextLine = r.early ? (role === "candidate" ? "Season 02 applications aren't open yet, so we've saved yours as an early application. We'll be in touch when casting opens." : R.next) : R.next;
    takeEl.textContent = "WRAP";
    strip.innerHTML = "";
    form.innerHTML = `<div class="detected">
      <div class="lock" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="stamp" data-t="${esc(R.stamp)}">${esc(R.stamp)}</p>
      <h2 id="boothQ" class="who">${esc(who)}</h2>
      <p class="nextline">${esc(nextLine)}</p>
      ${r.ref ? `<p class="ref">Your reference <b>${esc(r.ref)}</b>. Keep it handy.</p>` : ""}
      ${r.preview ? `<p class="note">Preview only: nothing was sent from this copy of the site.</p>` : ""}
      <div class="credits" aria-hidden="true"><div class="roll">
        <p class="cr-pre">The Believing Room presents</p>
        <p><span>Starring</span><b>${esc(who)}</b></p>
        ${extra.map(([k, v]) => `<p><span>${esc(k)}</span><b>${esc(v)}</b></p>`).join("")}
        <p><span>Scene</span><b>${esc(R.scene)}</b></p>
        <p><span>Produced by</span><b>The Believing Room Team</b></p>
        <p class="cr-end">Where Opportunity Meets Belief.</p>
      </div></div>
      <div class="nav center"><button type="button" class="btn-b next done-btn">Back to the show</button>
      <a class="btn-b back" href="https://youtube.com/@thebelievingroom" target="_blank" rel="noopener">Subscribe on YouTube</a></div>
    </div>`;
    clack();
    setTimeout(clack, 180);
    form.querySelector(".done-btn").addEventListener("click", () => { close(); reset(); });
    form.querySelector(".who").setAttribute("tabindex", "-1");
    form.querySelector(".who").focus({ preventScroll: true });
    live.textContent = `${R.stamp}. ${nextLine}`;
  }
  function reset() {
    for (const k of Object.keys(data)) delete data[k];
    role = null; takes = []; step = -1;
  }

  /* ---- open / close ---- */
  function open(r) {
    lastFocus = document.activeElement;
    el.hidden = false;
    document.documentElement.classList.add("booth-open");
    requestAnimationFrame(() => el.classList.add("on"));
    t0 = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(hud);
    if (r && ROLES[r] && r !== role) { role = r; takes = ROLES[r].takes(); step = 0; if (r === "audience" && data.quantity == null) data.quantity = "1"; }
    else if (!role) step = -1;
    slateIn(step < 0 ? "CASTING" : ROLES[role].scene, step < 0 ? "0" : String(step + 1));
    render();
    onOpen && onOpen();
  }
  function close() {
    el.classList.remove("on");
    document.documentElement.classList.remove("booth-open");
    cancelAnimationFrame(raf);
    setTimeout(() => { el.hidden = true; }, reduced ? 0 : 500);
    onClose && onClose();
    lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
  }
  el.querySelector(".b-close").addEventListener("click", close);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;
    const f = [...el.querySelectorAll('button:not([disabled]),a[href],input,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });

  return { open, close };
}
