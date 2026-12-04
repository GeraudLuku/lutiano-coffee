import { Router } from "express";
import multer from "multer";
import type { AppContext } from "../../context.js";
import { asyncRoute, paramOf } from "../../shared/http.js";
import { HttpError, notFound } from "../../shared/errors.js";
import { currentUser } from "../auth/middleware.js";
import { loadAccessibleProject } from "../projects/access.js";
import { listMedia } from "./list.js";
import { loadMedia, readMediaBytes, storeMedia } from "./service.js";

export function mediaRoutes(ctx: AppContext): Router {
  const r = Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: ctx.config.mediaMaxUploadBytes, files: 1 } });

  r.get("/projects/:id/media", asyncRoute(async (req, res) => {
    const project = await loadAccessibleProject(ctx, currentUser(res), paramOf(req, "id"));
    res.json({ items: await listMedia(ctx, project.id) });
  }));

  r.post("/projects/:id/media", upload.single("file"), asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    if (!req.file) throw new HttpError(400, "VALIDATION_ERROR", "file: a file part is required");
    const row = await storeMedia(ctx, user.email, project.id, {
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      originalName: req.file.originalname,
    });
    res.status(201).json({ media: row });
  }));

  r.get("/projects/:id/media/:mediaId/content", asyncRoute(async (req, res) => {
    const project = await loadAccessibleProject(ctx, currentUser(res), paramOf(req, "id"));
    const row = await loadMedia(ctx, project.id, paramOf(req, "mediaId")).catch(() => {
      throw notFound("Media");
    });
    const bytes = await readMediaBytes(ctx, row);
    res.setHeader("Content-Type", row.mimeType);
    res.setHeader("Cache-Control", "private, max-age=300");
    res.end(bytes);
  }));

  void upload;
  return r;
}
