import type { DeadlineKind, EventStatus, ReminderChannel, ReminderOffset } from "@/generated/prisma/enums";
import { FINISHED_STATUSES } from "@/lib/event-meta";
import { DAY_MS, HOUR_MS } from "@/lib/time";

export const OFFSET_MS: Record<ReminderOffset, number> = {
  D3: 3 * DAY_MS,
  H24: DAY_MS,
  H3: 3 * HOUR_MS,
};

/** How far ahead the cron needs to look for deadlines. */
export const LOOKAHEAD_MS = OFFSET_MS.D3;

/**
 * Which reminder window a deadline is in right now. Windows don't overlap:
 * 72h–24h is D3, 24h–3h is H24, the last 3h is H3. If an event is added late
 * (say 10h before), we send only the reminder that fits, not all three at once.
 */
export function currentOffset(dueAt: Date, now: Date): ReminderOffset | null {
  const left = dueAt.getTime() - now.getTime();
  if (left <= 0) return null;
  if (left <= OFFSET_MS.H3) return "H3";
  if (left <= OFFSET_MS.H24) return "H24";
  if (left <= OFFSET_MS.D3) return "D3";
  return null;
}

const PAST_REGISTRATION: readonly EventStatus[] = [
  "REGISTERED",
  "TEAM_FORMED",
  "SUBMITTED",
  "SHORTLISTED",
  ...FINISHED_STATUSES,
];

/** A deadline still needs reminders if nobody has marked it (or the event) done. */
export function needsReminder(deadline: { kind: DeadlineKind; completedAt: Date | null }, status: EventStatus): boolean {
  if (deadline.completedAt) return false;
  if (FINISHED_STATUSES.includes(status)) return false;
  if (deadline.kind === "REGISTRATION" && PAST_REGISTRATION.includes(status)) return false;
  return true;
}

export type Recipient = {
  userId: string;
  email: string;
  emailReminders: boolean;
  hasPush: boolean;
};

export type DeadlineForReminders = {
  id: string;
  kind: DeadlineKind;
  label: string;
  dueAt: Date;
  timeKnown: boolean;
  completedAt: Date | null;
  event: { id: string; name: string; status: EventStatus };
  recipients: Recipient[];
};

export type ReminderJob = {
  deadlineId: string;
  userId: string;
  offset: ReminderOffset;
  channel: ReminderChannel;
  email: string;
  deadline: Omit<DeadlineForReminders, "recipients">;
};

export function reminderKey(job: Pick<ReminderJob, "deadlineId" | "userId" | "offset" | "channel">): string {
  return `${job.deadlineId}:${job.userId}:${job.offset}:${job.channel}`;
}

/** Every (deadline, user, offset, channel) that should go out right now. */
export function planReminders(deadlines: DeadlineForReminders[], now: Date): ReminderJob[] {
  const jobs: ReminderJob[] = [];
  for (const { recipients, ...deadline } of deadlines) {
    if (!needsReminder(deadline, deadline.event.status)) continue;
    const offset = currentOffset(deadline.dueAt, now);
    if (!offset) continue;

    const seen = new Set<string>();
    for (const r of recipients) {
      if (seen.has(r.userId)) continue;
      seen.add(r.userId);
      const base = { deadlineId: deadline.id, userId: r.userId, offset, email: r.email, deadline };
      if (r.hasPush) jobs.push({ ...base, channel: "PUSH" });
      if (r.emailReminders) jobs.push({ ...base, channel: "EMAIL" });
    }
  }
  return jobs;
}
