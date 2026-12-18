"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

type Kind = "primary" | "default" | "danger" | "link";
const cls = (kind: Kind, small?: boolean) =>
  kind === "link" ? "adm-link" : `adm-btn${kind === "primary" ? " adm-btn-primary" : kind === "danger" ? " adm-btn-danger" : ""}${small ? " adm-btn-small" : ""}`;

/** Remembers that a save just finished, so the button can say "Saved" for a moment. */
function useDone(pending: boolean) {
  const was = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (pending) { was.current = true; return; }
    if (!was.current) return;
    was.current = false;
    setDone(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 1800);
  }, [pending]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return done;
}

/** A form's submit button that shows it is working and then that it worked. Use inside a <form>. */
export function Submit({ children, kind = "primary", small, pendingText = "Saving…", doneText = "Saved ✓", formAction, name, value }: {
  children: ReactNode; kind?: Kind; small?: boolean; pendingText?: string; doneText?: string | null;
  formAction?: (f: FormData) => void | Promise<void>; name?: string; value?: string;
}) {
  const { pending } = useFormStatus();
  const done = useDone(pending);
  return (
    <button type="submit" className={cls(kind, small)} disabled={pending} aria-busy={pending} formAction={formAction} name={name} value={value} data-done={done || undefined}>
      {pending ? pendingText : done && doneText ? doneText : children}
    </button>
  );
}

/** A submit button for things that can't be undone: asks first, in plain words. */
export function Confirm({ children, message, kind = "danger", small, formAction }: {
  children: ReactNode; message: string; kind?: Kind; small?: boolean; formAction?: (f: FormData) => void | Promise<void>;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={cls(kind, small)} disabled={pending} formAction={formAction}
      onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}>
      {pending ? "Working…" : children}
    </button>
  );
}
