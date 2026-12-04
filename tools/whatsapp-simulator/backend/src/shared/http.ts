import type { NextFunction, Request, Response } from "express";
import { z, ZodError, type ZodTypeAny } from "zod";
import { HttpError } from "./errors.js";

/** Parses a body/query with a zod schema, turning failures into 400 responses. */
export function parse<T extends ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  try {
    return schema.parse(data);
  } catch (err) {
    if (err instanceof ZodError) {
      const issues = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
      throw new HttpError(400, "VALIDATION_ERROR", issues[0] ? `${issues[0].path || "request"}: ${issues[0].message}` : "Invalid request", issues);
    }
    throw err;
  }
}

/** Wraps an async route handler so rejected promises reach the error middleware. */
export const asyncRoute =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };

export function paramOf(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== "string" || value.length === 0) throw new HttpError(400, "BAD_REQUEST", `Missing ${name}`);
  return value;
}

export function clientKey(req: Request): string {
  return req.ip ?? "unknown";
}
