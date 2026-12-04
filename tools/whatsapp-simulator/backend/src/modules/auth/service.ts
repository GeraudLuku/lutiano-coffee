import { and, eq, gt, lt, sql } from "drizzle-orm";
import type { Db } from "../../database/connection.js";
import { sessions, users } from "../../database/schema/index.js";
import { conflict, unauthorized, badRequest } from "../../shared/errors.js";
import { hashPassword, randomToken, sha256Hex, verifyPassword } from "../../shared/crypto.js";

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function hasAnyUser(db: Db): Promise<boolean> {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(users);
  return (row?.n ?? 0) > 0;
}

export function validatePassword(password: string): void {
  if (password.length < 10) throw badRequest("password: must be at least 10 characters");
}

/** First-run setup: creates the single administrator. Refused once any user exists. */
export async function setupAdmin(db: Db, email: string, password: string) {
  validatePassword(password);
  if (await hasAnyUser(db)) throw conflict("The simulator is already set up");
  const [user] = await db
    .insert(users)
    .values({ email: email.toLowerCase(), passwordHash: await hashPassword(password), role: "admin" })
    .returning({ id: users.id, email: users.email, role: users.role });
  return user!;
}

export async function login(db: Db, email: string, password: string) {
  const [user] = await db.select().from(users).where(sql`lower(${users.email}) = ${email.toLowerCase()}`).limit(1);
  const ok = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !ok) throw unauthorized("Invalid email or password");
  const token = randomToken(32);
  await db.insert(sessions).values({
    id: sha256Hex(token),
    userId: user.id,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  // Opportunistic cleanup of expired sessions.
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  return { token, user: { id: user.id, email: user.email, role: user.role } };
}

export async function logout(db: Db, token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, sha256Hex(token)));
}

export async function userForSession(db: Db, token: string) {
  const [row] = await db
    .select({ id: users.id, email: users.email, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256Hex(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}
