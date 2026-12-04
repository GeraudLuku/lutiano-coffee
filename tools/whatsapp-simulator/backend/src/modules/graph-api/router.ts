import { Router, json, type Request, type Response } from "express";
import multer from "multer";
import type { AppContext } from "../../context.js";
import { GraphApiError, HttpError } from "../../shared/errors.js";
import { loadMedia, readMediaBytes, storeMedia } from "../media/service.js";
import { acceptOutboundMessage } from "./send-message.js";
import { authenticateGraphRequest, respondGraph, VERSION_RE } from "./context.js";
import { PROFILE_V21_0 } from "@wa-sim/contracts";
import { enabledScenarios, findScenario } from "../simulator/scenarios.js";

/**
 * Meta-compatible Graph API emulator. Paths follow the pinned profile:
 *   POST /{version}/{phone-number-id}/messages
 *   POST /{version}/{phone-number-id}/media
 *   GET  /{version}/{media-id}
 *   GET  /{version}/{media-id}/download
 * Every request, success or error, is written to the API inspector.
 */
export function graphApiRouter(ctx: AppContext): Router {
  const r = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: ctx.config.mediaMaxUploadBytes, files: 1 },
  });

  // Errors inside this router use the Graph error shape, not the management one.
  const graphError = (err: unknown, req: Request, res: Response, startedAt: number, projectId?: string | null, phoneNumberId?: string) => {
    let graphErr: GraphApiError;
    if (err instanceof GraphApiError) graphErr = err;
    else if (err instanceof HttpError) graphErr = new GraphApiError("INVALID_PARAMETER", err.message);
    else {
      ctx.logger.error({ err }, "graph api unhandled error");
      graphErr = new GraphApiError("INTERNAL");
    }
    return respondGraph(ctx, req, res, { status: graphErr.status, body: graphErr.body, projectId, phoneNumberId, startedAt })
      .catch((e) => ctx.logger.error({ err: e }, "failed to send graph error"));
  };

  r.post("/:version/:phoneNumberId/messages", json({ limit: "1mb" }), async (req, res, next) => {
    const startedAt = Date.now();
    const { version, phoneNumberId } = req.params as { version: string; phoneNumberId: string };
    let projectId: string | null = null;
    try {
      const { project, phone } = await authenticateGraphRequest(ctx, req, version, phoneNumberId);
      projectId = project.id;
      if (!phone) throw new GraphApiError("UNKNOWN_PHONE_NUMBER");
      if (req.body === undefined || typeof req.body !== "object") {
        throw new GraphApiError("INVALID_PARAMETER", "Request body must be a JSON object");
      }
      const accepted = await acceptOutboundMessage(ctx, project, phone, req.body);
      await respondGraph(ctx, req, res, {
        status: 200,
        projectId,
        phoneNumberId,
        startedAt,
        requestBody: req.body,
        body: {
          messaging_product: PROFILE_V21_0.messagingProduct,
          contacts: [{ input: accepted.to, wa_id: accepted.to }],
          messages: [{ id: accepted.wamid }],
        },
      });
    } catch (err) {
      return graphError(err, req, res, startedAt, projectId, phoneNumberId);
    }
  });

  r.post("/:version/:phoneNumberId/media", upload.single("file"), async (req, res) => {
    const startedAt = Date.now();
    const { version, phoneNumberId } = req.params as { version: string; phoneNumberId: string };
    let projectId: string | null = null;
    try {
      const { project, phone } = await authenticateGraphRequest(ctx, req, version, phoneNumberId);
      projectId = project.id;
      if (!req.file) throw new GraphApiError("INVALID_PARAMETER", "A 'file' part is required");
      const declared = String(req.body?.type ?? req.file.mimetype);
      const scenarios = await enabledScenarios(ctx, project.id);
      if (findScenario(scenarios, "media_unavailable")) throw new GraphApiError("MEDIA_UNAVAILABLE", "Simulated unavailable media");
      const row = await storeMedia(ctx, "graph-api", project.id, {
        buffer: req.file.buffer,
        mimeType: declared,
        originalName: req.file.originalname,
      }).catch((e: unknown) => {
        if (e instanceof HttpError && e.status === 400) throw new GraphApiError("INVALID_PARAMETER", e.message);
        throw e;
      });
      await respondGraph(ctx, req, res, { status: 200, projectId, phoneNumberId: phone?.phoneNumberId, startedAt, body: { id: row.mediaId } });
    } catch (err) {
      return graphError(err, req, res, startedAt, projectId, phoneNumberId);
    }
  });

  r.get("/:version/:mediaId", async (req, res, next) => {
    if (!VERSION_RE.test(req.params.version!)) return next();
    const startedAt = Date.now();
    const { version, mediaId } = req.params as { version: string; mediaId: string };
    let projectId: string | null = null;
    try {
      const { project } = await authenticateGraphRequest(ctx, req, version);
      projectId = project.id;
      const row = await loadMedia(ctx, project.id, mediaId).catch(() => {
        throw new GraphApiError("MEDIA_NOT_FOUND", `Media ID ${mediaId} does not exist`);
      });
      const base = `${req.protocol}://${req.get("host")}`;
      await respondGraph(ctx, req, res, {
        status: 200,
        projectId,
        startedAt,
        body: {
          messaging_product: PROFILE_V21_0.messagingProduct,
          url: `${base}/${version}/${mediaId}/download`,
          mime_type: row.mimeType,
          sha256: row.sha256,
          file_size: row.fileSize,
          id: row.mediaId,
        },
      });
    } catch (err) {
      return graphError(err, req, res, startedAt, projectId);
    }
  });

  r.get("/:version/:mediaId/download", async (req, res, next) => {
    if (!VERSION_RE.test(req.params.version!)) return next();
    const startedAt = Date.now();
    const { version, mediaId } = req.params as { version: string; mediaId: string };
    let projectId: string | null = null;
    try {
      const { project } = await authenticateGraphRequest(ctx, req, version);
      projectId = project.id;
      const row = await loadMedia(ctx, project.id, mediaId).catch(() => {
        throw new GraphApiError("MEDIA_NOT_FOUND", `Media ID ${mediaId} does not exist`);
      });
      const bytes = await readMediaBytes(ctx, row);
      res.setHeader("Content-Type", row.mimeType);
      res.setHeader("Content-Length", String(bytes.length));
      res.setHeader("X-Simulator-Media-Sha256", row.sha256);
      res.status(200).end(bytes);
    } catch (err) {
      return graphError(err, req, res, startedAt, projectId);
    }
  });

  // Malformed JSON bodies are Graph validation errors, not generic 400s.
  r.use((err: unknown, req: Request, res: Response, next: (e?: unknown) => void) => {
    if (err && typeof err === "object" && (err as { type?: string }).type === "entity.parse.failed") {
      const startedAt = Date.now();
      return graphError(new GraphApiError("INVALID_PARAMETER", "Request body is not valid JSON"), req, res, startedAt);
    }
    next(err);
  });

  return r;
}


