"use client";

import { useEffect, useRef, useState } from "react";

export type GlobePoint = { lat: number; lng: number; n: number; label: string };

const RAD = Math.PI / 180;
const HOME = { lat: 28.5, lng: 77.4, label: "Noida" };

/** Unit vector for a latitude/longitude. */
const vec = (lat: number, lng: number) => [Math.cos(lat * RAD) * Math.sin(lng * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lng * RAD)] as const;

/**
 * Where visitors come from, on a slowly turning globe. Canvas, no 3D library:
 * orthographic projection, lit sphere, land as dots, visitor cities as glowing points
 * sized by visitors, arcs to the home city. Drag to turn it. Still for reduced motion.
 */
export function Globe({ points, height = 380, title }: { points: GlobePoint[]; height?: number; title: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [land, setLand] = useState<number[] | null>(null);
  const [hover, setHover] = useState<GlobePoint | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/globe-land.json").then((r) => r.json()).then((d: number[]) => live && setLand(d)).catch(() => live && setLand([]));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || !land) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const max = Math.max(1, ...points.map((p) => p.n));
    const landV = [] as (readonly [number, number, number])[];
    for (let i = 0; i < land.length; i += 2) landV.push(vec(land[i], land[i + 1]));
    const cityV = points.map((p) => ({ p, v: vec(p.lat, p.lng), r: 2.2 + Math.sqrt(p.n / max) * 7 }));
    const homeV = vec(HOME.lat, HOME.lng);
    // Start facing India.
    let rotY = -HOME.lng * RAD, rotX = 18 * RAD, drag: { x: number; y: number; ry: number; rx: number } | null = null, paused = false, raf = 0;
    const t0 = performance.now();
    let W = 0, H = 0, R = 0, cx = 0, cy = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      const box = cv.getBoundingClientRect(); W = box.width; H = box.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      R = Math.min(W, H) * 0.42; cx = W / 2; cy = H / 2 + 4;
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(cv);
    const project = (v: readonly [number, number, number]) => {
      const cY = Math.cos(rotY), sY = Math.sin(rotY), cX = Math.cos(rotX), sX = Math.sin(rotX);
      const x1 = v[0] * cY + v[2] * sY, z1 = -v[0] * sY + v[2] * cY;
      const y2 = v[1] * cX - z1 * sX, z2 = v[1] * sX + z1 * cX;
      return { x: cx + x1 * R, y: cy - y2 * R, z: z2 };
    };
    const slerp = (a: readonly number[], b: readonly number[], t: number) => {
      const d = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
      if (d < 1e-4) return a as [number, number, number];
      const s = Math.sin(d), k1 = Math.sin((1 - t) * d) / s, k2 = Math.sin(t * d) / s;
      return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2] as [number, number, number];
    };
    let projected: { p: GlobePoint; x: number; y: number; z: number; r: number }[] = [];

    const draw = (now: number) => {
      const t = (now - t0) / 1000;
      if (!drag && !paused && !still) rotY += 0.0016;
      ctx.clearRect(0, 0, W, H);
      // Atmosphere
      const atm = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.35);
      atm.addColorStop(0, "rgba(56,189,248,0.22)"); atm.addColorStop(0.5, "rgba(129,140,248,0.08)"); atm.addColorStop(1, "rgba(129,140,248,0)");
      ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(cx, cy, R * 1.35, 0, Math.PI * 2); ctx.fill();
      // Sphere, lit from the upper left
      const sph = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.5, R * 0.1, cx, cy, R);
      sph.addColorStop(0, "#1e2a4a"); sph.addColorStop(0.55, "#0f1426"); sph.addColorStop(1, "#070912");
      ctx.fillStyle = sph; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(125,211,252,0.35)"; ctx.lineWidth = 1; ctx.stroke();
      // Land
      for (const v of landV) {
        const q = project(v);
        if (q.z <= 0) continue;
        ctx.globalAlpha = 0.3 + q.z * 0.7;
        ctx.fillStyle = q.z > 0.55 ? "#bae6fd" : "#7dd3fc";
        const s = 1.1 + q.z * 1.5;
        ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      // Arcs to home
      const home = project(homeV);
      for (const c of cityV) {
        if (Math.abs(c.p.lat - HOME.lat) < 0.6 && Math.abs(c.p.lng - HOME.lng) < 0.6) continue;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= 28; i++) {
          const k = i / 28, m = slerp(c.v, homeV, k), lift = 1 + Math.sin(Math.PI * k) * 0.18;
          const q = project([m[0] * lift, m[1] * lift, m[2] * lift]);
          if (q.z < -0.05) { started = false; continue; }
          if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
        }
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, "rgba(244,226,184,0.75)"); g.addColorStop(1, "rgba(56,189,248,0.75)");
        ctx.strokeStyle = g; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.55; ctx.stroke(); ctx.globalAlpha = 1;
      }
      // Cities
      projected = [];
      for (const c of cityV) {
        const q = project(c.v);
        if (q.z <= 0) continue;
        projected.push({ p: c.p, x: q.x, y: q.y, z: q.z, r: c.r });
        const pulse = still ? 0 : (t * 0.6 + c.p.lng / 90) % 1;
        ctx.beginPath(); ctx.arc(q.x, q.y, c.r * (1 + pulse * 1.8), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(244,226,184,${0.5 * (1 - pulse)})`; ctx.lineWidth = 1; ctx.stroke();
        const glow = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, c.r * 2.4);
        glow.addColorStop(0, "rgba(255,240,205,0.95)"); glow.addColorStop(0.35, "rgba(220,187,126,0.65)"); glow.addColorStop(1, "rgba(220,187,126,0)");
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(q.x, q.y, c.r * 2.4, 0, Math.PI * 2); ctx.fill();
      }
      if (home.z > 0) {
        ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(home.x, home.y, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(56,189,248,0.6)"; ctx.beginPath(); ctx.arc(home.x, home.y, 7 + Math.sin(t * 2) * 1.5, 0, Math.PI * 2); ctx.stroke();
      }
      // Specular rim for depth
      const rim = ctx.createRadialGradient(cx + R * 0.35, cy + R * 0.4, R * 0.6, cx, cy, R * 1.02);
      rim.addColorStop(0, "rgba(0,0,0,0)"); rim.addColorStop(1, "rgba(0,0,0,0.45)");
      ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      if (!still || drag) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY, ry: rotY, rx: rotX }; cv.setPointerCapture(e.pointerId); if (still) raf = requestAnimationFrame(draw); };
    const move = (e: PointerEvent) => {
      const b = cv.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
      if (drag) { rotY = drag.ry + (e.clientX - drag.x) * 0.006; rotX = Math.max(-1.1, Math.min(1.1, drag.rx + (e.clientY - drag.y) * 0.006)); }
      const hit = projected.filter((q) => Math.hypot(q.x - mx, q.y - my) < Math.max(10, q.r * 2)).sort((a, b) => b.z - a.z)[0];
      setHover(hit ? hit.p : null);
    };
    const up = () => { drag = null; };
    const enter = () => { paused = true; }, leave = () => { paused = false; setHover(null); };
    cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerenter", enter); cv.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up);
      cv.removeEventListener("pointerenter", enter); cv.removeEventListener("pointerleave", leave);
    };
  }, [land, points]);

  const top = [...points].sort((a, b) => b.n - a.n).slice(0, 5);
  return (
    <figure className="globe" style={{ height }}>
      <canvas ref={ref} role="img" aria-label={`${title}. ${top.map((p) => `${p.label}: ${p.n}`).join(", ") || "No visits yet"}.`} />
      <figcaption className="globe-cap" aria-live="polite">
        {hover ? <><b>{hover.label}</b><span>{hover.n.toLocaleString("en-IN")} visitors</span></> : <><b>{points.length} places</b><span>Drag to turn · arcs lead to Noida</span></>}
      </figcaption>
      {!points.length && <p className="globe-empty">Visitor locations appear here as people visit the site.</p>}
    </figure>
  );
}
