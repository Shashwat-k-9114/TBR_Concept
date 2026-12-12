"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { checkIn } from "@/lib/actions/events";

type Result = Awaited<ReturnType<typeof checkIn>>;
type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

export function Scanner({ eventId }: { eventId: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const supported = useSyncExternalStore(() => () => {}, () => "BarcodeDetector" in window, () => null as boolean | null);
  const [on, setOn] = useState(false);
  const [code, setCode] = useState("");
  const [res, setRes] = useState<Result | null>(null);
  const [count, setCount] = useState(0);
  const [, start] = useTransition();
  const last = useRef<{ v: string; t: number }>({ v: "", t: 0 });

  const submit = (raw: string) => start(async () => {
    const r = await checkIn(eventId, raw);
    setRes(r);
    if (r.ok) setCount((c) => c + 1);
    navigator.vibrate?.(r.ok ? 60 : [40, 60, 40]);
  });

  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const Det = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const det = new Det({ formats: ["qr_code"] });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!video.current || stopped) return;
        video.current.srcObject = stream;
        await video.current.play();
        const tick = async () => {
          if (stopped || !video.current) return;
          try {
            const hits = await det.detect(video.current);
            const v = hits[0]?.rawValue;
            const now = Date.now();
            if (v && (v !== last.current.v || now - last.current.t > 4000)) { last.current = { v, t: now }; submit(v); }
          } catch { /* frame not ready */ }
          raf = window.setTimeout(tick, 220) as unknown as number;
        };
        tick();
      } catch {
        setRes({ ok: false, message: "Camera blocked. Allow camera access, or type the code below." });
        setOn(false);
      }
    })();
    return () => { stopped = true; clearTimeout(raf); stream?.getTracks().forEach((t) => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, eventId]);

  return (
    <div className="con-split con-scan">
      <div className="con-card">
        {supported ? (
          <>
            <video ref={video} playsInline muted aria-label="Camera preview" />
            <div className="con-actions" style={{ marginTop: 12 }}>
              <button className="adm-btn adm-btn-primary" type="button" onClick={() => setOn((x) => !x)}>{on ? "Stop camera" : "Start camera"}</button>
              <span className="adm-muted" style={{ alignSelf: "center" }}>{count} checked in this session</span>
            </div>
          </>
        ) : supported === false ? <p className="adm-muted">This browser cannot scan QR codes (Chrome on Android and Safari 17+ can). Use the code box.</p> : null}
        <form onSubmit={(e) => { e.preventDefault(); if (code) { submit(code); setCode(""); } }} style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ticket code" aria-label="Ticket code" autoComplete="off" />
          <button className="adm-btn">Check in</button>
        </form>
      </div>
      <div aria-live="assertive">
        {res && (
          <div className="con-scan-result" data-ok={res.ok}>
            <div>{res.ok ? "✓ " : "✗ "}{res.message}</div>
            {res.name && <div style={{ fontSize: "1.6rem", marginTop: 6 }}>{res.name}</div>}
            {res.org && <div className="adm-muted" style={{ fontSize: "1rem" }}>{res.org}{res.kind ? ` · ${res.kind}` : ""}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
