import { desc, eq } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import { media } from "../../database/schema/index.js";

export async function listMedia(ctx: AppContext, projectId: string) {
  return ctx.db.select().from(media).where(eq(media.projectId, projectId)).orderBy(desc(media.createdAt)).limit(500);
}
