"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addToGallery } from "@/lib/actions/cms";
import { Uploader } from "./Uploader";

export function GalleryUpload() {
  const router = useRouter();
  const [album, setAlbum] = useState("Season 01");
  const [consent, setConsent] = useState(false);
  return (
    <section className="con-card con-form">
      <div className="con-form-row">
        <label className="con-field"><span>Album</span><input value={album} onChange={(e) => setAlbum(e.target.value)} /></label>
        <label className="con-check" style={{ alignSelf: "end" }}><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> Everyone recognisable in these photos agreed to publication</label>
      </div>
      <Uploader onDone={async (list) => { await addToGallery(list.map((m) => m.id), album, consent); router.refresh(); }} />
      <p className="adm-muted" style={{ fontSize: "0.8rem" }}>New uploads start as drafts. Publish them one by one below.</p>
    </section>
  );
}
