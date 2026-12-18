import type { ZodType } from "zod";
import { registrationState } from "@/lib/db/public";
import { cell, FORMS, isFormKey } from "@/lib/forms";
import { clientIp, json, limitHit, makeRef, readJson, sameOrigin } from "@/lib/security";
import { appendRow, sheetsConfigured } from "@/lib/sheets";
import { fieldErrors } from "@/lib/validation";
import { after } from "next/server";
import { dbConfigured } from "@/lib/db/sql";
import { intake, notifyIntake } from "@/lib/db/intake";

export const runtime = "nodejs";

/**
 * One endpoint for every form. Validates, then writes to the CRM (Supabase) and mirrors to the Google Sheet when each is
 * configured. Acknowledgement and team-alert emails go out after the response, so the visitor never waits on email.
 */
export async function POST(req: Request, ctx: { params: Promise<{ form: string }> }) {
  const { form } = await ctx.params;
  if (!isFormKey(form)) return json({ error: "not_found", message: "Unknown form." }, 404);
  if (!sameOrigin(req)) return json({ error: "forbidden", message: "Cross-site request blocked." }, 403);
  const reg = form === "audience" || form === "candidate" ? await registrationState() : null;
  if (form === "audience" && !reg?.audienceOpen) {
    return json({ error: "closed", message: "Audience registration is paused right now." }, 403);
  }
  if (form === "candidate" && !reg?.candidateOpen) {
    return json({ error: "closed", message: "Candidate registration has closed." }, 403);
  }
  if (!limitHit(`${form}:${clientIp(req)}`, 6)) {
    return json({ error: "rate_limited", message: "Too many attempts. Please wait a minute and try again." }, 429, { "Retry-After": "60" });
  }

  const body = await readJson(req);
  if (!body || typeof body !== "object") return json({ error: "bad_request", message: "Malformed submission." }, 400);
  // Honeypot: a hidden field real visitors never fill. Pretend success so bots learn nothing.
  if ((body as { website?: unknown }).website) return json({ ok: true }, 201);

  const spec = FORMS[form];
  const parsed = (spec.schema as ZodType<Record<string, unknown>>).safeParse(body);
  if (!parsed.success) return json({ error: "validation", fields: fieldErrors(parsed.error) }, 422);

  const useDb = dbConfigured();
  const useSheet = sheetsConfigured();
  if (!useDb && !useSheet) {
    console.error("[submit] neither Supabase nor the Google Sheet is configured");
    return json({ error: "unavailable", message: "We can't take submissions right now. Please email us instead." }, 503);
  }

  const ref = ("prefix" in spec ? makeRef(spec.prefix) : makeRef("TBR-M"));
  let saved = false;

  if (useDb) {
    try {
      const r = await intake(form, parsed.data, ref);
      saved = true;
      after(() => notifyIntake(form, ref, r));
    } catch (e) {
      console.error("[submit] CRM write failed", form, (e as Error).message);
    }
  }

  if (useSheet) {
    const columns = ["Submitted at", "Reference", ...Object.values(spec.columns)];
    const row: Record<string, string | number> = { "Submitted at": new Date().toISOString(), Reference: ref };
    for (const [key, label] of Object.entries(spec.columns)) row[label] = cell(parsed.data[key]);
    try {
      await appendRow(spec.tab, columns, row);
      saved = true;
    } catch (e) {
      console.error("[submit] sheet append failed", form, (e as Error).message);
    }
  }

  if (!saved) return json({ error: "server", message: "We couldn't save that. Please try again in a moment." }, 502);
  return json({ ok: true, ref: "prefix" in spec ? ref : undefined }, 201);
}
