"use client";

import { useState, useTransition } from "react";
import { markEventWa } from "@/lib/actions/events";

export type EventWaRow = { id: string; name: string; sub: string; phone: string; href: string; text: string; sentBy: string | null };

/** One tap opens WhatsApp on this phone with the message typed, and records it so the team doesn't double-send. */
export function EventWaList({ eventId, group, rows }: { eventId: string; group: string; rows: EventWaRow[] }) {
  const [sent, setSent] = useState(() => new Map(rows.filter((r) => r.sentBy).map((r) => [r.id, r.sentBy!])));
  const [, start] = useTransition();
  const left = rows.filter((r) => !sent.has(r.id));
  const next = left[0]?.id;
  return (
    <>
      <p className="adm-muted" role="status">{rows.length - left.length} of {rows.length} sent{left.length ? `. ${left.length} to go.` : ". Everyone has their details."}</p>
      <ul className="con-list con-list-flush wa-send">
        {rows.map((r) => {
          const by = sent.get(r.id);
          return (
            <li key={r.id} className="wa-row" data-next={r.id === next || undefined}>
              <div><b>{r.name}</b><small className="adm-muted">{r.sub} · +{r.phone}</small></div>
              <div className="acct-actions">
                {by && <span className="con-pill" data-tone="ok">sent{by === "you" ? "" : ` by ${by}`}</span>}
                <a className={`adm-btn${by ? "" : " adm-btn-primary"}`} href={r.href} target="_blank" rel="noreferrer"
                  onClick={() => { if (!by) { setSent(new Map(sent).set(r.id, "you")); start(async () => { await markEventWa(eventId, group, r.id, r.phone, r.text); }); } }}>
                  {by ? "Send again" : "Open in WhatsApp"}
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
