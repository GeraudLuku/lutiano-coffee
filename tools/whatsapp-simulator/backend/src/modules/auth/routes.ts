import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { asyncRoute, parse } from "../../shared/http.js";
import { SESSION_COOKIE, currentUser, readCookie, requireAuth } from "./middleware.js";
import { SESSION_TTL_MS, hasAnyUser, login, logout, setupAdmin } from "./service.js";

const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export function authRoutes(ctx: AppContext): Router {
  const r = Router();
  const cookieOptions = {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: ctx.config.nodeEnv === "production",
    maxAge: SESSION_TTL_MS,
    path: "/",
  };
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: ctx.config.loginRateLimitPer15Min,
    standardHeaders: true,
    legacyHeaders: false,
  });

  r.get("/setup", asyncRoute(async (_req, res) => {
    res.json({ setupRequired: !(await hasAnyUser(ctx.db)) });
  }));

  r.post("/setup", asyncRoute(async (req, res) => {
    const body = parse(credentials, req.body);
    const user = await setupAdmin(ctx.db, body.email, body.password);
    res.status(201).json({ user });
  }));

  r.post("/login", loginLimiter, asyncRoute(async (req, res) => {
    const body = parse(credentials, req.body);
    const { token, user } = await login(ctx.db, body.email, body.password);
    res.cookie(SESSION_COOKIE, token, cookieOptions);
    res.json({ user });
  }));

  r.post("/logout", asyncRoute(async (req, res) => {
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    if (token) await logout(ctx.db, token);
    res.clearCookie(SESSION_COOKIE, { path: "/" });
    res.status(204).end();
  }));

  r.get("/me", requireAuth(ctx), (_req, res) => {
    res.json({ user: currentUser(res) });
  });

  return r;
}
