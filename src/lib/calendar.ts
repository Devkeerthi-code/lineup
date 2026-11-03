import type { DeadlineKind, EventType } from "@/generated/prisma/enums";
import { addDaysToDateKey, formatTime, istDateKey } from "@/lib/time";

export type CalendarEntry = {
  key: string;
  eventId: string;
  title: string;
  detail: string;
  type: EventType;
  kind: "deadline" | "event";
};

type EventForCalendar = {
  id: string;
  name: string;
  type: EventType;
  startsAt: Date | null;
  endsAt: Date | null;
  deadlines: { id: string; kind: DeadlineKind; label: string; dueAt: Date; timeKnown: boolean }[];
};

// Long events (a month-long online round) would flood the grid; cap the span.
const MAX_SPAN_DAYS = 7;

/** Entries keyed by IST date for the days shown in a month grid. */
export function buildCalendarEntries(events: EventForCalendar[], visibleDays: string[]): Record<string, CalendarEntry[]> {
  const visible = new Set(visibleDays);
  const out: Record<string, CalendarEntry[]> = {};
  const add = (day: string, entry: CalendarEntry) => {
    if (!visible.has(day)) return;
    (out[day] ??= []).push(entry);
  };

  for (const e of events) {
    if (e.startsAt) {
      const start = istDateKey(e.startsAt);
      const end = e.endsAt ? istDateKey(e.endsAt) : start;
      let day = start;
      for (let i = 0; day <= end && i < MAX_SPAN_DAYS; i++, day = addDaysToDateKey(day, 1)) {
        add(day, { key: `e-${e.id}-${day}`, eventId: e.id, title: e.name, detail: "Event", type: e.type, kind: "event" });
      }
    }
    for (const d of e.deadlines) {
      const label = d.kind === "REGISTRATION" ? "Registration closes" : d.label;
      add(istDateKey(d.dueAt), {
        key: `d-${d.id}`,
        eventId: e.id,
        title: `${label}: ${e.name}`,
        detail: d.timeKnown ? `${label}, ${formatTime(d.dueAt)}` : `${label}, end of day`,
        type: e.type,
        kind: "deadline",
      });
    }
  }
  return out;
}
