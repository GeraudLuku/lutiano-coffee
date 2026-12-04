import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import { join, resolve } from "node:path";
import { and, eq } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import { media, type Media } from "../../database/schema/index.js";
import { HttpError, notFound } from "../../shared/errors.js";
import { newMediaId } from "../../shared/ids.js";
import { PROFILE_V21_0 } from "@wa-sim/contracts";
import { audit } from "../audit.js";

const allowedMime = new Set<string>(PROFILE_V21_0.limits.mediaMimeTypes);

export function assertMediaAllowed(mimeType: string, size: number, maxBytes: number): void {
  if (!allowedMime.has(mimeType)) {
    throw new HttpError(400, "UNSUPPORTED_MEDIA_TYPE", `Media type '${mimeType}' is not supported (allowed: ${[...allowedMime].join(", ")})`);
  }
  if (size <= 0) throw new HttpError(400, "VALIDATION_ERROR", "File is empty");
  if (size > maxBytes) throw new HttpError(413, "PAYLOAD_TOO_LARGE", `File exceeds the ${maxBytes} byte limit`);
}

function storagePath(ctx: AppContext, projectId: string, mediaId: string): string {
  return join(resolve(ctx.config.mediaStoragePath), projectId, mediaId);
}

/** Stores an upload on the configured storage path. Storage is abstracted behind this module. */
export async function storeMedia(
  ctx: AppContext,
  actor: string,
  projectId: string,
  file: { buffer: Buffer; mimeType: string; originalName: string },
): Promise<Media> {
  assertMediaAllowed(file.mimeType, file.buffer.length, ctx.config.mediaMaxUploadBytes);
  const mediaId = newMediaId();
  const key = `${projectId}/${mediaId}`;
  await fs.mkdir(join(resolve(ctx.config.mediaStoragePath), projectId), { recursive: true });
  await fs.writeFile(storagePath(ctx, projectId, mediaId), file.buffer);
  const [row] = await ctx.db
    .insert(media)
    .values({
      projectId,
      mediaId,
      storageKey: key,
      mimeType: file.mimeType,
      fileSize: file.buffer.length,
      sha256: createHash("sha256").update(file.buffer).digest("hex"),
      originalFilename: file.originalName.slice(0, 200),
    })
    .returning();
  await audit(ctx.db, projectId, actor, "media.uploaded", { mediaId, mimeType: file.mimeType, size: file.buffer.length });
  return row!;
}

export async function loadMedia(ctx: AppContext, projectId: string, mediaId: string): Promise<Media> {
  const [row] = await ctx.db.select().from(media).where(and(eq(media.projectId, projectId), eq(media.mediaId, mediaId))).limit(1);
  if (!row) throw notFound("Media");
  return row;
}

export async function readMediaBytes(ctx: AppContext, row: Media): Promise<Buffer> {
  return fs.readFile(storagePath(ctx, row.projectId, row.mediaId));
}

export const newUploadName = () => randomUUID();
