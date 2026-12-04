import type { AppContext } from "../context.js";
import { claimJobs, completeJob, failJob, type ClaimedJob } from "./job-queue.js";
import { handleEventJob } from "./event-processing.worker.js";
import { handleDeliveryJob } from "./webhook-delivery.worker.js";

export type WorkerHandle = { stop(): Promise<void> };

const LOCK_MS = 60_000;

async function runJob(ctx: AppContext, job: ClaimedJob): Promise<void> {
  try {
    if (job.type === "webhook.deliver") await handleDeliveryJob(ctx, job);
    else await handleEventJob(ctx, job);
    await completeJob(ctx.db, job.id);
  } catch (err) {
    ctx.logger.error({ err, jobId: job.id, type: job.type }, "job failed");
    await failJob(ctx.db, job.id, err instanceof Error ? err.message : String(err));
  }
}

/**
 * Polls the PostgreSQL job table. Each tick claims a batch with row locks and
 * processes it. Safe to run in several processes at once.
 */
export function startWorkers(ctx: AppContext, opts: { intervalMs?: number; batchSize?: number } = {}): WorkerHandle {
  let running = true;
  let inFlight: Promise<void> = Promise.resolve();
  const interval = opts.intervalMs ?? 300;
  const batch = opts.batchSize ?? 20;

  const tick = async () => {
    if (!running) return;
    try {
      const jobs = await claimJobs(ctx.db, batch, LOCK_MS);
      await Promise.all(jobs.map((j) => runJob(ctx, j)));
      if (jobs.length === batch) return void setImmediate(() => void tick());
    } catch (err) {
      ctx.logger.error({ err }, "worker tick failed");
    }
    if (running) timer = setTimeout(() => (inFlight = tick()), interval);
  };
  let timer: NodeJS.Timeout = setTimeout(() => (inFlight = tick()), interval);

  return {
    async stop() {
      running = false;
      clearTimeout(timer);
      await inFlight.catch(() => undefined);
    },
  };
}

/** Processes every currently due job once. Used by tests and by operators running one-off catch-up. */
export async function drainJobs(ctx: AppContext, maxRounds = 50): Promise<number> {
  let processed = 0;
  for (let round = 0; round < maxRounds; round++) {
    const jobs = await claimJobs(ctx.db, 50, LOCK_MS);
    if (jobs.length === 0) break;
    for (const job of jobs) {
      await runJob(ctx, job);
      processed++;
    }
  }
  return processed;
}
