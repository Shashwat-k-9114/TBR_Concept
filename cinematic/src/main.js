/* The Believing Room: page conductor.
   Scroll is the dolly grip: it drives the scripted camera through the venue (experience.js).
   Captions, the scene scrubber, sound, hotspots, the seat switcher, the menu and the booth are wired here. */
import Lenis from "lenis";
import { sound } from "./audio.js";
import { createCursor, scramble, splitTitle, createScrubber, bindSoundButton } from "./ui.js";
import { createHotspots, bindSeats, bindDifference, bindPractice, bindApplause, bindLead, bindShare } from "./stagecraft.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
const small = Math.min(screen.width, screen.height) < 760 || innerWidth < 760;
const lowCores = (navigator.hardwareConcurrency || 8) <= 4;
const lowMem = (navigator.deviceMemory || 8) <= 4;
// The full-fat venue (ambient occlusion, multisampling, sheen, higher resolution) is only for real graphics cards.
// Most laptops have the processor's built-in graphics; screen size and cores don't show that, the GPU's name does.
function strongGPU() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    if (/Intel|UHD|Iris|HD Graphics|SwiftShader|llvmpipe|Basic Render|Mali|Adreno|PowerVR|Apple GPU|Vega \d|Radeon\(TM\) Graphics|Radeon Graphics/i.test(name)) return false;
    return /NVIDIA|GeForce|RTX|GTX|Quadro|Radeon (RX|Pro)|Apple M\d+ (Pro|Max|Ultra)/i.test(name);
  } catch { return false; }
}
const tier = /[?&]tier=high/.test(location.search) ? "high" : /[?&]tier=low/.test(location.search) ? "low" : small || !finePointer || lowCores || lowMem || !strongGPU() ? "low" : "high";

/* ---------- smooth scroll ---------- */
let lenis = null;
// Phones keep the browser's own touch scrolling: it runs off the main thread and has the momentum people expect.
// Smoothing is only for wheels and trackpads.
if (!reduced && finePointer) {
  lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 0.9, touchMultiplier: 1.4, anchors: { offset: 0 } });
  const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}

/* ---------- the director: forwards to the 3D venue once it exists ---------- */
let exp = null, uNow = 0;
const director = {
  setPOV: (k) => exp && exp.setPOV(k),
  setBrand: (t) => exp && exp.setBrand(t),
  setPractice: (p) => exp && exp.setPractice(p),
  setDiff: (v) => exp && exp.setDiff(v),
  setApplause: (v) => exp && exp.setApplause(v),
  shotIndex: (id) => (exp ? exp.shotIndex(id) : { "act-stage": 6 }[id]),
  get progress() { return exp ? exp.progress : uNow; },
};

/* ---------- opening: a counter, then the house curtain parts ---------- */
const intro = $("#intro");
const introNum = $("#introNum");
const bar = $(".intro-bar");
const loadPill = $(".venue-load"), loadPct = $(".venue-load b");
let introGone = false, loadP = 0, shownP = 0;
// Seen it already this session? Then the slate is a blink, not a wait.
let seen = false;
try { seen = sessionStorage.getItem("tbr-intro") === "1"; sessionStorage.setItem("tbr-intro", "1"); } catch { /* private mode */ }
const SLATE_MS = reduced ? 150 : seen ? 350 : 1100;
(function count() {
  if (introGone) return;
  // the count reaches 100 by the time the slate lifts, whatever the network is doing: the poster still is already painted underneath
  shownP += (Math.max(loadP, Math.min(1, performance.now() / SLATE_MS)) - shownP) * 0.25;
  introNum.textContent = String(Math.min(100, Math.round(shownP * 100))).padStart(2, "0");
  bar && bar.style.setProperty("--p", `${Math.min(100, Math.round(shownP * 100))}%`);
  requestAnimationFrame(count);
})();
const dropIntro = () => {
  if (introGone) return;
  introGone = true;
  introNum.textContent = "100";
  intro.classList.add("done");
  if (seen) intro.classList.add("quick");
  setTimeout(() => intro.classList.add("gone"), reduced ? 0 : seen ? 60 : 160);
  setTimeout(() => $$(".hero .reveal").forEach((el, i) => setTimeout(() => el.classList.add("in"), i * 90)), reduced ? 0 : seen ? 200 : 420);
  bootSoon();
};
setTimeout(dropIntro, SLATE_MS); // the poster is a still of the cold open, so nobody waits behind the slate

/* ---------- the venue, loaded after first paint ---------- */
function webglOK() {
  try { const c = document.createElement("canvas"); return !!c.getContext("webgl2"); } catch { return false; }
}
const saveData = navigator.connection && navigator.connection.saveData;
let hotspots = null;
async function boot() {
  if (!webglOK() || saveData) { loadPill && loadPill.remove(); return dropIntro(); }
  try {
    bar && bar.style.setProperty("--p", "12%");
    const { createExperience } = await import("./experience.js");
    exp = await createExperience($("#stage"), {
      tier,
      reducedMotion: reduced,
      base: new URL("../", import.meta.url).href,
      onProgress: (p) => {
        loadP = p;
        const pct = Math.round(12 + p * 80);
        loadPill && loadPill.style.setProperty("--p", `${pct}%`);
        loadPct && (loadPct.textContent = `${pct}%`);
      },
      onFirstFrame: () => {
        bar && bar.style.setProperty("--p", "100%");
        document.documentElement.classList.add("stage-ready");
        setTimeout(dropIntro, reduced ? 0 : 120);
      },
      onDoor: (role) => openBooth(role),
      onLink: (url) => window.open(url, "_blank", "noopener"),
      onFrame: (f) => hotspots && hotspots.update(f),
    });
    hotspots = createHotspots(exp);
    if (seats) exp.setPOV(seats.active);
    onScroll();
  } catch (e) {
    console.warn("The venue could not load; showing the still.", e);
    loadPill && loadPill.remove();
    dropIntro();
  }
}
// The scripts and the venue files are already downloading (modulepreload and preload hints in the head).
// Building the scene is heavy main-thread work, so it starts only after the slate has lifted: visitors see the
// page at once, with the poster still of the opening shot, and the live venue fades in over it a moment later.
let booted = false;
function startBoot() { if (booted) return; booted = true; boot(); }
function bootSoon() {
  setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(startBoot, { timeout: 500 }) : setTimeout(startBoot, 150)), tier === "high" ? 60 : 200);
}

/* ---------- type: split headings into words, the title into letters ---------- */
$$(".split-words").forEach((el) => {
  let i = 0;
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.appendChild(document.createTextNode(" "));
          const w = document.createElement("span");
          w.className = "w";
          const inner = document.createElement("span");
          inner.style.setProperty("--i", i++);
          inner.textContent = part;
          w.appendChild(inner);
          frag.appendChild(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== "BR") walk(child);
    });
  };
  el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
  walk(el);
});
splitTitle($("#h-hero"));

/* ---------- interface ---------- */
const cursor = createCursor();
bindSoundButton();
// a returning visitor who left sound on gets it back on their first touch
if (sound.chosen === "on") {
  const resume = () => { sound.set(true); removeEventListener("pointerdown", resume); removeEventListener("keydown", resume); };
  addEventListener("pointerdown", resume, { once: true });
  addEventListener("keydown", resume, { once: true });
}

/* ---------- scroll → shot ---------- */
const chapters = $$("[data-ch]").map((el) => ({ el, i: +el.dataset.ch, name: el.dataset.slate || "" }));
const FINALE = chapters.length - 1;
const faqBand = $("#gallery") || $("#faq"); // the first light/dark band covers the 3D stage
let anchors = [];
function measure() {
  anchors = chapters.map(({ el, i }) => {
    const r = el.getBoundingClientRect();
    const top = r.top + scrollY;
    return { i, mid: i === 0 ? innerHeight * 0.5 : top + r.height * 0.5 };
  });
}
function shotAt(y) {
  const c = y + innerHeight * 0.5;
  if (c <= anchors[0].mid) return 0;
  for (let k = 0; k < anchors.length - 1; k++) {
    const a = anchors[k], b = anchors[k + 1];
    if (c >= a.mid && c <= b.mid) return a.i + (b.i - a.i) * ((c - a.mid) / (b.mid - a.mid));
  }
  return anchors[anchors.length - 1].i;
}
const scrubber = createScrubber(chapters, {
  onJump: (k) => {
    const a = anchors[k];
    if (!a) return;
    const y = Math.max(0, a.mid - innerHeight * 0.5);
    lenis ? lenis.scrollTo(y, { duration: 1.6 }) : scrollTo({ top: y, behavior: reduced ? "auto" : "smooth" });
  },
});
const topbar = $("#topbar");
const mobileCta = $("#mobileCta");
const letterbox = $(".letterbox");
const heroInner = $(".hero-inner");
let finaleVisible = false;
new IntersectionObserver((es) => { finaleVisible = es.some((e) => e.isIntersecting); onScroll(); }).observe($("#step-in .btn-lg"));
let ticking = false, covered = false, lastSc = -1, swept = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    if (!anchors.length) measure();
    const u = shotAt(scrollY);
    uNow = u;
    const faqTop = faqBand.getBoundingClientRect().top;
    if (exp) {
      exp.setProgress(u);
      const nowCovered = faqTop <= 0;
      if (nowCovered !== covered) { covered = nowCovered; exp.pause(covered); }
    }
    scrubber.update(u);
    scrubber.hidden = faqTop < innerHeight * 0.9;
    const sc = Math.round(u);
    if (sc !== lastSc) {
      if (lastSc !== -1) sound.tick(520, 0.02);
      if (sc === FINALE && lastSc < FINALE) sound.swell();
      lastSc = sc;
    }
    // the house curtain: its sweep is heard once each time it opens
    if (u > 0.18 && !swept) { swept = true; sound.sweep(); }
    if (u < 0.05) swept = false;
    // anamorphic bars for the cold open and the finale on wide screens
    const bars = innerWidth > 900 ? Math.max(0, 1 - u * 1.6) + Math.max(0, (u - (FINALE - 0.5)) * 2) : 0;
    letterbox.style.setProperty("--lb", `${Math.min(1, bars) * 0.55 * Math.max(0, (innerHeight - innerWidth / 2.39) / 2)}px`);
    const max = document.documentElement.scrollHeight - innerHeight;
    topbar.style.setProperty("--sp", max > 0 ? (scrollY / max).toFixed(4) : 0);
    topbar.classList.toggle("solid", scrollY > 40);
    document.body.classList.toggle("scrolled", scrollY > 60);
    heroInner.style.setProperty("--hero-fade", Math.max(0, 1 - scrollY / (innerHeight * 0.42)).toFixed(3));
    mobileCta.classList.toggle("show", scrollY > innerHeight * 0.7 && !finaleVisible && u < FINALE - 0.4);
    if (scrollY > 20) dropIntro();
  });
}
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", () => { measure(); onScroll(); });
addEventListener("load", () => { measure(); onScroll(); });
measure();

/* ---------- reveals, decoding labels, counters ---------- */
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("in");
      io.unobserve(e.target);
      $$(".kicker", e.target).forEach((k) => scramble(k));
      $$("[data-count]", e.target).forEach(countUp);
    }
  },
  { rootMargin: "0px 0px -8% 0px", threshold: 0.1 },
);
$$(".reveal").forEach((el) => !el.closest(".hero") && io.observe(el));
function countUp(el) {
  const to = +el.dataset.count;
  if (reduced) return (el.textContent = to);
  const start = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - start) / 1600);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 4)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- the stage's interactive moments ---------- */
const seats = bindSeats(director);
bindDifference(director);
bindPractice(director, () => (seats ? seats.active : null));
bindApplause(director);
bindLead();
bindShare();

/* ---------- pointer: look around, and touch the set ---------- */
const interactive = "a,button,input,select,textarea,label,summary,details,.cap,.topbar,.menu,.mobile-cta,.footer,.faq,.scrubber,.hs,.practice";
const LABEL = { door: "Enter", frame: "Visit", doc: "Read", plinth: "Read" };
let hoverQueued = false, lastMove = null, lastHover = null;
addEventListener("pointermove", (e) => {
  if (finePointer && exp && !reduced) exp.setPointer((e.clientX / innerWidth - 0.5) * 2, -(e.clientY / innerHeight - 0.5) * 2);
  lastMove = e;
  if (hoverQueued || !exp || !finePointer) return;
  hoverQueued = true;
  requestAnimationFrame(() => {
    hoverQueued = false;
    const over = lastMove.target.closest && lastMove.target.closest(interactive);
    const h = over ? null : exp.hover(lastMove.clientX, lastMove.clientY);
    document.body.classList.toggle("can-click", !!h);
    cursor.label(h ? LABEL[h] || null : null);
    if (h && h !== lastHover) sound.tick(1800, 0.02);
    lastHover = h;
  });
}, { passive: true });
document.addEventListener("click", (e) => {
  if (!exp || e.target.closest(interactive) || e.target.closest("[data-audition]")) return;
  if (exp.click(e.clientX, e.clientY)) { e.preventDefault(); sound.tick(900, 0.05); }
});

if (finePointer && !reduced) {
  $$(".magnetic").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px,${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
    });
    b.addEventListener("pointerleave", () => (b.style.transform = ""));
  });
}

/* ---------- menu ---------- */
const menuBtn = $("#menuBtn");
const menu = $("#menu");
function setMenu(open) {
  menuBtn.setAttribute("aria-expanded", String(open));
  menu.hidden = !open;
  document.body.style.overflow = open ? "hidden" : "";
  if (lenis) open ? lenis.stop() : lenis.start();
}
menuBtn.addEventListener("click", () => setMenu(menu.hidden));
menu.addEventListener("click", (e) => { if (e.target.closest("a,button")) setMenu(false); });

/* ---------- FAQ: one open at a time ---------- */
$$(".faq details").forEach((d) =>
  d.addEventListener("toggle", () => { if (d.open) $$(".faq details").forEach((o) => o !== d && (o.open = false)); }),
);

/* ---------- the audition booth ---------- */
let booth = null;
async function openBooth(role) {
  exp && exp.flash(0.35);
  sound.clap();
  if (!booth) {
    const mod = await import("./audition.js");
    booth = mod.createBooth({
      onOpen: () => { lenis && lenis.stop(); exp && setTimeout(() => exp.pause(true), 700); },
      onClose: () => { lenis && lenis.start(); if (exp) { covered = false; exp.pause(false); onScroll(); } },
    });
  }
  booth.open(role);
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-audition]");
  if (!t) return;
  e.preventDefault();
  openBooth(t.dataset.audition || null);
});
const deep = { "#apply": "candidate", "#watch": "audience", "#hire": "recruiter", "#colleges": "college", "#sponsor": "sponsor", "#contact": "contact" };
if (deep[location.hash]) setTimeout(() => openBooth(deep[location.hash]), 900);
$$("[data-audition]").forEach((b) => b.addEventListener("pointerenter", () => import("./audition.js"), { once: true }));

/* ---------- from the room: CMS gallery, loaded on approach ---------- */
{
  const band = $("#gallery");
  if (band) {
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      import("./gallery.js").then((m) => m.mountGallery());
    }, { rootMargin: "900px 0px" });
    io.observe(band);
  }
}
