"use client";

import { useState } from "react";
import type { Media } from "@/lib/media";
import { nearest } from "@/lib/media";
import { listMedia } from "@/lib/actions/cms";
import { Uploader } from "./Uploader";

/** A form field holding a media id: upload a new image or pick one already in the library. */
export function MediaPicker({ name, initial, label = "Image" }: { name: string; initial?: Media | null; label?: string }) {
  const [m, setM] = useState<Media | null>(initial ?? null);
  const [lib, setLib] = useState<Media[] | null>(null);
  return (
    <div className="con-field">
      <span>{label}</span>
      <input type="hidden" name={name} value={m?.id ?? ""} />
      {m ? (
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <img src={nearest(m, 480)} alt={m.alt} width={160} style={{ borderRadius: 10, aspectRatio: `${m.width}/${m.height}`, objectFit: "cover" }} />
          <button type="button" className="adm-btn adm-btn-small" onClick={() => setM(null)}>Remove</button>
        </div>
      ) : (
        <>
          <Uploader multiple={false} label="Upload an image" onDone={(list) => setM(list[0])} />
          <button type="button" className="adm-link" style={{ justifySelf: "start" }} onClick={async () => setLib((await listMedia()) as Media[])}>or choose from the library</button>
          {lib && <div className="con-media-grid" style={{ maxHeight: 320, overflow: "auto" }}>{lib.map((x) => (
            <button key={x.id} type="button" className="con-media" style={{ padding: 0, cursor: "pointer" }} onClick={() => { setM(x); setLib(null); }}>
              <img src={nearest(x, 480)} alt={x.alt} loading="lazy" />
            </button>
          ))}</div>}
        </>
      )}
    </div>
  );
}
