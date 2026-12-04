import type { ErrorKey } from "@wa-sim/contracts";
import { ERROR_CATALOGUE } from "@wa-sim/contracts";
import { randomBytes } from "node:crypto";

/** Management API error (JSON `{ error: { code, message, details? } }`). */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what = "Resource") => new HttpError(404, "NOT_FOUND", `${what} not found`);
export const badRequest = (message: string, details?: unknown) => new HttpError(400, "BAD_REQUEST", message, details);
export const conflict = (message: string) => new HttpError(409, "CONFLICT", message);
export const unauthorized = (message = "Authentication required") => new HttpError(401, "UNAUTHORIZED", message);
export const forbidden = (message = "Forbidden") => new HttpError(403, "FORBIDDEN", message);

/** Graph API error object, shaped like Meta's error response. */
export class GraphApiError extends Error {
  readonly status: number;
  readonly body: { error: Record<string, unknown> };
  constructor(key: ErrorKey, detail?: string, extra: Record<string, unknown> = {}) {
    const def = ERROR_CATALOGUE[key];
    const message = detail ? `${def.title}. ${detail}` : def.title;
    super(message);
    this.status = def.status;
    this.body = {
      error: {
        message,
        type: def.type,
        code: def.code,
        error_subcode: undefined,
        fbtrace_id: randomBytes(6).toString("hex"),
        ...extra,
      },
    };
    // Strip undefined so responses stay clean JSON.
    this.body.error = JSON.parse(JSON.stringify(this.body.error));
  }
}
