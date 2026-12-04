import { sql } from "drizzle-orm";
import type { Db } from "../database/connection.js";

/**
 * PostgreSQL-backed job queue. Jobs survive restarts: a job claimed by a crashed
 * process becomes claimable again once its lock expires. Claims use
 * FOR UPDATE SKIP LOCKED so several worker processes can run safely.
 */
export type JobType = "message.process" | "message.advance" | "webhook.deliver";

export type ClaimedJob = {
  id: string;
  type: JobType;
  payload: Record<string, unknown>;
  attempts: number;
};

/**
 * Queues a job due `delayMs` from the database clock. The database clock is the one
 * claims compare against, so a job is never queued for a time the claim cannot see.
 */
export async function enqueueJob(db: Db, type: JobType, payload: Record<string, unknown>, delayMs = 0): Promise<void> {
  await db.execute(sql`
    insert into jobs (type, payload, status, run_at)
    values (${type}, ${JSON.stringify(payload)}::jsonb, 'queued', now() + (${delayMs} * interval '1 millisecond'))
  `);
}

export async function claimJobs(db: Db, limit: number, lockMs: number): Promise<ClaimedJob[]> {
  const rows = await db.execute<{ id: string; type: JobType; payload: Record<string, unknown>; attempts: number }>(sql`
    update jobs set status = 'running',
                    attempts = attempts + 1,
                    locked_until = now() + (${lockMs} || ' milliseconds')::interval,
                    updated_at = now()
    where id in (
      select id from jobs
      where (status = 'queued' and run_at <= now())
         or (status = 'running' and locked_until < now())
      order by run_at
      limit ${limit}
      for update skip locked
    )
    returning id, type, payload, attempts
  `);
  return rows.rows.map((r) => ({ id: r.id, type: r.type, payload: r.payload, attempts: r.attempts }));
}

export async function completeJob(db: Db, id: string): Promise<void> {
  await db.execute(sql`update jobs set status = 'done', locked_until = null, updated_at = now() where id = ${id}`);
}

export async function failJob(db: Db, id: string, error: string, maxAttempts = 5): Promise<void> {
  await db.execute(sql`
    update jobs set status = case when attempts >= ${maxAttempts} then 'failed' else 'queued' end,
                    run_at = now() + (least(power(2, attempts), 300) || ' seconds')::interval,
                    locked_until = null,
                    last_error = ${error},
                    updated_at = now()
    where id = ${id}
  `);
}
