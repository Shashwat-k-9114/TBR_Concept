"use client";

import "./form-stage.css";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export type StageKind = "candidate" | "audience" | "company" | "college" | "sponsor" | "contact";

/** Which form fields each pass shows. Names match the form inputs; the first one with a value wins. */
const SPEC: Record<StageKind, { label: string; title: string[]; sub: string[]; chip: string[]; blank: string; foot: string; done: string }> = {
  candidate: { label: "Candidate pass", title: ["fullName"], sub: ["college", "course"], chip: ["industry"], blank: "Your name here", foot: "Admit one · Season 02", done: "Application received" },
  audience: { label: "Audience ticket", title: ["name"], sub: ["email"], chip: ["qty", "customQty"], blank: "Your name here", foot: "Entry · Food · Goodies", done: "Interest registered" },
  company: { label: "Recruiter pass", title: ["organization"], sub: ["contactName", "role"], chip: ["industry"], blank: "Your organisation", foot: "Panel · Season 01", done: "Enquiry received" },
  college: { label: "College pass", title: ["institution"], sub: ["contactName", "city"], chip: ["studentCount"], blank: "Your institution", foot: "Campus partner", done: "Enquiry received" },
  sponsor: { label: "Partner pass", title: ["organization"], sub: ["contactName", "role"], chip: ["interest", "category"], blank: "Your organisation", foot: "Partnership · Season 01", done: "Enquiry received" },
  contact: { label: "A note for the team", title: ["name"], sub: ["topic", "email"], chip: [], blank: "Your name", foot: "Read by a person", done: "Message received" },
};

type Snap = { title: string; sub: string; chip: string; progress: number; step: string };
const EMPTY: Snap = { title: "", sub: "", chip: "", progress: 0, step: "" };

function readValue(form: HTMLFormElement, name: string): string {
  const el = form.elements.namedItem(name);
  if (!el) return "";
  if (el instanceof HTMLSelectElement) return el.value ? el.selectedOptions[0]?.text ?? "" : "";
  if (el instanceof RadioNodeList) return el.value;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return el.value.trim();
  return "";
}

function snapshot(root: HTMLElement, kind: StageKind): Snap | null {
  const form = root.querySelector("form");
  if (!form) return null;
  const spec = SPEC[kind];
  const first = (names: string[]) => names.map((n) => readValue(form, n)).find(Boolean) ?? "";
  const subs = spec.sub.map((n) => readValue(form, n)).filter(Boolean).slice(0, 2).join(" · ");
  const req = Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("[required]"));
  const filled = req.filter((el) => (el instanceof HTMLInputElement && el.type === "checkbox" ? el.checked : !!el.value.trim())).length;
  let progress = req.length ? filled / req.length : 0;
  // Multi-step forms: count finished steps too.
  const steps = form.querySelectorAll('ol[aria-label="Progress"] > li');
  let step = "";
  if (steps.length) {
    const at = Array.from(steps).findIndex((li) => li.getAttribute("aria-current") === "step");
    progress = (Math.max(0, at) + progress) / steps.length;
    step = `Step ${at + 1} of ${steps.length}`;
  }
  let chip = first(spec.chip);
  if (kind === "audience" && chip) chip = `${chip === "custom" ? "More" : chip} ${chip === "1" ? "ticket" : "tickets"}`;
  return { title: first(spec.title), sub: subs, chip, progress: Math.min(1, progress), step };
}

/**
 * Wraps a lead form with a live pass: it fills in as the person types, tilts toward the pointer,
 * the stage light over it brightens as required fields are completed, and on success it turns over to show the reference.
 * Render it as the root of both the form branch and the success branch so its state survives the switch.
 */
export function FormStage({ kind, done, reference, children }: { kind: StageKind; done?: boolean; reference?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [s, setS] = useState<Snap>(EMPTY);
  const spec = SPEC[kind];

  const read = useCallback(() => { if (root.current) { const n = snapshot(root.current, kind); if (n) setS(n); } }, [kind]);
  useEffect(() => {
    read();
    const el = root.current;
    if (!el) return;
    // Steps re-render fields without input events, so also re-read on DOM changes.
    const mo = new MutationObserver(() => read());
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-current"] });
    return () => mo.disconnect();
  }, [read]);

  useEffect(() => {
    const c = card.current;
    if (!c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      c.style.setProperty("--rx", `${(-y * 14).toFixed(2)}deg`);
      c.style.setProperty("--ry", `${(x * 18).toFixed(2)}deg`);
      c.style.setProperty("--mx", `${((x + 0.5) * 100).toFixed(1)}%`);
      c.style.setProperty("--my", `${((y + 0.5) * 100).toFixed(1)}%`);
    };
    const leave = () => { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); };
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerleave", leave);
    return () => { c.removeEventListener("pointermove", move); c.removeEventListener("pointerleave", leave); };
  }, []);

  const pct = Math.round((done ? 1 : s.progress) * 100);
  return (
    <div ref={root} className="fs" data-kind={kind} onInput={read} onChange={read}>
      <div className="fs-stage" aria-hidden style={{ ["--p" as string]: done ? 1 : s.progress }}>
        <div className="fs-beam" />
        <div ref={card} className="fs-card" data-done={done ? "" : undefined}>
          <div className="fs-face fs-front">
            <div className="fs-foil" />
            <div className="fs-main">
              <p className="fs-label">{spec.label}</p>
              <p className="fs-title" data-blank={s.title ? undefined : ""}>{s.title || spec.blank}</p>
              <p className="fs-sub">{s.sub || "\u00a0"}</p>
              <div className="fs-row">
                {s.chip ? <span className="fs-chip">{s.chip}</span> : <span />}
                <span className="fs-foot">{spec.foot}</span>
              </div>
            </div>
            <div className="fs-stub">
              <span className="fs-brand">The Believing Room</span>
              <span className="fs-ring" style={{ ["--pct" as string]: `${pct * 3.6}deg` }}><b>{pct}%</b></span>
              <span className="fs-preview">{s.step || "Preview"}</span>
            </div>
          </div>
          <div className="fs-face fs-back">
            {done && (
              <>
                <p className="fs-label">{spec.label}</p>
                <p className="fs-stamp">{spec.done}</p>
                {reference && <p className="fs-ref">Reference {reference}</p>}
                <p className="fs-sub">{s.title}</p>
              </>
            )}
          </div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{done ? "" : pct === 100 ? "All required details are filled in." : ""}</p>
      {children}
    </div>
  );
}
