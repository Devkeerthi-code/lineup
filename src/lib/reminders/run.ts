import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { appUrl } from "@/lib/env";
import { FINISHED_STATUSES } from "@/lib/event-meta";
import { sendEmail } from "@/lib/notify/email";
import { sendPushToUser } from "@/lib/notify/push";
import { trackUsage } from "@/lib/usage";
import { dispatchReminders, type DispatchResult, type ReminderKey, type ReminderStore } from "./dispatch";
import { reminderMessage } from "./message";
import { LOOKAHEAD_MS, planReminders, type DeadlineForReminders, type ReminderJob } from "./schedule";

const MAX_ATTEMPTS = 3;

// Callers pass whole jobs; only these four columns may reach the query.
const keyFields = (k: ReminderKey) => ({ deadlineId: k.deadlineId, userId: k.userId, offset: k.offset, channel: k.channel });
const keyWhere = (k: ReminderKey) => ({ deadlineId_userId_offset_channel: keyFields(k) });

/** Relies on the unique index on (deadlineId, userId, offset, channel). */
export const prismaReminderStore: ReminderStore = {
  async claim(k) {
    try {
      await prisma.reminderLog.create({ data: keyFields(k) });
      return true;
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      const retried = await prisma.reminderLog.updateMany({
        where: { ...keyFields(k), status: "FAILED", attempts: { lt: MAX_ATTEMPTS } },
        data: { status: "PENDING", attempts: { increment: 1 } },
      });
      return retried.count === 1;
    }
  },
  async markSent(k) {
    await prisma.reminderLog.update({ where: keyWhere(k), data: { status: "SENT", error: null } });
  },
  async markFailed(k, error) {
    await prisma.reminderLog.update({ where: keyWhere(k), data: { status: "FAILED", error: error.slice(0, 500) } });
  },
};

async function loadUpcomingDeadlines(now: Date): Promise<DeadlineForReminders[]> {
  const rows = await prisma.deadline.findMany({
    where: {
      dueAt: { gt: now, lte: new Date(now.getTime() + LOOKAHEAD_MS) },
      completedAt: null,
      event: { status: { notIn: [...FINISHED_STATUSES] }, isDemo: false },
    },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          status: true,
          owner: { select: { id: true, email: true, emailReminders: true, _count: { select: { pushSubscriptions: true } } } },
          team: {
            select: {
              members: {
                select: {
                  user: { select: { id: true, email: true, emailReminders: true, _count: { select: { pushSubscriptions: true } } } },
                },
              },
            },
          },
        },
      },
    },
  });

  return rows.map(({ event, ...d }) => {
    const users = [event.owner, ...(event.team?.members.map((m) => m.user) ?? [])];
    return {
      ...d,
      event: { id: event.id, name: event.name, status: event.status },
      recipients: users.map((u) => ({
        userId: u.id,
        email: u.email,
        emailReminders: u.emailReminders,
        hasPush: u._count.pushSubscriptions > 0,
      })),
    };
  });
}

async function sendPushReminder(job: ReminderJob, now: Date) {
  const msg = reminderMessage(job, now);
  await sendPushToUser(job.userId, { title: msg.title, body: msg.body, url: msg.path, tag: job.deadlineId });
}

async function sendEmailReminder(job: ReminderJob, now: Date) {
  const msg = reminderMessage(job, now);
  await sendEmail({
    to: job.email,
    subject: msg.title,
    lines: [msg.body, "If you've already done this, mark it done in Lineup and we'll stop reminding you."],
    action: { label: "Open in Lineup", url: appUrl(msg.path) },
    footer: "You can turn email reminders off in Lineup settings.",
  });
}

export async function runReminders(now = new Date()): Promise<DispatchResult & { planned: number }> {
  const deadlines = await loadUpcomingDeadlines(now);
  const jobs = planReminders(deadlines, now);
  const counted = (send: (job: ReminderJob, now: Date) => Promise<void>) => async (job: ReminderJob) => {
    await send(job, now);
    await trackUsage("REMINDER_SENT", job.userId);
  };
  const result = await dispatchReminders(jobs, prismaReminderStore, {
    PUSH: counted(sendPushReminder),
    EMAIL: counted(sendEmailReminder),
  });
  return { planned: jobs.length, ...result };
}

/** Drafts that were extracted but never saved; they hold uploaded files. */
export async function deleteAbandonedDrafts(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const { count } = await prisma.source.deleteMany({ where: { event: null, createdAt: { lt: cutoff } } });
  return count;
}
