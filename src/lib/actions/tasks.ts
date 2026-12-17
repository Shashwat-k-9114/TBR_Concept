"use server";

import { revalidatePath } from "next/cache";
import { assertStaff } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { insert, one } from "@/lib/db/sql";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const refresh = (leadId?: string | null) => { revalidatePath("/admin/tasks"); revalidatePath("/admin"); revalidatePath("/admin/activity"); if (leadId) revalidatePath(`/admin/leads/${leadId}`); };

export async function createTask(f: FormData) {
  const me = await assertStaff("editor");
  const title = str(f, "title");
  if (!title) return;
  const t = await insert<{ id: string }>("tasks", {
    title, notes: str(f, "notes"), priority: str(f, "priority") ?? "normal", due_on: str(f, "due_on"), assignee_id: str(f, "assignee_id") ?? me.id,
    lead_id: str(f, "lead_id"), event_id: str(f, "event_id"), created_by: me.id,
  }, "id");
  const who = str(f, "assignee_id") && str(f, "assignee_id") !== me.id ? (await one<{ email: string; full_name: string | null }>("select email, full_name from users where id = $1", [str(f, "assignee_id")])) : null;
  await audit(me.id, "task.create", "task", t.id, `Task: ${title}${who ? ` → ${who.full_name ?? who.email}` : ""}`);
  refresh(str(f, "lead_id"));
}

export async function setTaskStatus(id: string, status: "todo" | "doing" | "done") {
  const me = await assertStaff("editor");
  const t = await one<{ title: string; lead_id: string | null }>(
    "update tasks set status = $1, completed_at = case when $1 = 'done' then now() else null end where id = $2 returning title, lead_id", [status, id]);
  if (t && status === "done") await audit(me.id, "task.done", "task", id, `Completed: ${t.title}`);
  refresh(t?.lead_id);
  return { ok: true };
}

export async function deleteTask(id: string) {
  await assertStaff();
  const t = await one<{ lead_id: string | null }>("delete from tasks where id = $1 returning lead_id", [id]);
  refresh(t?.lead_id);
}

/** Form-action version of setTaskStatus(id, "done"). */
export async function finishTask(id: string) {
  await setTaskStatus(id, "done");
}
