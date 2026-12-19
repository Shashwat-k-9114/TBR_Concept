"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { movePost } from "@/lib/actions/social";
import { istDate } from "@/lib/time";
import { Glyph } from "@/components/social/Glyph";

type P = { id: string; title: string; status: string; platforms: string[]; format: string; scheduled_at: string | null; day: string | null; assignee: string | null };

/** Month grid, Monday first. Drag a post to another day to reschedule it (time of day is kept). */
export function SocialCalendar({ start, month, posts }: { start: string; month: string; posts: P[] }) {
  const [items, apply] = useOptimistic(posts, (cur, m: { id: string; day: string }) => cur.map((p) => (p.id === m.id ? { ...p, day: m.day } : p)));
  const [, run] = useTransition();
  const today = istDate();
  const days = Array.from({ length: 42 }, (_, i) => new Date(Date.parse(`${start}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10));
  return (
    <div className="con-cal" role="grid" aria-label="Posts by day">
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="dow">{d}</div>)}
      {days.map((d) => {
        const list = items.filter((p) => p.day === d);
        const out = !d.startsWith(month);
        return (
          <div key={d} className={`${out ? "out" : ""}${list.length ? "" : " empty"}${d === today ? " today" : ""}`}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const id = e.dataTransfer.getData("text/plain"); if (id) run(async () => { apply({ id, day: d }); await movePost(id, d); }); }}>
            <span className="num"><span>{new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", timeZone: "UTC" })}</span><Link href={`/admin/social/new?date=${d}`} aria-label={`New post on ${d}`} style={{ textDecoration: "none" }}>＋</Link></span>
            {list.map((p) => (
              <Link key={p.id} href={`/admin/social/${p.id}`} className="con-chip" data-s={p.status} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)} title={`${p.title} · ${p.status}${p.assignee ? ` · ${p.assignee}` : ""}`}>
                <span className="cal-plats">{p.platforms.map((x) => <Glyph key={x} p={x} size={13} />)}</span>
                <span className="cal-t">{p.scheduled_at ? new Date(p.scheduled_at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : ""}</span>
                <span className="cal-title">{p.title}</span>
              </Link>
            ))}
          </div>
        );
      })}
    </div>
  );
}
