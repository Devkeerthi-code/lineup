import type { DeadlineKind, EventStatus, EventType } from "@/generated/prisma/enums";
import { needsReminder } from "@/lib/reminders/schedule";
import { addDaysToDateKey, DAY_MS, istDateKey } from "@/lib/time";

export type TimelineItem = {
  key: string;
  kind: DeadlineKind | "EVENT_START";
  label: string;
  at: Date;
  timeKnown: boolean;
  event: { id: string; name: string; type: EventType; status: EventStatus; isDemo: boolean };
};

type EventForTimeline = TimelineItem["event"] & {
  startsAt: Date | null;
  deadlines: { id: string; kind: DeadlineKind; label: string; dueAt: Date; timeKnown: boolean; completedAt: Date | null }[];
};

/** Upcoming deadlines that still need doing, plus event start days, in time order. */
export function buildTimeline(events: EventForTimeline[], now: Date): TimelineItem[] {
  const items: TimelineItem[] = [];
  for (const e of events) {
    const event = { id: e.id, name: e.name, type: e.type, status: e.status, isDemo: e.isDemo };
    for (const d of e.deadlines) {
      if (d.dueAt <= now || !needsReminder(d, e.status)) continue;
      items.push({ key: d.id, kind: d.kind, label: d.label, at: d.dueAt, timeKnown: d.timeKnown, event });
    }
    if (e.startsAt && istDateKey(e.startsAt) >= istDateKey(now)) {
      items.push({ key: `start-${e.id}`, kind: "EVENT_START", label: "Event day", at: e.startsAt, timeKnown: false, event });
    }
  }
  return items.sort((a, b) => a.at.getTime() - b.at.getTime());
}

export function countDueWithin24h(items: TimelineItem[], now: Date): number {
  return items.filter((i) => i.kind !== "EVENT_START" && i.at.getTime() - now.getTime() <= DAY_MS).length;
}

export type TimelineGroup = { dateKey: string; heading: string; items: TimelineItem[] };

export function groupByDay(items: TimelineItem[], now: Date): TimelineGroup[] {
  const today = istDateKey(now);
  const tomorrow = addDaysToDateKey(today, 1);
  const groups = new Map<string, TimelineItem[]>();
  for (const item of items) {
    const key = istDateKey(item.at);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()].map(([dateKey, list]) => ({
    dateKey,
    heading: dateKey === today ? "Today" : dateKey === tomorrow ? "Tomorrow" : "",
    items: list,
  }));
}
