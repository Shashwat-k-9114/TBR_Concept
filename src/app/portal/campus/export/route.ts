import { requireCollege } from "@/lib/talent/access";
import { q } from "@/lib/db/sql";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Neutralise spreadsheet formulas and quote everything.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

/** Participation report for the college's own records. No contact details, no pitch content. */
export async function GET(req: Request) {
  const org = new URL(req.url).searchParams.get("org") ?? undefined;
  const me = await requireCollege(org);
  const rows = await q<Record<string, unknown>>(
    `select a.full_name as "Student", a.course as "Course", a.grad_year as "Graduation year", a.industry as "Discipline", a.season as "Season",
            coalesce(e.title, '') as "Show", coalesce(a.attendance, '') as "Attendance", a.status as "Result"
     from applications a left join events e on e.id = a.event_id where a.org_id = $1 order by a.season, a.full_name`, [me.viewOrg]);
  const head = ["Student", "Course", "Graduation year", "Discipline", "Season", "Show", "Attendance", "Result"];
  const csv = [head.map(cell).join(","), ...rows.map((r) => head.map((h) => cell(r[h])).join(","))].join("\r\n");
  return new Response(`\ufeff${csv}`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="TBR participation report.csv"`, "cache-control": "no-store" } });
}
