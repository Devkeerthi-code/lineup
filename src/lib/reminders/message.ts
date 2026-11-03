import { formatCountdown, formatDateTime } from "@/lib/time";
import type { ReminderJob } from "./schedule";

export type ReminderMessage = { title: string; body: string; path: string };

/** Uses the real time left, since a "3 day" reminder can go out anywhere from 72h to 24h before. */
export function reminderMessage(job: Pick<ReminderJob, "deadline">, now: Date): ReminderMessage {
  const { deadline } = job;
  const when = formatDateTime(deadline.dueAt, deadline.timeKnown);
  const what = deadline.kind === "REGISTRATION" ? "Registration closes" : `${deadline.label} is due`;
  const left = formatCountdown(deadline.dueAt, now);
  return {
    title: `${deadline.event.name}: ${what.charAt(0).toLowerCase()}${what.slice(1)} ${left}`,
    body: `${what} ${left}, on ${when} IST.`,
    path: `/events/${deadline.event.id}`,
  };
}
