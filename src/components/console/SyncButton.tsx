"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { syncNow } from "@/lib/actions/analytics";

export function SyncButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();
  return (
    <span style={{ display: "inline-grid", gap: 4 }}>
      <button type="button" className="adm-btn" disabled={busy} onClick={() => start(async () => { setMsg(await syncNow()); router.refresh(); })}>{busy ? "Fetching the latest numbers…" : "Refresh numbers now"}</button>
      {msg && <small className="adm-muted" role="status">{msg}</small>}
    </span>
  );
}
