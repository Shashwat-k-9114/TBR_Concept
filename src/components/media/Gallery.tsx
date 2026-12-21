"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GalleryItem } from "@/lib/db/public";
import { largest, publicCredit, srcset } from "@/lib/media";
import { CmsImage } from "./CmsImage";

const PLACEHOLDERS = ["The stage before doors open", "Candidates in the green room", "A pitch, live", "The recruiter panel", "Selections announced", "The Season 01 cohort"];

/** Editorial grid with a keyboard- and swipe-friendly lightbox. Renders labelled placeholders until photos are published. */
export function Gallery({ items }: { items: GalleryItem[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const touchX = useRef(0);
  const close = useCallback(() => setOpen(null), []);
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + items.length) % items.length)), [items.length]);

  useEffect(() => {
    if (open === null) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); };
    document.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open, close, step]);

  if (!items.length) {
    return (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {PLACEHOLDERS.map((p, i) => (
          <div key={p} className={`relative grid place-items-end overflow-hidden rounded-[1rem] border border-[#cbae76]/30 p-4 ${i === 0 ? "col-span-2 row-span-2 aspect-[4/3] md:aspect-auto" : "aspect-[4/3]"}`}
            style={{ background: "radial-gradient(120% 90% at 80% 0%, rgb(203 174 118 / .18), transparent 60%), linear-gradient(160deg, #2a1f33, #160f1c)" }}>
            <span className="eyebrow text-[#e3cfa8]">Photo coming soon</span>
            <span className="absolute left-4 top-4 text-sm text-[#f6f1e9]/80">{p}</span>
          </div>
        ))}
      </div>
    );
  }

  const cur = open !== null ? items[open] : null;
  return (
    <>
      <ul className="columns-2 gap-3 md:columns-3 [&>li]:mb-3" role="list">
        {items.map((it, i) => (
          <li key={it.id} className="break-inside-avoid">
            <button type="button" onClick={() => setOpen(i)} className="block w-full overflow-hidden rounded-[1rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#cbae76]" aria-label={`Open photo: ${it.caption ?? it.media.alt}`}>
              <CmsImage m={it.media} sizes="(min-width: 768px) 33vw, 50vw" priority={i < 3} className="w-full transition-transform duration-500 hover:scale-[1.03]" />
            </button>
            {it.caption && <p className="mt-2 text-sm text-[var(--fg-dim)]">{it.caption}</p>}
          </li>
        ))}
      </ul>
      {cur && (
        <div role="dialog" aria-modal="true" aria-label={cur.caption ?? cur.media.alt} className="fixed inset-0 z-[200] grid place-items-center bg-[#0c0810]/95 p-4"
          onClick={close} onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touchX.current; if (Math.abs(d) > 50) step(d < 0 ? 1 : -1); }}>
          <picture onClick={(e) => e.stopPropagation()}>
            <source type="image/avif" srcSet={srcset(cur.media, "avif")} sizes="100vw" />
            <img src={largest(cur.media)} srcSet={srcset(cur.media, "webp")} sizes="100vw" alt={cur.media.alt} width={cur.media.width} height={cur.media.height} className="max-h-[86vh] w-auto max-w-full rounded-[0.75rem] object-contain" />
          </picture>
          <div className="pointer-events-none absolute inset-x-0 bottom-5 text-center text-sm text-[#f6f1e9]/85">{cur.caption}{publicCredit(cur.media.credit) ? ` · ${publicCredit(cur.media.credit)}` : ""} · {open! + 1}/{items.length}</div>
          <button type="button" onClick={close} className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-2xl text-white" aria-label="Close">×</button>
          {items.length > 1 && <>
            <button type="button" onClick={(e) => { e.stopPropagation(); step(-1); }} className="absolute left-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-2xl text-white md:grid" aria-label="Previous">‹</button>
            <button type="button" onClick={(e) => { e.stopPropagation(); step(1); }} className="absolute right-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-2xl text-white md:grid" aria-label="Next">›</button>
          </>}
        </div>
      )}
    </>
  );
}
