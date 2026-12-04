import type { Db } from "../database/connection.js";
import { auditLogs } from "../database/schema/index.js";

/** Records configuration changes and secret access. Never store secret values here. */
export async function audit(db: Db, projectId: string | null, actor: string, action: string, details: Record<string, unknown> = {}) {
  await db.insert(auditLogs).values({ projectId, actor, action, details });
}
