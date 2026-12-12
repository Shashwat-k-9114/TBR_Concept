"use client";

import { useRef, useState } from "react";
import type { Media } from "@/lib/media";

const MAX_EDGE = 2560;
const fmtKB = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`);

/** Downscale very large photos in the browser before upload, so phones on mobile data stay fast and Vercel's 4.5 MB cap is never hit. */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 3_500_000) { bmp.close(); return file; }
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    for (const q of [0.92, 0.86, 0.8]) {
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", q));
      if (blob && blob.size < 4_200_000) return blob;
    }
    return file;
  } catch {
    return file; // HEIC on browsers that can't decode it: let the server try.
  }
}

type Row = { name: string; state: string };

export function Uploader({ onDone, multiple = true, label = "Drop photos here or tap to choose" }: { onDone: (m: Media[]) => void | Promise<void>; multiple?: boolean; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);

  async function handle(files: FileList | File[]) {
    const list = [...files].filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (!list.length) return;
    setRows(list.map((f) => ({ name: f.name, state: "waiting" })));
    const done: Media[] = [];
    // Two at a time: fast without overwhelming a phone or the function.
    let i = 0;
    const worker = async () => {
      while (i < list.length) {
        const k = i++;
        const f = list[k];
        const upd = (state: string) => setRows((r) => r.map((x, j) => (j === k ? { ...x, state } : x)));
        try {
          upd("compressing…");
          const blob = await shrink(f);
          upd("optimising…");
          const fd = new FormData();
          fd.append("file", blob, f.name.replace(/\.[^.]+$/, "") + (blob === f ? "" : ".webp"));
          fd.append("alt", f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
          const res = await fetch("/api/console/media", { method: "POST", body: fd });
          const j = await res.json();
          if (!res.ok) throw new Error(j.error ?? res.statusText);
          done.push(j.media);
          upd(`✓ ${fmtKB(f.size)} → ${fmtKB(j.media.bytes_stored / (j.media.variants.length * 2))} avg per size`);
        } catch (e) {
          upd(`✗ ${(e as Error).message}`);
        }
      }
    };
    await Promise.all([worker(), worker()]);
    if (done.length) await onDone(done);
  }

  return (
    <div>
      <div className={`con-drop${over ? " is-over" : ""}`} role="button" tabIndex={0}
        onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files); }}>
        <b>{label}</b>
        <p className="adm-muted" style={{ fontSize: "0.82rem", marginTop: 4 }}>JPEG, PNG, WebP, HEIC. Compressed automatically to AVIF + WebP in four sizes, EXIF and location stripped.</p>
        <input ref={input} type="file" accept="image/*,.heic,.heif" multiple={multiple} hidden onChange={(e) => { if (e.target.files) handle(e.target.files); e.target.value = ""; }} />
      </div>
      {rows.length > 0 && <ul className="con-progress" aria-live="polite">{rows.map((r, i) => <li key={i}><b>{r.name}</b> · {r.state}</li>)}</ul>}
    </div>
  );
}
