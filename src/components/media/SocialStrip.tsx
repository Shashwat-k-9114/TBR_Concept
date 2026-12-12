"use client";

import { useState } from "react";
import type { Social } from "@/lib/db/public";
import { nearest } from "@/lib/media";

/** Embed URL for a tap-to-play facade. Nothing from Instagram or YouTube loads until the visitor asks for it. */
function embed(s: Social): string | null {
  try {
    const u = new URL(s.url);
    if (s.platform === "youtube") {
      const id = u.hostname.includes("youtu.be") ? u.pathname.slice(1) : u.pathname.startsWith("/shorts/") ? u.pathname.split("/")[2] : u.searchParams.get("v");
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0` : null;
    }
    if (s.platform === "instagram") {
      const m = u.pathname.match(/\/(reel|p|tv)\/([^/]+)/);
      return m ? `https://www.instagram.com/${m[1]}/${m[2]}/embed` : null;
    }
  } catch { /* bad url */ }
  return null;
}

export function SocialStrip({ items }: { items: Social[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:thin]">
      {items.map((s) => {
        const src = embed(s);
        const playing = open === s.id && src;
        return (
          <figure key={s.id} className="relative w-[min(16rem,70vw)] shrink-0 snap-start overflow-hidden rounded-[1.1rem] border border-[var(--line)] bg-[#1d1524]" style={{ aspectRatio: "9 / 16" }}>
            {playing ? (
              <iframe src={src} title={s.title ?? `${s.platform} ${s.format}`} className="absolute inset-0 h-full w-full" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
            ) : (
              <button type="button" className="group absolute inset-0 text-left" onClick={() => (src ? setOpen(s.id) : window.open(s.url, "_blank", "noopener"))} aria-label={`Play ${s.title ?? s.format} from ${s.platform}`}>
                {s.thumb ? <img src={nearest(s.thumb, 480)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" style={{ backgroundImage: s.thumb.placeholder ? `url(${s.thumb.placeholder})` : undefined, backgroundSize: "cover" }} />
                  : <span className="absolute inset-0" style={{ background: "radial-gradient(90% 70% at 70% 10%, rgb(203 174 118 / .25), transparent 60%), #1d1524" }} />}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 pt-16">
                  <span className="eyebrow block text-[#e3cfa8]">{s.platform} · {s.format}</span>
                  {s.title && <span className="mt-1 block text-sm text-white">{s.title}</span>}
                </span>
                <span aria-hidden className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-xl text-white backdrop-blur">▶</span>
              </button>
            )}
          </figure>
        );
      })}
    </div>
  );
}
