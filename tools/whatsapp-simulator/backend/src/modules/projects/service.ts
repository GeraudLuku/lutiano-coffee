import { desc, eq, sql } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import { decryptSecret, encryptSecret, sha256Hex } from "../../shared/crypto.js";
import { projects, projectSecrets, type Project } from "../../database/schema/index.js";
import { newAccessToken, newAppSecret, newVerifyToken, newWabaId } from "../../shared/ids.js";
import { assertSafeWebhookUrl, UnsafeDestinationError } from "../../shared/ssrf.js";
import { badRequest, conflict } from "../../shared/errors.js";
import { audit } from "../audit.js";
import { PROFILE_V21_0 } from "@wa-sim/contracts";
import { resolveSettings, type ProjectSettings } from "./settings.js";

export type SecretKind = "access_token" | "app_secret" | "verify_token";

export type CreateProjectInput = { name: string; description?: string; apiVersion?: string };

export function maskSecret(value: string): string {
  return value.length <= 8 ? "••••" : `${value.slice(0, 6)}••••${value.slice(-4)}`;
}

export function assertSupportedVersion(version: string) {
  if (version !== PROFILE_V21_0.version) {
    throw badRequest(`apiVersion: unsupported profile '${version}' (supported: ${PROFILE_V21_0.version})`);
  }
}

export async function createProject(ctx: AppContext, actor: string, createdBy: string, input: CreateProjectInput) {
  const version = input.apiVersion ?? PROFILE_V21_0.version;
  assertSupportedVersion(version);
  const accessToken = newAccessToken();
  const appSecret = newAppSecret();
  const verifyToken = newVerifyToken();
  const key = ctx.config.encryptionKey;
  const [project] = await ctx.db.transaction(async (tx) => {
    const [p] = await tx
      .insert(projects)
      .values({
        name: input.name,
        description: input.description ?? "",
        apiVersion: version,
        wabaId: newWabaId(),
        settings: resolveSettings({}, ctx.config.sessionWindowHours),
        createdBy,
      })
      .returning();
    await tx.insert(projectSecrets).values({
      projectId: p!.id,
      encryptedAccessToken: encryptSecret(accessToken, key),
      accessTokenHash: sha256Hex(accessToken),
      encryptedAppSecret: encryptSecret(appSecret, key),
      encryptedVerifyToken: encryptSecret(verifyToken, key),
    });
    return [p!];
  });
  await audit(ctx.db, project!.id, actor, "project.created", { name: project!.name });
  return project!;
}

export type UpdateProjectInput = {
  name?: string;
  description?: string;
  status?: "active" | "disabled";
  webhookUrl?: string | null;
  settings?: Partial<ProjectSettings>;
};

export async function updateProject(ctx: AppContext, actor: string, project: Project, input: UpdateProjectInput) {
  const patch: Partial<typeof projects.$inferInsert> = { updatedAt: new Date() };
  if (input.name !== undefined) patch.name = input.name;
  if (input.description !== undefined) patch.description = input.description;
  if (input.status !== undefined) patch.status = input.status;
  if (input.settings !== undefined) {
    patch.settings = resolveSettings({ ...(project.settings as object), ...input.settings }, ctx.config.sessionWindowHours);
  }
  if (input.webhookUrl !== undefined) {
    if (input.webhookUrl !== null) {
      try {
        await assertSafeWebhookUrl(input.webhookUrl, {
          allowHttp: ctx.config.webhookAllowHttp,
          allowPrivateDestinations: ctx.config.webhookAllowPrivateDestinations,
        });
      } catch (err) {
        if (err instanceof UnsafeDestinationError) throw badRequest(`webhookUrl: ${err.message}`);
        throw err;
      }
    }
    if (input.webhookUrl !== project.webhookUrl) {
      patch.webhookUrl = input.webhookUrl;
      patch.webhookVerifiedAt = null; // a new URL must be verified again
    }
  }
  const [updated] = await ctx.db.update(projects).set(patch).where(eq(projects.id, project.id)).returning();
  await audit(ctx.db, project.id, actor, "project.updated", {
    fields: Object.keys(input),
    webhookUrlChanged: input.webhookUrl !== undefined && input.webhookUrl !== project.webhookUrl,
  });
  ctx.realtime.emit(project.id, "project.updated");
  return updated!;
}

export async function deleteProject(ctx: AppContext, actor: string, project: Project) {
  await audit(ctx.db, null, actor, "project.deleted", { projectId: project.id, name: project.name });
  await ctx.db.delete(projects).where(eq(projects.id, project.id));
}

export async function listProjects(ctx: AppContext) {
  return ctx.db.select().from(projects).orderBy(desc(projects.createdAt));
}

/** Returns the decrypted credentials. Callers must only expose them to authorized users. */
export async function readCredentials(ctx: AppContext, projectId: string) {
  const [row] = await ctx.db.select().from(projectSecrets).where(eq(projectSecrets.projectId, projectId)).limit(1);
  if (!row) throw conflict("Project has no credentials");
  const key = ctx.config.encryptionKey;
  return {
    accessToken: decryptSecret(row.encryptedAccessToken, key),
    appSecret: decryptSecret(row.encryptedAppSecret, key),
    verifyToken: decryptSecret(row.encryptedVerifyToken, key),
  };
}

export async function readMaskedCredentials(ctx: AppContext, projectId: string) {
  const c = await readCredentials(ctx, projectId);
  return {
    accessToken: maskSecret(c.accessToken),
    appSecret: maskSecret(c.appSecret),
    verifyToken: maskSecret(c.verifyToken),
  };
}

export async function rotateSecret(ctx: AppContext, actor: string, projectId: string, kind: SecretKind): Promise<string> {
  const value =
    kind === "access_token" ? newAccessToken() : kind === "app_secret" ? newAppSecret() : newVerifyToken();
  const key = ctx.config.encryptionKey;
  const patch =
    kind === "access_token"
      ? { encryptedAccessToken: encryptSecret(value, key), accessTokenHash: sha256Hex(value) }
      : kind === "app_secret"
        ? { encryptedAppSecret: encryptSecret(value, key) }
        : { encryptedVerifyToken: encryptSecret(value, key) };
  await ctx.db.update(projectSecrets).set({ ...patch, updatedAt: new Date() }).where(eq(projectSecrets.projectId, projectId));
  await audit(ctx.db, projectId, actor, "secret.rotated", { kind });
  return value;
}

export async function projectCounts(ctx: AppContext, projectId: string) {
  const rows = await ctx.db.execute<{ phones: number; conversations: number; messages: number; events: number }>(sql`
    select
      (select count(*)::int from phone_numbers where project_id = ${projectId}) as phones,
      (select count(*)::int from conversations where project_id = ${projectId}) as conversations,
      (select count(*)::int from messages where project_id = ${projectId}) as messages,
      (select count(*)::int from webhook_events where project_id = ${projectId}) as events
  `);
  return rows.rows[0]!;
}
