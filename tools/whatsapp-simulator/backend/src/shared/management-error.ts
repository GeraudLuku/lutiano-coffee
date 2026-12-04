import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { GraphApiError, HttpError } from "./errors.js";
import type { Logger } from "./logger.js";

/** Central error handler for the management API and fallback for everything else. */
export function managementErrorHandler(logger: Logger) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
      return;
    }
    if (err instanceof ZodError) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: err.issues[0]?.message ?? "Invalid request", details: err.issues } });
      return;
    }
    if (err && typeof err === "object" && "type" in err && (err as { type?: string }).type === "entity.parse.failed") {
      // Graph API paths answer in the Graph error shape.
      if (/^\/v\d+\.\d+\//.test(req.path)) {
        const graphErr = new GraphApiError("INVALID_PARAMETER", "Request body is not valid JSON");
        res.status(graphErr.status).json(graphErr.body);
        return;
      }
      res.status(400).json({ error: { code: "INVALID_JSON", message: "Request body is not valid JSON" } });
      return;
    }
    logger.error({ err, path: req.path }, "unhandled error");
    res.status(500).json({ error: { code: "INTERNAL", message: "Internal server error" } });
  };
}
