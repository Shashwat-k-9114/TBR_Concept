import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";
import { createTask } from "@/lib/actions/tasks";
import { Field, Head } from "@/components/console/ui";
import { TaskBoard } from "@/components/console/TaskBoard";
import { Submit } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function Tasks({ searchParams }: { searchParams: Promise<{ who?: string }> }) {
  const me = await requireStaff("editor");
  const { who = "me" } = await searchParams;
  const [tasks, staff, leads, events] = await Promise.all([
    q<{ id: string; title: string; notes: string | null; status: "todo" | "doing" | "done"; priority: string; due_on: string | null; assignee: string | null; lead_id: string | null; lead: string | null; event: string | null; overdue: boolean }>(
      `select t.id, t.title, t.notes, t.status, t.priority, t.due_on, coalesce(u.full_name, u.email) assignee, t.lead_id, l.title lead, e.title event,
              (t.due_on < current_date and t.status <> 'done') overdue
       from tasks t left join users u on u.id = t.assignee_id left join leads l on l.id = t.lead_id left join events e on e.id = t.event_id
       where ($1 = 'all' or t.assignee_id = $2) and (t.status <> 'done' or t.completed_at > now() - interval '14 days')
       order by (t.priority = 'high') desc, t.due_on nulls last, t.created_at limit 500`, [who === "all" ? "all" : "me", me.id]),
    q<{ id: string; label: string }>("select id, coalesce(full_name, email) as label from users where role in ('founder', 'team', 'editor') order by 2"),
    q<{ id: string; title: string }>("select id, title from leads where stage not in ('won', 'lost') order by updated_at desc limit 300"),
    q<{ id: string; title: string }>("select id, title from events order by starts_at desc nulls last"),
  ]);
  return (
    <>
      <Head help="leads" title="Tasks" lede="Who is doing what, by when. Drag a card between columns, or tap a card's buttons on a phone."
        actions={<><Link className="adm-btn" href="/admin/tasks?who=me" aria-current={who !== "all" ? "page" : undefined}>Mine</Link><Link className="adm-btn" href="/admin/tasks?who=all">Everyone</Link></>} />
      <TaskBoard tasks={tasks} />
      <form id="new" action={createTask} className="con-card con-form" style={{ marginTop: 18, maxWidth: 900 }}>
        <h2>New task</h2>
        <Field label="What needs doing"><input name="title" required /></Field>
        <div className="con-form-row">
          <Field label="Assign to"><select name="assignee_id" defaultValue={me.id}>{staff.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></Field>
          <Field label="Due"><input name="due_on" type="date" /></Field>
          <Field label="Priority"><select name="priority" defaultValue="normal"><option>low</option><option>normal</option><option>high</option></select></Field>
        </div>
        <div className="con-form-row">
          <Field label="About a lead"><select name="lead_id" defaultValue=""><option value="">–</option>{leads.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></Field>
          <Field label="For an event"><select name="event_id" defaultValue=""><option value="">–</option>{events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></Field>
        </div>
        <Field label="Notes"><textarea name="notes" rows={2} /></Field>
        <div><Submit pendingText="Adding…" doneText="Added ✓">Add task</Submit></div>
      </form>
    </>
  );
}
