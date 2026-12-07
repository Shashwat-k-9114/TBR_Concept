/* Interface craft: the custom cursor, decoding labels, the scene scrubber (an edit timeline),
   the split hero title and the sound button. */
import { sound } from "./audio.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

/* ------------------------------------------------------------------ cursor */
export function createCursor() {
  if (!finePointer || reduced) return { label() {}, set() {} };
  const el = document.createElement("div");
  el.className = "cursor";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<i class="c-dot"></i><i class="c-ring"><span></span></i>`;
  document.body.appendChild(el);
  document.documentElement.classList.add("has-cursor");
  const dot = $(".c-dot", el), ring = $(".c-ring", el), text = $(".c-ring span", el);
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, label3d = null, domLabel = null, overLink = false;
  addEventListener("pointermove", (e) => {
    x = e.clientX; y = e.clientY;
    const t = e.target.closest ? e.target.closest("[data-cursor],a,button,input,select,textarea,summary,label") : null;
    domLabel = t && t.dataset ? t.dataset.cursor || null : null;
    overLink = !!t && !domLabel;
    paint();
  }, { passive: true });
  // scrolling moves content under a still pointer: look again
  let sq = false;
  addEventListener("scroll", () => {
    if (sq) return; sq = true;
    requestAnimationFrame(() => {
      sq = false;
      const under = document.elementFromPoint(x, y);
      const t = under && under.closest ? under.closest("[data-cursor],a,button,input,select,textarea,summary,label") : null;
      domLabel = t && t.dataset ? t.dataset.cursor || null : null;
      overLink = !!t && !domLabel;
      paint();
    });
  }, { passive: true });
  addEventListener("pointerdown", () => el.classList.add("down"));
  addEventListener("pointerup", () => el.classList.remove("down"));
  document.addEventListener("pointerleave", () => el.classList.add("out"));
  document.addEventListener("pointerenter", () => el.classList.remove("out"));
  function paint() {
    const lab = domLabel || label3d;
    el.classList.toggle("label", !!lab);
    el.classList.toggle("link", overLink && !lab);
    if (lab && text.textContent !== lab) text.textContent = lab;
  }
  (function loop() {
    rx += (x - rx) * 0.2; ry += (y - ry) * 0.2;
    dot.style.transform = `translate(${x}px,${y}px)`;
    ring.style.transform = `translate(${rx}px,${ry}px)`;
    requestAnimationFrame(loop);
  })();
  return { label(l) { label3d = l; paint(); } };
}

/* ------------------------------------------------------------------ decoding text */
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·/";
export function scramble(el, dur = 750) {
  if (reduced || el.dataset.scrambled) return;
  el.dataset.scrambled = "1";
  const nodes = [];
  const walk = (n) => n.childNodes.forEach((c) => (c.nodeType === 3 ? c.textContent.trim() && nodes.push({ n: c, t: c.textContent }) : walk(c)));
  walk(el);
  const t0 = performance.now();
  (function frame(now) {
    const p = Math.min(1, (now - t0) / dur);
    nodes.forEach(({ n, t }) => {
      const k = Math.floor(t.length * p);
      n.textContent = t.slice(0, k) + [...t.slice(k)].map((ch) => (ch === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join("");
    });
    if (p < 1) requestAnimationFrame(frame);
    else nodes.forEach(({ n, t }) => (n.textContent = t));
  })(t0);
}

/* ------------------------------------------------------------------ hero title, letter by letter */
export function splitTitle(h1) {
  if (!h1) return;
  let i = 0;
  const walk = (node) => [...node.childNodes].forEach((c) => {
    if (c.nodeType === 3) {
      // letters are grouped per word, so a narrow screen wraps between words, never inside one
      const frag = document.createDocumentFragment();
      c.textContent.split(/(\s+)/).forEach((word) => {
        if (!word) return;
        if (/^\s+$/.test(word)) return frag.appendChild(document.createTextNode(" "));
        const w = document.createElement("span");
        w.className = "lw";
        [...word].forEach((ch) => {
          const s = document.createElement("span");
          s.className = "lt"; s.style.setProperty("--i", i++); s.textContent = ch;
          w.appendChild(s);
        });
        frag.appendChild(w);
      });
      c.replaceWith(frag);
    } else if (c.nodeType === 1 && !c.classList.contains("sr-only")) walk(c);
  });
  h1.setAttribute("aria-label", h1.textContent.replace(/\s+/g, " ").trim());
  walk(h1);
}

/* ------------------------------------------------------------------ the scene scrubber */
export function createScrubber(chapters, { onJump } = {}) {
  const nav = $("#scrubber");
  if (!nav) return { update() {} };
  const n = chapters.length;
  nav.innerHTML = `
    <div class="sb-meta"><span class="sb-sc">SC 00</span><span class="sb-name"></span><span class="sb-tc">00:00:00:00</span></div>
    <div class="sb-track"><i class="sb-fill"></i><i class="sb-head"></i>
      ${chapters.map((c, k) => `<button class="sb-tick" style="--x:${(k / (n - 1)) * 100}%" data-k="${k}" aria-label="Scene ${k}: ${c.name}"><span>${String(k).padStart(2, "0")} · ${c.name}</span></button>`).join("")}
    </div>`;
  const fill = $(".sb-fill", nav), head = $(".sb-head", nav), sc = $(".sb-sc", nav), name = $(".sb-name", nav), tc = $(".sb-tc", nav);
  const ticks = $$(".sb-tick", nav);
  nav.addEventListener("click", (e) => {
    const b = e.target.closest(".sb-tick");
    if (!b) return;
    sound.tick(900, 0.04);
    onJump && onJump(+b.dataset.k);
  });
  ticks.forEach((b) => b.addEventListener("pointerenter", () => sound.tick(1700, 0.015)));
  const t0 = performance.now();
  setInterval(() => {
    const s = (performance.now() - t0) / 1000;
    tc.textContent = `00:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(Math.floor(s) % 60).padStart(2, "0")}:${String(Math.floor(s * 25) % 25).padStart(2, "0")}`;
  }, 80);
  let lastK = -1;
  return {
    update(u) {
      const p = Math.max(0, Math.min(1, u / (n - 1)));
      fill.style.transform = `scaleX(${p})`;
      head.style.left = `${p * 100}%`;
      const k = Math.round(u);
      if (k !== lastK) {
        lastK = k;
        sc.textContent = `SC ${String(k).padStart(2, "0")}`;
        name.textContent = chapters[k] ? chapters[k].name : "";
        ticks.forEach((t, j) => t.classList.toggle("on", j === k));
        ticks.forEach((t, j) => t.classList.toggle("past", j < k));
      }
    },
    set hidden(v) { nav.classList.toggle("hide", v); },
  };
}

/* ------------------------------------------------------------------ the sound button */
export function bindSoundButton() {
  $$(".sound-btn").forEach((b) => {
    b.addEventListener("click", () => { sound.toggle(); if (sound.on) sound.clap(); });
  });
  const paint = (on) => $$(".sound-btn").forEach((b) => { b.setAttribute("aria-pressed", String(on)); b.classList.toggle("on", on); });
  sound.onChange(paint);
  paint(false);
}
