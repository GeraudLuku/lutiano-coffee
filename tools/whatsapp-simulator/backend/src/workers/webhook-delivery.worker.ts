import type { AppContext } from "../context.js";
import { attemptDelivery, type DeliveryJob } from "../modules/webhooks/delivery.js";
import type { ClaimedJob } from "./job-queue.js";

/** Runs one webhook delivery attempt. Retries are scheduled by attemptDelivery itself. */
export async function handleDeliveryJob(ctx: AppContext, job: ClaimedJob): Promise<void> {
  const payload = job.payload as unknown as DeliveryJob;
  await attemptDelivery(ctx, { eventId: payload.eventId, scenario: payload.scenario });
}
