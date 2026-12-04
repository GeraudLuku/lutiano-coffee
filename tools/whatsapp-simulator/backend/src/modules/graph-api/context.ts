import type { Request, Response } from "express";
import { and, eq } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import { phoneNumbers, projects, projectSecrets, apiLogs, type Project, type PhoneNumber } from "../../database/schema/index.js";
import { GraphApiError } from "../../shared/errors.js";
import { sha256Hex } from "../../shared/crypto.js";
import { PROFILE_V21_0 } from "@wa-sim/contracts";

export const VERSION_RE = /^v\d+\.\d+$/;

/** Bearer token from the Authorization header, or undefined. */
export function bearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  const match = header?.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim();
}

/** Masks credentials for logs: keeps the scheme and the last four characters only. */
export function maskedAuthorization(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header) return undefined;
  const token = bearerToken(req);
  if (!token) return "[redacted]";
  return `Bearer ****${token.slice(-4)}`;
}

/**
 * Authenticates a Graph API request. The token identifies the project; the phone
 * number must belong to that project. Order of checks mirrors the Graph API:
 * version, token, phone number, project and phone status, then the API version.
 */
export async function authenticateGraphRequest(
  ctx: AppContext,
  req: Request,
  version: string,
  phoneNumberId?: string,
): Promise<{ project: Project; phone: PhoneNumber | null }> {
  if (!VERSION_RE.test(version) || version !== PROFILE_V21_0.version) {
    throw new GraphApiError("UNSUPPORTED_API_VERSION", `'${version}' is not supported. Supported: ${PROFILE_V21_0.version}`);
  }
  const token = bearerToken(req);
  if (!token) throw new GraphApiError("INVALID_TOKEN");

  const [row] = await ctx.db
    .select({ project: projects })
    .from(projectSecrets)
    .innerJoin(projects, eq(projects.id, projectSecrets.projectId))
    .where(eq(projectSecrets.accessTokenHash, sha256Hex(token)))
    .limit(1);
  if (!row) throw new GraphApiError("INVALID_TOKEN");
  const project = row.project;

  let phone: PhoneNumber | null = null;
  if (phoneNumberId !== undefined) {
    const [p] = await ctx.db
      .select()
      .from(phoneNumbers)
      .where(and(eq(phoneNumbers.phoneNumberId, phoneNumberId), eq(phoneNumbers.projectId, project.id)))
      .limit(1);
    if (!p) throw new GraphApiError("UNKNOWN_PHONE_NUMBER", `Phone number ID ${phoneNumberId} is not registered for this project`);
    if (p.status !== "active") throw new GraphApiError("PHONE_NUMBER_DISABLED");
    phone = p;
  }
  if (project.status !== "active") throw new GraphApiError("PROJECT_DISABLED");
  if (project.apiVersion !== version) {
    throw new GraphApiError("UNSUPPORTED_API_VERSION", `Project is pinned to ${project.apiVersion}, request used ${version}`);
  }
  return { project, phone };
}

/**
 * Sends a Graph API response and records it in the API inspector. Logging happens
 * before the response is sent so every response shown to the client is inspectable.
 */
export async function respondGraph(
  ctx: AppContext,
  req: Request,
  res: Response,
  opts: { status: number; body: unknown; projectId?: string | null; phoneNumberId?: string; startedAt: number; requestBody?: unknown },
): Promise<void> {
  const durationMs = Date.now() - opts.startedAt;
  const error = (opts.body as any)?.error;
  const headers: Record<string, string | undefined> = {
    "content-type": req.headers["content-type"],
    accept: req.headers.accept,
    authorization: maskedAuthorization(req),
    "user-agent": req.headers["user-agent"],
  };
  const [log] = await ctx.db
    .insert(apiLogs)
    .values({
      projectId: opts.projectId ?? null,
      method: req.method,
      path: req.originalUrl.split("?")[0]!,
      phoneNumberId: opts.phoneNumberId,
      requestHeaders: JSON.parse(JSON.stringify(headers)),
      requestBody: (opts.requestBody ?? null) as object | null,
      responseStatus: opts.status,
      responseBody: opts.body as object,
      errorCode: typeof error?.code === "number" ? error.code : null,
      durationMs,
    })
    .returning({ id: apiLogs.id });
  if (opts.projectId) ctx.realtime.emit(opts.projectId, "api_log.created", { logId: log?.id });
  res.status(opts.status).json(opts.body);
}

