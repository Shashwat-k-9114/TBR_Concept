"use client";
import "./gallery3d.css";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { GalleryItem } from "@/lib/db/public";
import { largest, nearest, srcset } from "@/lib/media";

const SOON = ["The stage before doors open", "Candidates in the green room", "A pitch, live", "The recruiter panel", "Selections announced", "The Season 01 cohort", "The audience", "Behind the curtain"];
type Piece = { key: string; caption: string; src: string | null; ratio: number; item: GalleryItem | null };

// Corridor width, distance between frames on a wall, and frame height, in scene px. Phones get a narrower hall.
const WIDE = { hall: 1180, step: 780, h: 340 };
const NARROW = { hall: 430, step: 460, h: 190 };

/**
 * The gallery as a room: a lit corridor of framed photos you walk through by scrolling (or with the arrow keys and buttons),
 * then a salon wall of everything. CSS 3D only, so it is light on phones. Reduced motion gets the salon wall alone.
 */
export function Gallery3D({ items }: { items: GalleryItem[] }) {
  const pieces: Piece[] = useMemo(() => (items.length
    ? items.map((it) => ({ key: it.id, caption: it.caption ?? it.media.alt, src: nearest(it.media, 960), ratio: it.media.width && it.media.height ? it.media.width / it.media.height : 1.4, item: it }))
    : SOON.map((s, i) => ({ key: `soon-${i}`, caption: s, src: null, ratio: [1.5, 0.8, 1.33, 1.5, 1, 1.25, 1.5, 0.8][i], item: null }))), [items]);
  const hall = pieces.slice(0, 14);
  const [dim, setDim] = useState(WIDE);
  useEffect(() => {
    const set = () => setDim(window.innerWidth < 700 ? NARROW : WIDE);
    set(); window.addEventListener("resize", set);
    return () => window.removeEventListener("resize", set);
  }, []);
  const { hall: HALL, step: STEP, h: H } = dim;
  const length = Math.ceil(hall.length / 2) * STEP + 900;

  const wrap = useRef<HTMLDivElement>(null);
  const [cam, setCam] = useState(0);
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
        const k = Math.min(1, Math.max(0, -r.top / Math.max(1, span)));
        setCam(k * (length - 700));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, [still, length]);

  const walkTo = useCallback((z: number) => {
    const el = wrap.current;
    if (!el) return;
    const span = el.offsetHeight - window.innerHeight, k = Math.min(1, Math.max(0, z / (length - 700)));
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top + k * span, behavior: "smooth" });
  }, [length]);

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
        <div ref={wrap} className="g3-walk" style={{ height: `calc(100vh + ${Math.round(length * 1.1)}px)` }}>
          <div className="g3-stage" role="region" aria-label="Gallery corridor. Scroll to walk through it.">
            <div className="g3-scene" style={{ transform: `translate3d(0, 0, ${cam}px)` }}>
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
                const left = i % 2 === 0, z = -(Math.floor(i / 2) * STEP + 520), w = Math.round(H * Math.min(1.6, Math.max(0.7, p.ratio)));
                return frame(p, i, { width: w, transform: `translate3d(${left ? -HALL / 2 + 2 : HALL / 2 - 2 - w}px, -58%, ${z}px) rotateY(${left ? 90 : -90}deg)`, transformOrigin: left ? "left center" : "right center" }, "g3-hung");
              })}
            </div>
            <div className="g3-hud">
              <button type="button" onClick={() => walkTo(cam - STEP)} aria-label="Step back">←</button>
              <span className="g3-hud-k">{Math.min(hall.length, Math.max(1, Math.round(Math.max(0, cam - 200) / STEP) * 2 + 1))} / {hall.length}</span>
              <button type="button" onClick={() => walkTo(cam + STEP)} aria-label="Step forward">→</button>
            </div>
            <p className="g3-hint" style={{ opacity: cam < 60 ? 1 : 0 }}>Scroll to walk the room</p>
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
          <p className="g3-light-cap">{cur.caption}{cur.media.credit ? ` · ${cur.media.credit}` : ""} · {open! + 1}/{real.length}</p>
          <button type="button" className="g3-light-x" onClick={close} aria-label="Close">×</button>
          <button type="button" className="g3-light-p" onClick={(e) => { e.stopPropagation(); stepPhoto(-1); }} aria-label="Previous photo">‹</button>
          <button type="button" className="g3-light-n" onClick={(e) => { e.stopPropagation(); stepPhoto(1); }} aria-label="Next photo">›</button>
        </div>
      )}
    </div>
  );
}
