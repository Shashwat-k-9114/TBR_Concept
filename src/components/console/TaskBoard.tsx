"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { setTaskStatus } from "@/lib/actions/tasks";

type S = "todo" | "doing" | "done";
type T = { id: string; title: string; notes: string | null; status: S; priority: string; due_on: string | null; assignee: string | null; lead_id: string | null; lead: string | null; event: string | null; overdue: boolean };
const COLS: [S, string][] = [["todo", "To do"], ["doing", "Doing"], ["done", "Done"]];
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");

export function TaskBoard({ tasks }: { tasks: T[] }) {
  const [items, apply] = useOptimistic(tasks, (cur, m: { id: string; status: S }) => cur.map((t) => (t.id === m.id ? { ...t, status: m.status } : t)));
  const [, start] = useTransition();
  const [over, setOver] = useState<S | null>(null);
  const move = (id: string, status: S) => start(async () => { apply({ id, status }); await setTaskStatus(id, status); });
  return (
    <div className="con-kanban" style={{ gridAutoColumns: "minmax(16rem, 1fr)" }}>
      {COLS.map(([s, label]) => {
        const col = items.filter((t) => t.status === s);
        return (
          <section key={s} className={`con-col${over === s ? " is-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(s); }} onDragLeave={() => setOver(null)}
            onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) move(id, s); }}>
            <h3>{label}<span>{col.length}</span></h3>
            {col.length === 0 && <p className="adm-muted" style={{ fontSize: "0.8rem" }}>Nothing here.</p>}
            {col.map((t) => (
              <div key={t.id} draggable className="con-lead" onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)} style={{ borderLeft: t.priority === "high" ? "3px solid var(--adm-danger)" : undefined }}>
                <b style={{ textDecoration: t.status === "done" ? "line-through" : undefined }}>{t.title}</b>
                {t.notes && <span className="adm-muted" style={{ display: "block", fontSize: "0.78rem" }}>{t.notes}</span>}
                <small><span>{t.assignee ?? "unassigned"}</span><span style={{ color: t.overdue ? "var(--adm-danger)" : undefined }}>{day(t.due_on)}{t.overdue ? " · late" : ""}</span></small>
                {(t.lead || t.event) && <small style={{ marginTop: 4 }}>{t.lead_id ? <Link href={`/admin/leads/${t.lead_id}`}>{t.lead}</Link> : <span>{t.event}</span>}</small>}
                <div className="con-actions" style={{ marginTop: 6 }}>
                  {COLS.filter(([x]) => x !== s).map(([x, l]) => <button key={x} type="button" className="adm-btn adm-btn-small" onClick={() => move(t.id, x)}>{l}</button>)}
                </div>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
