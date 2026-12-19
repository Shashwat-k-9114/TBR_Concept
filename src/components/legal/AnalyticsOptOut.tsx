"use client";

import { useSyncExternalStore } from "react";

const KEY = "tbr_no_track";
const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
const subscribe = (cb: () => void) => { window.addEventListener("storage", cb); window.addEventListener("tbr:optout", cb); return () => { window.removeEventListener("storage", cb); window.removeEventListener("tbr:optout", cb); }; };
const privacySignal = () => { const n = navigator as Navigator & { globalPrivacyControl?: boolean }; return Boolean(n.globalPrivacyControl || n.doNotTrack === "1"); };

/** Lets a visitor switch off website analytics on this device. */
export function AnalyticsOptOut() {
  const off = useSyncExternalStore(subscribe, read, () => false);
  const gpc = useSyncExternalStore(() => () => {}, privacySignal, () => false);
  const toggle = () => { try { if (off) localStorage.removeItem(KEY); else localStorage.setItem(KEY, "1"); } catch { /* storage blocked: nothing is counted anyway */ } window.dispatchEvent(new Event("tbr:optout")); };
  if (gpc) return <p><strong>Your browser already asks sites not to track you, so this site doesn’t count your visits.</strong></p>;
  return (
    <p>
      <strong>{off ? "Your visits are not being counted on this device." : "Your visits are counted anonymously."}</strong>{" "}
      <button type="button" onClick={toggle} style={{ textDecoration: "underline", background: "none", border: 0, color: "inherit", cursor: "pointer", padding: 0, font: "inherit" }}>
        {off ? "Count my visits again" : "Don’t count my visits"}
      </button>
    </p>
  );
}
