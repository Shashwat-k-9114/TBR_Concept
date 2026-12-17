"use client";

import { useState, useTransition } from "react";
import { sendCampaignNow, sendCampaignTest } from "@/lib/actions/campaigns";

export function CampaignSend({ id, channel, canSend }: { id: string; channel: string; canSend: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (!canSend) return null;
  return (
    <section className="con-card" style={{ marginTop: 16 }}>
      <h2>Send</h2>
      <div className="con-actions">
        {channel === "email" && <button className="adm-btn" disabled={busy} onClick={() => start(async () => setMsg(await sendCampaignTest(id)))}>Send me a test</button>}
        <button className="adm-btn adm-btn-primary" disabled={busy} onClick={() => { if (confirm("Send this campaign to everyone in the audience now?")) start(async () => setMsg(await sendCampaignNow(id))); }}>{busy ? "Sending…" : "Send now"}</button>
      </div>
      <p className="adm-muted" style={{ fontSize: "0.8rem", marginTop: 8 }}>Save your changes first. Sending uses the saved version.</p>
      {msg && <p className="con-note" role="status">{msg}</p>}
    </section>
  );
}
