/* The Believing Room: page conductor.
   Scroll is the dolly grip: it drives the scripted camera through the venue (experience.js).
   Captions, counters, the slate, the menu and the audition booth live here. */
import Lenis from "lenis";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
const small = Math.min(screen.width, screen.height) < 760 || innerWidth < 760;
const lowCores = (navigator.hardwareConcurrency || 8) <= 4;
const lowMem = (navigator.deviceMemory || 8) <= 4;
const tier = /[?&]tier=high/.test(location.search) ? "high" : /[?&]tier=low/.test(location.search) ? "low" : small || !finePointer || lowCores || lowMem ? "low" : "high";

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 0.9, touchMultiplier: 1.4, anchors: { offset: 0 } });
  const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}

/* ---------- intro slate ---------- */
let exp = null;
const intro = $("#intro");
let introGone = false;
const dropIntro = () => {
  if (introGone) return;
  introGone = true;
  intro.classList.add("gone");
  setTimeout(() => $$(".hero .reveal").forEach((el, i) => setTimeout(() => el.classList.add("in"), i * 140)), 200);
};
setTimeout(dropIntro, reduced ? 200 : 2600); // the poster is a still of the cold open, so nobody waits behind the slate

/* ---------- the venue, loaded after first paint ---------- */
function webglOK() {
  try { const c = document.createElement("canvas"); return !!c.getContext("webgl2"); } catch { return false; }
}
const saveData = navigator.connection && navigator.connection.saveData;
const bar = $(".intro-bar");
const loadPill = $(".venue-load"), loadPct = $(".venue-load b");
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
        const pct = Math.round(12 + p * 80);
        bar && bar.style.setProperty("--p", `${pct}%`);
        loadPill && loadPill.style.setProperty("--p", `${pct}%`);
        loadPct && (loadPct.textContent = `${pct}%`);
      },
      onFirstFrame: () => {
        bar && bar.style.setProperty("--p", "100%");
        document.documentElement.classList.add("stage-ready");
        setTimeout(dropIntro, reduced ? 0 : 450);
      },
      onDoor: (role) => openBooth(role),
      onLink: (url) => window.open(url, "_blank", "noopener"),
    });
    onScroll();
  } catch (e) {
    console.warn("The venue could not load; showing the still.", e);
    loadPill && loadPill.remove();
    dropIntro();
  }
}
(window.requestIdleCallback || ((f) => setTimeout(f, 40)))(boot, { timeout: 500 });

/* ---------- split headings into words ---------- */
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

/* ---------- scroll → shot ---------- */
const chapters = $$("[data-ch]").map((el) => ({ el, i: +el.dataset.ch, name: el.dataset.slate || "" }));
const faqBand = $("#faq");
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
const topbar = $("#topbar");
const mobileCta = $("#mobileCta");
const slate = $("#slate");
const slateSc = $(".slate-sc"), slateName = $(".slate-name"), tc = $("#tc");
const letterbox = $(".letterbox");
const heroInner = $(".hero-inner");
let finaleVisible = false;
new IntersectionObserver((es) => { finaleVisible = es.some((e) => e.isIntersecting); onScroll(); }).observe($("#step-in .btn-lg"));
let ticking = false, covered = false, lastSc = -1;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    if (!anchors.length) measure();
    const u = shotAt(scrollY);
    if (exp) {
      exp.setProgress(u);
      const r = faqBand.getBoundingClientRect();
      const nowCovered = r.top <= 0;
      if (nowCovered !== covered) { covered = nowCovered; exp.pause(covered); }
    }
    const sc = Math.round(u);
    if (sc !== lastSc) {
      lastSc = sc;
      slateSc.textContent = `SC ${String(sc).padStart(2, "0")}`;
      slateName.textContent = chapters[sc] ? chapters[sc].name : "";
    }
    // anamorphic bars for the cold open and the finale on wide screens
    const bars = innerWidth > 900 ? Math.max(0, 1 - u * 1.6) + Math.max(0, (u - 12.5) * 2) : 0;
    letterbox.style.setProperty("--lb", `${Math.min(1, bars) * 0.55 * Math.max(0, (innerHeight - innerWidth / 2.39) / 2)}px`);
    slate.style.opacity = faqBand.getBoundingClientRect().top < innerHeight ? 0 : 1;
    const max = document.documentElement.scrollHeight - innerHeight;
    topbar.style.setProperty("--sp", max > 0 ? (scrollY / max).toFixed(4) : 0);
    topbar.classList.toggle("solid", scrollY > 40);
    document.body.classList.toggle("scrolled", scrollY > 60);
    heroInner.style.setProperty("--hero-fade", Math.max(0, 1 - scrollY / (innerHeight * 0.42)).toFixed(3));
    mobileCta.classList.toggle("show", scrollY > innerHeight * 0.7 && !finaleVisible && u < 12.6);
    if (scrollY > 20) dropIntro();
  });
}
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", () => { measure(); onScroll(); });
addEventListener("load", () => { measure(); onScroll(); });
measure();

// a running timecode on the slate
const t0 = performance.now();
(function runTc() {
  const s = (performance.now() - t0) / 1000;
  tc.textContent = `00:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(Math.floor(s) % 60).padStart(2, "0")}:${String(Math.floor(s * 25) % 25).padStart(2, "0")}`;
  setTimeout(runTc, 80);
})();

/* ---------- reveals + counters ---------- */
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("in");
      io.unobserve(e.target);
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

/* ---------- pointer: look around, and touch the set ---------- */
const interactive = "a,button,input,select,textarea,label,summary,details,.cap,.topbar,.menu,.mobile-cta,.footer,.faq";
let hoverQueued = false, lastMove = null;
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
  });
}, { passive: true });
document.addEventListener("click", (e) => {
  if (!exp || e.target.closest(interactive) || e.target.closest("[data-audition]")) return;
  if (exp.click(e.clientX, e.clientY)) e.preventDefault();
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
