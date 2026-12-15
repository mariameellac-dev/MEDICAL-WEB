import "server-only";
import { db } from "./db";

/** Journal des actions (CDC §4.3). Ne jamais y mettre de données patients nominatives. */
export async function audit(userId: string | null, action: string, entity: string, entityId?: string | null, details = "") {
  await db.auditLog.create({ data: { userId, action, entity, entityId: entityId ?? null, details: details.slice(0, 500) } });
}
