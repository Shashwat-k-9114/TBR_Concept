import { assertStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supa/server";

const TABLES: Record<string, string> = {
  leads: "ref,kind,stage,title,name,email,phone,product,value_inr,source,next_action,next_action_on,created_at",
  applications: "ref,season,status,full_name,email,phone,college,course,grad_year,industry,skills,score,created_at",
  organisations: "kind,name,city,segment,priority,website,notes,created_at",
  registrations: "ref,kind,status,full_name,email,phone,org_name,designation,dietary,accessibility,checked_in_at,created_at",
  email_log: "to_email,template,subject,status,error,created_at",
};

/** CSV download of a console table. Cells starting with = + - @ are neutralised for spreadsheet safety. */
export async function GET(req: Request) {
  try { await assertStaff(); } catch { return new Response("Forbidden", { status: 403 }); }
  const url = new URL(req.url);
  const table = url.searchParams.get("table") ?? "";
  const cols = TABLES[table];
  if (!cols) return new Response("Unknown table", { status: 400 });
  const sb = await serverClient();
  let q = sb.from(table).select(cols).limit(20000);
  const ev = url.searchParams.get("event");
  if (table === "registrations" && ev) q = q.eq("event_id", ev);
  const { data, error } = await q;
  if (error) return new Response(error.message, { status: 500 });
  const head = cols.split(",");
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = [head.join(","), ...((data ?? []) as unknown as Record<string, unknown>[]).map((r) => head.map((h) => cell(r[h])).join(","))].join("\r\n");
  return new Response("﻿" + body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="tbr-${table}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
