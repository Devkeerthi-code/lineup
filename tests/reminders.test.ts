import { describe, expect, it, vi } from "vitest";
import { dispatchReminders, type ReminderKey, type ReminderStore } from "@/lib/reminders/dispatch";
import { reminderMessage } from "@/lib/reminders/message";
import {
  type ReminderJob,
  currentOffset,
  needsReminder,
  planReminders,
  reminderKey,
  type DeadlineForReminders,
} from "@/lib/reminders/schedule";
import { HOUR_MS } from "@/lib/time";

/** Same claim semantics as the DB store: one winner per key, failed rows retry. */
class MemoryStore implements ReminderStore {
  rows = new Map<string, { status: "PENDING" | "SENT" | "FAILED"; attempts: number }>();
  async claim(k: ReminderKey) {
    const key = reminderKey(k);
    const row = this.rows.get(key);
    if (!row) {
      this.rows.set(key, { status: "PENDING", attempts: 1 });
      return true;
    }
    if (row.status === "FAILED" && row.attempts < 3) {
      this.rows.set(key, { status: "PENDING", attempts: row.attempts + 1 });
      return true;
    }
    return false;
  }
  async markSent(k: ReminderKey) {
    this.rows.get(reminderKey(k))!.status = "SENT";
  }
  async markFailed(k: ReminderKey) {
    this.rows.get(reminderKey(k))!.status = "FAILED";
  }
}

const now = new Date("2026-11-10T06:00:00Z");
const hoursFromNow = (h: number) => new Date(now.getTime() + h * HOUR_MS);

function deadline(overrides: Partial<DeadlineForReminders> = {}): DeadlineForReminders {
  return {
    id: "d1",
    kind: "REGISTRATION",
    label: "Registration closes",
    dueAt: hoursFromNow(20),
    timeKnown: true,
    completedAt: null,
    event: { id: "e1", name: "Inter-college MUN", status: "INTERESTED" },
    recipients: [{ userId: "u1", email: "a@example.com", emailReminders: true, hasPush: true }],
    ...overrides,
  };
}

describe("currentOffset", () => {
  it.each([
    [80, null],
    [72, "D3"],
    [30, "D3"],
    [24, "H24"],
    [10, "H24"],
    [3, "H3"],
    [0.5, "H3"],
    [-1, null],
  ])("%sh before the deadline → %s", (hours, expected) => {
    expect(currentOffset(hoursFromNow(hours), now)).toBe(expected);
  });
});

describe("needsReminder", () => {
  it("stops registration reminders once registered", () => {
    expect(needsReminder({ kind: "REGISTRATION", completedAt: null }, "INTERESTED")).toBe(true);
    expect(needsReminder({ kind: "REGISTRATION", completedAt: null }, "REGISTERED")).toBe(false);
  });

  it("keeps round reminders after registration but stops when the event is over", () => {
    expect(needsReminder({ kind: "ROUND", completedAt: null }, "SUBMITTED")).toBe(true);
    expect(needsReminder({ kind: "ROUND", completedAt: null }, "WON")).toBe(false);
    expect(needsReminder({ kind: "ROUND", completedAt: null }, "NOT_SELECTED")).toBe(false);
  });

  it("stops once a deadline is ticked off", () => {
    expect(needsReminder({ kind: "ROUND", completedAt: now }, "INTERESTED")).toBe(false);
  });
});

describe("planReminders", () => {
  it("creates one job per channel the user has enabled", () => {
    const jobs = planReminders([deadline()], now);
    expect(jobs.map((j) => [j.offset, j.channel])).toEqual([
      ["H24", "PUSH"],
      ["H24", "EMAIL"],
    ]);
  });

  it("notifies every team member once, even if listed twice", () => {
    const jobs = planReminders(
      [
        deadline({
          recipients: [
            { userId: "owner", email: "o@x.com", emailReminders: false, hasPush: true },
            { userId: "mate", email: "m@x.com", emailReminders: true, hasPush: false },
            { userId: "owner", email: "o@x.com", emailReminders: false, hasPush: true },
          ],
        }),
      ],
      now,
    );
    expect(jobs.map((j) => `${j.userId}:${j.channel}`)).toEqual(["owner:PUSH", "mate:EMAIL"]);
  });

  it("skips users with no channel and deadlines that are done", () => {
    expect(
      planReminders(
        [deadline({ recipients: [{ userId: "u", email: "u@x.com", emailReminders: false, hasPush: false }] })],
        now,
      ),
    ).toEqual([]);
    expect(planReminders([deadline({ event: { id: "e1", name: "x", status: "REGISTERED" } })], now)).toEqual([]);
  });
});

describe("dispatchReminders idempotency", () => {
  it("never sends the same reminder twice across repeated cron runs", async () => {
    const store = new MemoryStore();
    const push = vi.fn(async (_job: ReminderJob) => {});
    const email = vi.fn(async (_job: ReminderJob) => {});
    const jobs = planReminders([deadline()], now);

    const first = await dispatchReminders(jobs, store, { PUSH: push, EMAIL: email });
    const second = await dispatchReminders(jobs, store, { PUSH: push, EMAIL: email });

    expect(first).toEqual({ sent: 2, skipped: 0, failed: 0 });
    expect(second).toEqual({ sent: 0, skipped: 2, failed: 0 });
    expect(push).toHaveBeenCalledTimes(1);
    expect(email).toHaveBeenCalledTimes(1);
  });

  it("is safe when two runs overlap", async () => {
    const store = new MemoryStore();
    const push = vi.fn(async (_job: ReminderJob) => {});
    const jobs = planReminders([deadline({ recipients: [{ userId: "u1", email: "a@x.com", emailReminders: false, hasPush: true }] })], now);

    await Promise.all([
      dispatchReminders(jobs, store, { PUSH: push, EMAIL: vi.fn() }),
      dispatchReminders(jobs, store, { PUSH: push, EMAIL: vi.fn() }),
    ]);
    expect(push).toHaveBeenCalledTimes(1);
  });

  it("sends the next window's reminder later, but not the same one again", async () => {
    const store = new MemoryStore();
    const push = vi.fn(async (_job: ReminderJob) => {});
    const d = deadline({
      dueAt: hoursFromNow(30),
      recipients: [{ userId: "u1", email: "a@x.com", emailReminders: false, hasPush: true }],
    });
    const senders = { PUSH: push, EMAIL: vi.fn() };

    await dispatchReminders(planReminders([d], now), store, senders);
    await dispatchReminders(planReminders([d], hoursFromNow(1)), store, senders);
    await dispatchReminders(planReminders([d], hoursFromNow(10)), store, senders);
    await dispatchReminders(planReminders([d], hoursFromNow(28)), store, senders);

    expect(push.mock.calls.map(([job]) => job.offset)).toEqual(["D3", "H24", "H3"]);
  });

  it("retries a failed send on the next run, up to the attempt limit", async () => {
    const store = new MemoryStore();
    const push = vi.fn(async (_job: ReminderJob) => {
      throw new Error("push service down");
    });
    const jobs = planReminders([deadline({ recipients: [{ userId: "u1", email: "a@x.com", emailReminders: false, hasPush: true }] })], now);

    for (let i = 0; i < 5; i++) await dispatchReminders(jobs, store, { PUSH: push, EMAIL: vi.fn() });
    expect(push).toHaveBeenCalledTimes(3);
  });

  it("a failure on one channel doesn't block the other", async () => {
    const store = new MemoryStore();
    const result = await dispatchReminders(planReminders([deadline()], now), store, {
      PUSH: async () => {
        throw new Error("no devices");
      },
      EMAIL: async () => {},
    });
    expect(result).toEqual({ sent: 1, skipped: 0, failed: 1 });
  });
});

describe("reminderMessage", () => {
  it("names the event, deadline and IST time", () => {
    const [job] = planReminders([deadline({ dueAt: new Date("2026-11-11T12:30:00Z") })], now);
    const msg = reminderMessage(job, now);
    expect(msg.title).toBe("Inter-college MUN: registration closes in 1d 6h");
    expect(msg.body).toBe("Registration closes in 1d 6h, on Wed, 11 Nov, 6:00 PM IST.");
    expect(msg.path).toBe("/events/e1");
  });
});
