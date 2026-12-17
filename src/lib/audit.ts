import "server-only";
import { q } from "@/lib/db/sql";

/** One line in the activity tracker. Never throws: logging must not break the action it describes. */
export async function audit(actorId: string | null, action: string, entity: string, entityId: string | null, summary: string) {
  try {
    await q("insert into audit_log (actor_id, action, entity, entity_id, summary) values ($1, $2, $3, $4, $5)", [actorId, action, entity, entityId, summary.slice(0, 500)]);
  } catch (e) {
    console.error("[audit]", (e as Error).message);
  }
}
