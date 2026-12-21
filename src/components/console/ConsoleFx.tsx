"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Which part of the company a path belongs to; tints the room (see premium.css [data-module]). */
export function moduleOf(path: string): string {
  if (path.startsWith("/admin/finance")) return "finance";
  if (path.startsWith("/admin/analytics")) return "analytics";
  if (path.startsWith("/admin/social")) return "social";
  if (/^\/admin\/(leads|pipeline|organisations|applications|people|introductions)/.test(path)) return "leads";
  if (/^\/admin\/(events|checkin|sponsorships)/.test(path)) return "events";
  if (/^\/admin\/(campaigns|whatsapp|email)/.test(path)) return "marketing";
  if (path.startsWith("/admin/content")) return "content";
  return "today";
}

const NUM = /^([^\d-]*?)(-?\d[\d,]*(?:\.\d+)?)(\D*)$/;

/**
 * Small, global finishing touches, re-run on every page:
 * - figures in tiles count up from zero (format kept: ₹, commas, decimals, suffixes like L or %)
 * - tiles tilt toward the pointer, with a light that follows it
 * Both are skipped for people who ask for reduced motion.
 */
export function ConsoleFx() {
  const path = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const frames: number[] = [];
    const els = Array.from(document.querySelectorAll<HTMLElement>(".con-main .con-kpi b, .con-main .stat b, .con-main [data-count]"));
    for (const el of els) {
      if (el.dataset.counted === path || el.children.length) continue;
      const raw = (el.textContent ?? "").trim(), m = raw.match(NUM);
      if (!m) continue;
      const target = Number(m[2].replace(/,/g, "")), decimals = (m[2].split(".")[1] ?? "").length;
      if (!Number.isFinite(target) || target === 0) continue;
      el.dataset.counted = path;
      const fmt = (v: number) => `${m[1]}${v.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${m[3]}`;
      const t0 = performance.now(), dur = 1100 + Math.min(600, Math.log10(Math.abs(target) + 1) * 120);
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        el.textContent = fmt(target * e);
        if (k < 1) frames.push(requestAnimationFrame(step)); else el.textContent = raw;
      };
      el.textContent = fmt(0);
      frames.push(requestAnimationFrame(step));
    }
    return () => frames.forEach(cancelAnimationFrame);
  }, [path]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce), (hover: none)").matches) return;
    let raf = 0, last: HTMLElement | null = null;
    const reset = (el: HTMLElement | null) => { if (el) { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); } };
    const onMove = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest?.<HTMLElement>(".con-kpi, .stat, [data-tilt]") ?? null;
      if (el !== last) { reset(last); last = el; }
      if (!el) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        const max = Number(el.dataset.tilt || 7);
        el.style.setProperty("--ry", `${((x - 0.5) * max).toFixed(2)}deg`);
        el.style.setProperty("--rx", `${((0.5 - y) * max).toFixed(2)}deg`);
        el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      });
    };
    const onLeave = () => { reset(last); last = null; };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => { document.removeEventListener("pointermove", onMove); document.removeEventListener("pointerleave", onLeave); cancelAnimationFrame(raf); };
  }, []);
  return null;
}
