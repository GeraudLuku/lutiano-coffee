import type { NextFunction, Request, Response } from "express";
import type { AppContext } from "../../context.js";
import { unauthorized } from "../../shared/errors.js";
import { userForSession } from "./service.js";

export const SESSION_COOKIE = "wasim_session";

export type AuthUser = { id: string; email: string; role: string };

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export function requireAuth(ctx: AppContext) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = readCookie(req.headers.cookie, SESSION_COOKIE);
      if (!token) throw unauthorized();
      const user = await userForSession(ctx.db, token);
      if (!user) throw unauthorized("Session expired, please sign in again");
      res.locals.user = user satisfies AuthUser;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function currentUser(res: Response): AuthUser {
  return res.locals.user as AuthUser;
}
