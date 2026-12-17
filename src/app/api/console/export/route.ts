import { assertStaff } from "@/lib/auth";
import { q } from "@/lib/db/sql";

const TABLES: Record<string, string> = {
  leads: "ref,kind,stage,title,name,email,phone,product,value_inr,source,next_action,next_action_on,created_at",
  applications: "ref,season,status,full_name,email,phone,college,course,grad_year,industry,skills,score,created_at",
  organisations: "kind,name,city,segment,priority,website,notes,created_at",
  registrations: "ref,kind,status,full_name,email,phone,org_name,designation,dietary,accessibility,checked_in_at,created_at",
  email_log: "to_email,template,subject,status,error,created_at",
  transactions: "occurred_on,kind,category,description,amount_inr,gst_inr,method,reference,counterparty,partner,created_at",
  invoices: "number,status,issued_on,due_on,amount_inr,tax_mode,paid_inr,created_at",
  tasks: "title,status,priority,due_on,completed_at,created_at",
};
const FOUNDERS_ONLY = new Set(["transactions", "invoices"]);

/** CSV download of a console table. Cells starting with = + - @ are neutralised for spreadsheet safety. */
export async function GET(req: Request) {
  let me;
  try { me = await assertStaff(); } catch { return new Response("Forbidden", { status: 403 }); }
  const url = new URL(req.url);
  const table = url.searchParams.get("table") ?? "";
  if (FOUNDERS_ONLY.has(table) && me.role !== "founder") return new Response("Founders only", { status: 403 });
  const cols = TABLES[table];
  if (!cols) return new Response("Unknown table", { status: 400 });
  const ev = url.searchParams.get("event");
  const rows = table === "registrations" && ev && /^[0-9a-f-]{36}$/.test(ev)
    ? await q(`select ${cols} from registrations where event_id = $1 order by created_at limit 20000`, [ev])
    : await q(`select ${cols} from ${table} order by created_at desc limit 20000`);
  const head = cols.split(",");
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = [head.join(","), ...rows.map((r) => head.map((h) => cell(r[h])).join(","))].join("\r\n");
  return new Response("﻿" + body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="tbr-${table}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
