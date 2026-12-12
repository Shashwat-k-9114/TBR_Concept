/* Stagecraft: the interactive moments inside the venue.
   Hotspots on real objects, "Whose seat?", the pile-or-room comparison, a 30-second pitch practice,
   hold-to-applaud, the Season 02 casting-call sign-up and sharing. */
import { sound } from "./audio.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------------ hotspots on the set */
const SPOTS = [
  { id: "mic", at: [0, 2.6, -7.6], shots: ["curtain-up", "act-pitch", "finale"], title: "The mic", text: "A few minutes that are yours alone. Then the panel asks the questions." },
  { id: "screen", at: [-3.6, 7.6, -14.7], shots: ["curtain-up", "coming-next"], title: "The big screen", text: "Bring a demo, a deck or a reel. Your work plays here, not in a PDF." },
  { id: "camera", at: [-0.27, 1.8, 4.26], shots: ["rolling"], title: "Filmed for YouTube", text: "Full episodes, standout pitches, panel conversations and behind-the-scenes films, published only with each participant's permission." },
  { id: "panel", at: [-2.7, 1.25, -1.9], shots: ["the-house", "act-pitch"], title: "The panel", text: "Hiring managers and founders. They ask the questions, and they can decide in the room." },
  { id: "house", at: [-5.2, 2.0, 7], shots: ["the-house"], title: "The house", text: "Today the audience, tomorrow the candidate. Season 01 seats were free, with food and goodies." },
  { id: "lamps", at: [3.25, 1.05, -2.0], shots: ["act-pitch"], title: "Belief, made visible", text: "In the show, panelists can say yes in the room. On this set, a lamp lights for each one." },
  { id: "podiums", at: [4.8, 2.6, -10.5], shots: ["disciplines"], title: "Pick your podium", text: "One block per discipline, each with its own panel questions." },
  { id: "frames", at: [-14.8, 4.3, 3.7], shots: ["hall-of-fame"], title: "11 companies", text: "Confirmed internship-recruiting participants in Season 01. Click a frame to visit their site." },
  { id: "certs", at: [-19.6, 2.95, 7.5], shots: ["the-exhibits"], title: "Verifiable", text: "Every Season 01 certificate can be checked online at thebelievingroom.com/verify." },
  { id: "followspot", at: [0, 8.35, 15.3], shots: ["five-doors"], title: "The follow spot", text: "When it finds you, the room is yours. Pick a door below it." },
];

const COVERS = ".shot>.cap, .finale-inner>*, .topbar, .mobile-cta, .practice, .scrubber, .band, .footer, .menu:not([hidden])";
export function createHotspots(exp) {
  const layer = $("#hotspots");
  if (!layer) return { update() {} };
  const items = SPOTS.map((s) => {
    const b = document.createElement("button");
    b.className = "hs";
    b.type = "button";
    b.dataset.cursor = "Explore";
    b.setAttribute("aria-expanded", "false");
    b.innerHTML = `<i class="hs-dot" aria-hidden="true"></i><span class="hs-card"><b>${s.title}</b><span>${s.text}</span></span><span class="sr-only">${s.title}</span>`;
    layer.appendChild(b);
    const open = (v) => { b.classList.toggle("open", v); b.setAttribute("aria-expanded", String(v)); if (v) sound.tick(1500, 0.03); };
    b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") open(true); });
    b.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") open(false); });
    b.addEventListener("click", (e) => { e.stopPropagation(); const v = !b.classList.contains("open"); items.forEach((it) => it.b !== b && it.close()); open(v); });
    b.addEventListener("focus", () => open(true));
    b.addEventListener("blur", () => open(false));
    const v = { x: s.at[0], y: s.at[1], z: s.at[2] };
    return { s, b, v, close: () => open(false), shots: s.shots.map((id) => exp.shotIndex(id)).filter((k) => k !== undefined) };
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".hs")) items.forEach((it) => it.close()); });
  return {
    update(f) {
      let covers = null; // panels on screen, measured once per frame and only when a dot is due
      const covered = (x, y) => {
        if (!covers) covers = $$(COVERS).map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.bottom > 0 && r.top < innerHeight);
        return covers.some((r) => x > r.left - 18 && x < r.right + 18 && y > r.top - 18 && y < r.bottom + 18);
      };
      for (const it of items) {
        const near = it.shots.some((k) => Math.abs(f.u - k) < 0.4);
        if (!near) { if (it.on) { it.on = false; it.b.classList.remove("on"); it.close(); } continue; }
        const p = f.project(it.v);
        // a dot never sits on top of a caption card, the top bar or the mobile button
        const edge = p.x < 22 || p.x > innerWidth - 22 || p.y < 22 || p.y > innerHeight - 22;
        if (!p.visible || edge || (!it.b.classList.contains("open") && covered(p.x, p.y))) { if (it.on) { it.on = false; it.b.classList.remove("on"); } continue; }
        if (!it.on) { it.on = true; it.b.classList.add("on"); }
        it.b.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
        it.b.classList.toggle("flip", p.x > innerWidth * 0.62);
        it.b.classList.toggle("up", p.y > innerHeight * 0.6);
        if (it.b.classList.contains("open")) {
          // keep an open card fully on screen, clear of the top bar and the floating button
          const card = it.card || (it.card = it.b.querySelector(".hs-card"));
          card.style.translate = "0 0";
          const r = card.getBoundingClientRect();
          const dx = r.right > innerWidth - 12 ? innerWidth - 12 - r.right : r.left < 12 ? 12 - r.left : 0;
          const bottomGap = innerWidth <= 760 ? 96 : 16;
          const dy = r.bottom > innerHeight - bottomGap ? innerHeight - bottomGap - r.bottom : r.top < 76 ? 76 - r.top : 0;
          card.style.translate = `${dx.toFixed(0)}px ${dy.toFixed(0)}px`;
        }
      }
    },
  };
}

/* ------------------------------------------------------------------ whose seat is it? */
export function bindSeats(exp) {
  const tabs = $$(".seat-tabs [role=tab]");
  if (!tabs.length) return;
  let active = "candidate";
  const select = (key, focus) => {
    active = key;
    tabs.forEach((t) => {
      const on = t.dataset.seat === key;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    $$(".seat-panel").forEach((p) => (p.hidden = p.id !== `seat-${key}`));
    exp.setPOV(key);
    sound.tick(1100, 0.04);
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(t.dataset.seat));
    t.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      select(n.dataset.seat, true);
    });
  });
  const input = $("#brandInput");
  if (input) input.addEventListener("input", () => exp.setBrand(input.value));
  // entering the section restores the chosen seat (practice may have borrowed the camera)
  new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && exp.setPOV(active)), { threshold: 0.2 }).observe($("#your-seat"));
  exp.setPOV(active);
  return { get active() { return active; } };
}

/* ------------------------------------------------------------------ a pile, or a room? */
export function bindDifference(exp) {
  const box = $(".diff"), range = $("#diffRange");
  if (!box || !range) return;
  let touched = false, raf = 0, lastHalf = 0;
  const set = (v) => {
    box.style.setProperty("--d", v.toFixed(3));
    exp.setDiff(v);
    const half = v > 0.5 ? 1 : 0;
    if (half !== lastHalf) { lastHalf = half; sound.tick(half ? 1300 : 700, 0.04); }
  };
  range.addEventListener("input", () => { touched = true; cancelAnimationFrame(raf); set(range.value / 100); });
  // the first time the section lands, play the move once, then hand it to the visitor
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting) || touched) return;
    io.disconnect();
    if (reduced) { range.value = 100; return set(1); }
    const t0 = performance.now() + 900;
    const step = (now) => {
      if (touched) return;
      const p = Math.max(0, Math.min(1, (now - t0) / 2600));
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      range.value = e * 100; set(e);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }, { threshold: 0.6 });
  io.observe(box);
  set(0);
}

/* ------------------------------------------------------------------ 30-second pitch practice */
export function bindPractice(exp, getSeat) {
  const btn = $("#practiceBtn"), hud = $("#practice"), done = $(".practice-done");
  if (!btn || !hud) return;
  const PROMPTS = [
    [30, "Who are you, and what do you do?"],
    [20, "What have you built or done that proves it?"],
    [10, "Why should this room believe in you?"],
  ];
  let timer = 0, endAt = 0, lastSec = -1;
  const tEl = $(".p-t", hud), qEl = $(".p-q", hud);
  const stop = (finished) => {
    clearInterval(timer); timer = 0;
    hud.hidden = true;
    btn.textContent = "Try the mic · 30 seconds";
    if (finished) {
      exp.setPractice({ secs: 0, prompt: "That's the format. Now imagine a panel listening.", done: true });
      sound.beep(true);
      done && (done.hidden = false);
      setTimeout(() => { exp.setPractice(null); exp.setPOV(getSeat ? getSeat() : null); }, 3800);
    } else { exp.setPractice(null); exp.setPOV(getSeat ? getSeat() : null); }
  };
  btn.addEventListener("click", () => {
    if (timer) return stop(false);
    if (sound.chosen === null) sound.set(true);
    done && (done.hidden = true);
    exp.setPOV("practice");
    hud.hidden = false;
    btn.textContent = "Stop practice";
    endAt = performance.now() + 30000; lastSec = -1;
    sound.clap();
    timer = setInterval(() => {
      const left = Math.max(0, (endAt - performance.now()) / 1000);
      const sec = Math.ceil(left);
      const prompt = (PROMPTS.find(([t]) => sec > t - 10) || PROMPTS[2])[1];
      tEl.textContent = `0:${String(sec).padStart(2, "0")}`;
      qEl.textContent = prompt;
      exp.setPractice({ secs: left, prompt });
      if (sec !== lastSec) { lastSec = sec; if (sec <= 5 && sec > 0) sound.beep(false); }
      // wandering off ends the take
      if (Math.abs(exp.progress - exp.shotIndex("act-stage")) > 0.75) return stop(false);
      if (left <= 0) stop(true);
    }, 100);
  });
  $(".p-stop", hud)?.addEventListener("click", () => stop(false));
}

/* ------------------------------------------------------------------ hold to applaud */
export function bindApplause(exp) {
  const b = $("#applaud");
  if (!b) return;
  let held = false, level = 0, raf = 0, last = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    level += ((held ? 1 : 0) - level) * (1 - Math.exp(-dt * (held ? 1.6 : 3)));
    b.style.setProperty("--lv", level.toFixed(3));
    exp.setApplause(level);
    sound.applause(level);
    if (held || level > 0.01) raf = requestAnimationFrame(loop);
    else { level = 0; exp.setApplause(0); sound.applause(0); b.style.setProperty("--lv", 0); }
  };
  const start = (e) => {
    e && e.preventDefault();
    if (held) return;
    if (sound.chosen === null) sound.set(true);
    held = true; b.classList.add("held");
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  };
  const end = () => { held = false; b.classList.remove("held"); };
  b.addEventListener("pointerdown", start);
  addEventListener("pointerup", end);
  addEventListener("pointercancel", end);
  b.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) start(e); });
  b.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") end(); });
  b.addEventListener("contextmenu", (e) => e.preventDefault());
}

/* ------------------------------------------------------------------ Season 02 casting call */
const LIVE_HOSTS = ["thebelievingroom.com", "www.thebelievingroom.com", "localhost", "127.0.0.1"];
const LIVE = !/[?&]demo\b/.test(location.search) && (LIVE_HOSTS.includes(location.hostname) || (/\.vercel\.app$/.test(location.hostname) && !/^tbr-concept/.test(location.hostname)));
export function bindLead() {
  const f = $("#lead");
  if (!f) return;
  const email = $("#leadEmail", f), consent = $("#leadConsent", f), msg = $(".lead-msg", f), btn = $("button[type=submit]", f);
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = email.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || v.length > 200) { msg.textContent = "Please enter a valid email address."; email.focus(); return; }
    if (!consent.checked) { msg.textContent = "Please tick the box so we can email you."; consent.focus(); return; }
    btn.disabled = true; msg.textContent = "Sending…";
    try {
      let ok = true;
      if (LIVE) {
        const r = await fetch("/api/submit/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "updates", email: v, consentContact: true, website: "" }) });
        ok = r.status === 201 || r.ok;
      } else await new Promise((r) => setTimeout(r, 900));
      if (ok) {
        f.classList.add("sent");
        msg.textContent = LIVE ? "You're on the list. We'll email you when Season 02 casting opens." : "Preview only: nothing was sent from this copy of the site.";
        sound.swell();
      } else { msg.textContent = "That didn't go through. Please try again, or write to connect@thebelievingroom.com."; btn.disabled = false; }
    } catch { msg.textContent = "You seem to be offline. Please try again in a moment."; btn.disabled = false; }
  });
}

/* ------------------------------------------------------------------ share */
export function bindShare() {
  const b = $("#shareBtn");
  if (!b) return;
  b.addEventListener("click", async () => {
    const data = { title: "The Believing Room", text: "A live recruitment show: students pitch on stage, companies decide in the room.", url: "https://www.thebelievingroom.com/" };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); b.dataset.done = "Link copied"; setTimeout(() => delete b.dataset.done, 2200); }
    } catch { /* closed the sheet */ }
  });
}
