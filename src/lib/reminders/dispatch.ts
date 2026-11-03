import type { ReminderChannel } from "@/generated/prisma/enums";
import { reminderKey, type ReminderJob } from "./schedule";

export type ReminderKey = Pick<ReminderJob, "deadlineId" | "userId" | "offset" | "channel">;

/**
 * Persistence for idempotency. `claim` must be atomic: it returns true for
 * exactly one caller per key (or for a retry of a failed send).
 */
export interface ReminderStore {
  claim(key: ReminderKey): Promise<boolean>;
  markSent(key: ReminderKey): Promise<void>;
  markFailed(key: ReminderKey, error: string): Promise<void>;
}

export type Sender = (job: ReminderJob) => Promise<void>;

export type DispatchResult = { sent: number; skipped: number; failed: number };

/**
 * Claim first, then send. If two cron runs overlap, only one wins the claim,
 * so a reminder never goes out twice on the same channel.
 */
export async function dispatchReminders(
  jobs: ReminderJob[],
  store: ReminderStore,
  senders: Record<ReminderChannel, Sender>,
): Promise<DispatchResult> {
  const result: DispatchResult = { sent: 0, skipped: 0, failed: 0 };
  const seen = new Set<string>();

  for (const job of jobs) {
    const key = reminderKey(job);
    if (seen.has(key)) continue;
    seen.add(key);

    if (!(await store.claim(job))) {
      result.skipped++;
      continue;
    }
    try {
      await senders[job.channel](job);
      await store.markSent(job);
      result.sent++;
    } catch (error) {
      await store.markFailed(job, error instanceof Error ? error.message : String(error));
      result.failed++;
    }
  }
  return result;
}
