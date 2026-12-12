"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { moveStage } from "@/lib/actions/crm";
import { STAGES, STAGE_LABEL, type Stage } from "@/lib/db/constants";

type L = { id: string; title: string; stage: string; value_inr: number; kind: string; next_action_on: string | null };
const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export function Kanban({ leads }: { leads: L[] }) {
  const [items, apply] = useOptimistic(leads, (cur, m: { id: string; stage: string }) => cur.map((l) => (l.id === m.id ? { ...l, stage: m.stage } : l)));
  const [, start] = useTransition();
  const [over, setOver] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const move = (id: string, stage: Stage) => start(async () => { apply({ id, stage }); await moveStage(id, stage); });

  return (
    <div className="con-kanban">
      {STAGES.map((s) => {
        const col = items.filter((l) => l.stage === s);
        return (
          <section key={s} className={`con-col${over === s ? " is-over" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setOver(s); }} onDragLeave={() => setOver(null)}
            onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) move(id, s); }}>
            <h3>{STAGE_LABEL[s]}<span>{col.length} · {inr(col.reduce((a, l) => a + l.value_inr, 0))}</span></h3>
            {col.map((l) => (
              <div key={l.id} draggable className={`con-lead${drag === l.id ? " is-dragging" : ""}`}
                onDragStart={(e) => { e.dataTransfer.setData("text/plain", l.id); setDrag(l.id); }} onDragEnd={() => setDrag(null)}>
                <Link href={`/admin/leads/${l.id}`} style={{ color: "inherit", textDecoration: "none" }}><b>{l.title}</b></Link>
                <small><span>{l.kind}</span><span>{inr(l.value_inr)}</span></small>
                <select aria-label={`Move ${l.title}`} value={l.stage} onChange={(e) => move(l.id, e.target.value as Stage)} style={{ marginTop: 6, width: "100%", minHeight: "2rem", fontSize: "0.8rem" }}>
                  {STAGES.map((x) => <option key={x} value={x}>{STAGE_LABEL[x]}</option>)}
                </select>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
