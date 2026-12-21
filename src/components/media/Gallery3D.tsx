"use client";
import "./gallery3d.css";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { GalleryItem } from "@/lib/db/public";
import { largest, nearest, publicCredit, srcset } from "@/lib/media";

const SOON = ["The stage before doors open", "Candidates in the green room", "A pitch, live", "The recruiter panel", "Selections announced", "The Season 01 cohort", "The audience", "Behind the curtain"];
type Piece = { key: string; caption: string; src: string | null; ratio: number; item: GalleryItem | null };

// Corridor width, distance between frames on a wall, frame height and lens (CSS perspective), in scene px.
// Phones get a narrower hall, but still wide enough for the camera to stand back and face a frame square on.
const WIDE = { hall: 1240, step: 780, h: 340, lens: 900 };
const NARROW = { hall: 780, step: 520, h: 200, lens: 620 };
// Scroll spent on each stop of the walk, in px.
const PER_STOP = { wide: 560, narrow: 480 };

type View = { x: number; y: number; z: number; yaw: number };
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/**
 * The gallery as a room: a lit corridor of framed photos. Scrolling walks the camera from frame to frame: it turns to
 * face each photo square on, leans in a little, then crosses the hall to the next one, and ends at the far wall.
 * Then a salon wall of everything. CSS 3D only, so it is light on phones. Reduced motion gets the salon wall alone.
 */
export function Gallery3D({ items }: { items: GalleryItem[] }) {
  const pieces: Piece[] = useMemo(() => (items.length
    ? items.map((it) => ({ key: it.id, caption: it.caption ?? it.media.alt, src: nearest(it.media, 960), ratio: it.media.width && it.media.height ? it.media.width / it.media.height : 1.4, item: it }))
    : SOON.map((s, i) => ({ key: `soon-${i}`, caption: s, src: null, ratio: [1.5, 0.8, 1.33, 1.5, 1, 1.25, 1.5, 0.8][i], item: null }))), [items]);
  const hall = pieces.slice(0, 14);
  const [dim, setDim] = useState(WIDE);
  const [vp, setVp] = useState({ w: 1440, h: 900 });
  useEffect(() => {
    const set = () => { setDim(window.innerWidth < 700 ? NARROW : WIDE); setVp({ w: window.innerWidth, h: window.innerHeight }); };
    set(); window.addEventListener("resize", set);
    return () => window.removeEventListener("resize", set);
  }, []);
  const { hall: HALL, step: STEP, h: H, lens: LENS } = dim;
  const length = Math.ceil(hall.length / 2) * STEP + 900;

  // Where each frame hangs, and where the camera stands to look at it.
  const layout = useMemo(() => hall.map((p, i) => {
    const left = i % 2 === 0, z = -(Math.floor(i / 2) * STEP + 520), w = Math.round(H * Math.min(1.6, Math.max(0.7, p.ratio)));
    // the plaque under the frame: up to 1.5x the frame's width, so its height depends on the caption's length
    const charW = H < 300 ? 7 : 8.6, textW = (p.caption.length + 4) * charW, plaqueW = Math.min(w * 1.5, textW + 30);
    const lines = Math.ceil(textW / Math.max(60, plaqueW - 30));
    const artH = (w * 0.86) / p.ratio + w * 0.14 + 34, fullH = artH + 26 + 16 + lines * (H < 300 ? 15 : 18), fullW = Math.max(w + 34, plaqueW);
    // stand back far enough that the whole frame and its plaque sit comfortably in the viewport
    // the usable height is what's left between the header and the controls
    const d = Math.min(HALL - 60, Math.max(280, (fullH * LENS) / ((vp.h - 220) * 0.92), (fullW * LENS) / (vp.w * 0.8)));
    const cz = z - w / 2, cy = -0.58 * fullH + artH / 2 + 18;
    const view: View = { x: left ? -HALL / 2 + d : HALL / 2 - d, y: cy, z: cz, yaw: left ? 90 : -90 };
    return { left, z, w, view, d };
  }), [hall, STEP, H, HALL, LENS, vp]);
  const stops: View[] = useMemo(() => [
    { x: 0, y: 0, z: LENS, yaw: 0 },
    ...layout.map((l) => l.view),
    { x: 0, y: 0, z: -length + LENS * 0.95, yaw: 0 },
  ], [layout, length, LENS]);
  const walkPx = (stops.length - 1) * (dim === NARROW ? PER_STOP.narrow : PER_STOP.wide);

  const wrap = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(0); // position along the walk: 0 = the door, 1..n = facing frame n, n+1 = the far wall
  const [still, setStill] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setStill(mq.matches);
    set(); mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  // Scroll drives the walk: the corridor is pinned while its wrapper scrolls past.
  useEffect(() => {
    if (still) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = wrap.current;
        if (!el) return;
        const r = el.getBoundingClientRect(), span = el.offsetHeight - window.innerHeight;
        setT(clamp01(-r.top / Math.max(1, span)) * (stops.length - 1));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, [still, stops.length]);

  // The camera: hold on a stop (leaning in), then turn and cross to the next.
  const i0 = Math.min(stops.length - 2, Math.floor(t)), f = t - i0;
  const g = smoother(clamp01((f - 0.32) / 0.68));
  const lean = 1 - smoother(clamp01(f / 0.32)) * 0.06; // a slow push toward the frame while it is held
  const a = stops[i0], b = stops[i0 + 1];
  const leanIn = (v: View, k: number) => (v.yaw === 0 ? v : { ...v, x: v.yaw > 0 ? -HALL / 2 + (v.x + HALL / 2) * k : HALL / 2 - (HALL / 2 - v.x) * k });
  const A = g < 1 ? leanIn(a, lean) : a;
  // crossing the hall, the camera swings through looking straight down it
  const cam = { x: A.x + (b.x - A.x) * g, y: A.y + (b.y - A.y) * g, z: A.z + (b.z - A.z) * g, yaw: A.yaw + (b.yaw - A.yaw) * g };
  const facing = Math.round(t) - 1; // the frame the camera is (nearest to) facing

  const walkTo = useCallback((stop: number) => {
    const el = wrap.current;
    if (!el) return;
    const span = el.offsetHeight - window.innerHeight, k = clamp01(stop / (stops.length - 1));
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top + k * span, behavior: "smooth" });
  }, [stops.length]);

  const close = useCallback(() => setOpen(null), []);
  const real = pieces.filter((p) => p.item);
  const stepPhoto = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + real.length) % real.length)), [real.length]);
  useEffect(() => {
    if (open === null) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); if (e.key === "ArrowRight") stepPhoto(1); if (e.key === "ArrowLeft") stepPhoto(-1); };
    document.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open, close, stepPhoto]);
  const view = (p: Piece) => { if (p.item) setOpen(real.indexOf(p)); };

  const frame = (p: Piece, i: number, style?: CSSProperties, cls = "") => (
    <figure key={p.key} className={`g3-frame ${cls}`} style={style} data-empty={p.src ? undefined : ""}>
      <button type="button" className="g3-art" onClick={() => view(p)} aria-label={p.item ? `Open photo: ${p.caption}` : `${p.caption}: photo coming soon`} disabled={!p.item} tabIndex={p.item ? 0 : -1}>
        <span className="g3-mat">
          {p.src
            ? <img src={p.src} alt={p.item?.media.alt ?? ""} loading={i < 4 ? "eager" : "lazy"} decoding="async" style={{ aspectRatio: String(p.ratio) }} />
            : <span className="g3-soon" style={{ aspectRatio: String(p.ratio) }}><span>Photo coming soon</span></span>}
        </span>
      </button>
      <figcaption className="g3-plaque"><b>{String(i + 1).padStart(2, "0")}</b>{p.caption}</figcaption>
    </figure>
  );

  const cur = open !== null ? real[open]?.item : null;
  return (
    <div className="g3">
      {!still && (
        <div ref={wrap} className="g3-walk" style={{ height: `calc(100vh + ${walkPx}px)` }}>
          <div className="g3-stage" role="region" aria-label="Gallery corridor. Scroll to walk from photo to photo." style={{ perspective: `${LENS}px` }}>
            <div className="g3-scene" style={{ transform: `translateZ(${LENS}px) rotateY(${(-cam.yaw).toFixed(2)}deg) translate3d(${(-cam.x).toFixed(1)}px, ${(-cam.y).toFixed(1)}px, ${(-cam.z).toFixed(1)}px)` }}>
              <div className="g3-floor" style={{ height: length + 1400, width: HALL, left: -HALL / 2 }} />
              <div className="g3-ceiling" style={{ height: length + 1400, width: HALL, left: -HALL / 2 }} />
              <div className="g3-wall g3-wall-l" style={{ width: length + 1400, left: -HALL / 2 }} />
              <div className="g3-wall g3-wall-r" style={{ width: length + 1400, left: HALL / 2 }} />
              <div className="g3-back" style={{ width: HALL, transform: `translate3d(-50%, -50%, ${-length}px)` }}>
                <p className="g3-back-k">The Believing Room</p>
                <p className="g3-back-t">Season 01</p>
                <p className="g3-back-s">Keep scrolling for the full wall</p>
              </div>
              {hall.map((p, i) => {
                const { left, z, w } = layout[i];
                return frame(p, i, { width: w, transform: `translate3d(${left ? -HALL / 2 + 2 : HALL / 2 - 2 - w}px, -58%, ${z}px) rotateY(${left ? 90 : -90}deg)`, transformOrigin: left ? "left center" : "right center" }, `g3-hung${i === facing && Math.abs(t - Math.round(t)) < 0.42 ? " g3-on" : ""}`);
              })}
            </div>
            <div className="g3-hud">
              <button type="button" onClick={() => walkTo(Math.max(0, Math.round(t) - 1))} aria-label="Previous photo">←</button>
              <span className="g3-hud-k">{Math.min(hall.length, Math.max(1, facing + 1))} / {hall.length}</span>
              <button type="button" onClick={() => walkTo(Math.min(stops.length - 1, Math.round(t) + 1))} aria-label="Next photo">→</button>
            </div>
            <p className="g3-hint" style={{ opacity: t < 0.15 ? 1 : 0 }}>Scroll to walk the room</p>
          </div>
        </div>
      )}

      <section className="g3-salon" aria-label="All photos">
        <p className="g3-salon-k">The salon wall</p>
        <div className="g3-salon-wall">
          {pieces.map((p, i) => frame(p, i, { ["--tilt" as string]: `${((i * 37) % 7) - 3}deg`, ["--w" as string]: `${p.ratio > 1.2 ? 2 : 1}` }, "g3-salon-frame"))}
        </div>
        {!items.length && <p className="g3-salon-note">Season 01 photos are being selected and cleared with everyone in them. They will hang here soon.</p>}
      </section>

      {cur && (
        <div role="dialog" aria-modal="true" aria-label={cur.caption ?? cur.media.alt} className="g3-light" onClick={close}>
          <picture onClick={(e) => e.stopPropagation()}>
            <source type="image/avif" srcSet={srcset(cur.media, "avif")} sizes="100vw" />
            <img src={largest(cur.media)} srcSet={srcset(cur.media, "webp")} sizes="100vw" alt={cur.media.alt} width={cur.media.width} height={cur.media.height} />
          </picture>
          <p className="g3-light-cap">{cur.caption}{publicCredit(cur.media.credit) ? ` · ${publicCredit(cur.media.credit)}` : ""} · {open! + 1}/{real.length}</p>
          <button type="button" className="g3-light-x" onClick={close} aria-label="Close">×</button>
          <button type="button" className="g3-light-p" onClick={(e) => { e.stopPropagation(); stepPhoto(-1); }} aria-label="Previous photo">‹</button>
          <button type="button" className="g3-light-n" onClick={(e) => { e.stopPropagation(); stepPhoto(1); }} aria-label="Next photo">›</button>
        </div>
      )}
    </div>
  );
}
