import { eq } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import { projects, type Project } from "../../database/schema/index.js";
import { notFound } from "../../shared/errors.js";
import type { AuthUser } from "../auth/middleware.js";

/**
 * Single choke point for project authorization. V1 has one administrator, who can
 * access every project. When project-level roles are added, only this function changes.
 * Unauthorized projects are reported as not found so their existence is not leaked.
 */
export function canAccessProject(user: AuthUser, _project: Project): boolean {
  return user.role === "admin";
}

export async function loadAccessibleProject(ctx: AppContext, user: AuthUser, projectId: string): Promise<Project> {
  const [project] = await ctx.db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project || !canAccessProject(user, project)) throw notFound("Project");
  return project;
}
