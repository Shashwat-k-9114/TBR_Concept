"use client";
import { useState, useTransition } from "react";
import { publishNow } from "@/lib/actions/social";

export function PublishButton({ id, label = "Publish now" }: { id: string; label?: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <div>
      <button className="adm-btn adm-btn-primary" disabled={busy} onClick={() => { if (confirm(`${label}?`)) start(async () => setMsg(await publishNow(id))); }}>{busy ? "Publishing…" : label}</button>
      {msg && <p className="con-note" role="status" style={{ marginTop: 8 }}>{msg}</p>}
    </div>
  );
}
