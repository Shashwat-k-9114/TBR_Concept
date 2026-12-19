"use client";

import Link from "next/link";

/** Anything unexpected in the console lands here instead of a blank crash screen. */
export default function ConsoleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const dev = process.env.NODE_ENV !== "production";
  return (
    <div className="con-card" role="alert" style={{ maxWidth: 560, margin: "3rem auto", textAlign: "center", display: "grid", gap: 12 }}>
      <h1 style={{ fontSize: "1.4rem" }}>That didn&apos;t work</h1>
      <p className="adm-muted">Nothing was lost. Check what you entered and try again. If it keeps happening, send the code below to the CTO.</p>
      {dev && <p className="adm-pre" style={{ fontSize: "0.8rem" }}>{error.message}</p>}
      {error.digest && <p className="c-mono adm-muted" style={{ fontSize: "0.75rem" }}>Code {error.digest}</p>}
      <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
        <button className="adm-btn adm-btn-primary" onClick={() => reset()}>Try again</button>
        <Link href="/admin" className="adm-btn">Back to Today</Link>
      </div>
    </div>
  );
}
