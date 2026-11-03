"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { CalendarEntry } from "@/lib/calendar";
import { typeColorVar } from "@/lib/event-meta";
import { cn } from "@/lib/cn";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Props = {
  monthLabel: string;
  monthKey: string;
  weeks: string[][];
  entries: Record<string, CalendarEntry[]>;
  today: string;
  prevHref: string;
  nextHref: string;
  todayHref: string;
};

export function CalendarView({ monthLabel, monthKey, weeks, entries, today, prevHref, nextHref, todayHref }: Props) {
  const defaultDay = today.startsWith(monthKey) ? today : `${monthKey}-01`;
  const [selected, setSelected] = useState(defaultDay);
  const selectedEntries = entries[selected] ?? [];

  return (
    <div className="rounded-lg border border-border bg-surface">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
        <h3 className="font-semibold">{monthLabel}</h3>
        <div className="flex items-center gap-1">
          <Link href={todayHref} className="h-8 rounded-md px-2.5 text-sm leading-8 text-text-2 hover:bg-surface-2">
            Today
          </Link>
          <Link href={prevHref} aria-label="Previous month" className="grid size-8 place-items-center rounded-md hover:bg-surface-2">
            <ChevronLeft className="size-4" aria-hidden />
          </Link>
          <Link href={nextHref} aria-label="Next month" className="grid size-8 place-items-center rounded-md hover:bg-surface-2">
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>

      <div>
        <div className="grid grid-cols-7 border-b border-border text-center text-[11px] font-medium text-text-3 uppercase">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-1.5">
              {d}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} className="grid grid-cols-7 border-b border-border last:border-b-0">
            {week.map((day) => (
              <DayCell
                key={day}
                day={day}
                entries={entries[day] ?? []}
                inMonth={day.startsWith(monthKey)}
                isToday={day === today}
                isSelected={day === selected}
                onSelect={() => setSelected(day)}
              />
            ))}
          </div>
        ))}
      </div>

      <div className="border-t border-border p-3 md:hidden" aria-live="polite">
        <p className="mb-2 text-xs font-semibold text-text-3 uppercase">
          {new Date(`${selected}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
        </p>
        {selectedEntries.length === 0 ? (
          <p className="text-sm text-text-3">Nothing on this day.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {selectedEntries.map((e) => (
              <EntryLink key={e.key} entry={e} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function DayCell({
  day,
  entries,
  inMonth,
  isToday,
  isSelected,
  onSelect,
}: {
  day: string;
  entries: CalendarEntry[];
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const dayNumber = Number(day.slice(8));
  return (
    <div className={cn("min-h-14 border-r border-border p-1 last:border-r-0 md:min-h-28", !inMonth && "bg-surface-2/50")}>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={isSelected}
        aria-label={`${day}, ${entries.length} item${entries.length === 1 ? "" : "s"}`}
        className={cn(
          "grid size-7 place-items-center rounded-full text-xs tabular-nums",
          !inMonth && "text-text-3",
          isToday && "bg-accent font-semibold text-accent-fg",
          isSelected && !isToday && "ring-1 ring-border-strong md:ring-0",
        )}
      >
        {dayNumber}
      </button>
      <div className="mt-1 flex flex-wrap gap-0.5 px-0.5 md:hidden" aria-hidden>
        {entries.slice(0, 4).map((e) => (
          <span key={e.key} className="size-1.5 rounded-full" style={{ backgroundColor: typeColorVar(e.type) }} />
        ))}
      </div>
      <ul className="mt-1 hidden flex-col gap-0.5 md:flex">
        {entries.slice(0, 3).map((e) => (
          <EntryLink key={e.key} entry={e} compact />
        ))}
        {entries.length > 3 && <li className="px-1 text-[11px] text-text-3">+{entries.length - 3} more</li>}
      </ul>
    </div>
  );
}

function EntryLink({ entry, compact = false }: { entry: CalendarEntry; compact?: boolean }) {
  const color = typeColorVar(entry.type);
  return (
    <li>
      <Link
        href={`/events/${entry.eventId}`}
        title={`${entry.title}: ${entry.detail}`}
        className={cn(
          "block truncate rounded-sm border-l-2 hover:bg-surface-2",
          compact ? "px-1 py-0.5 text-[11px] leading-4" : "px-2 py-1.5 text-sm",
          entry.kind === "event" && "font-medium",
        )}
        style={{ borderColor: color, backgroundColor: entry.kind === "event" ? `color-mix(in oklab, ${color} 10%, transparent)` : undefined }}
      >
        {compact ? entry.title : (
          <>
            <span className="block truncate">{entry.title}</span>
            <span className="block truncate text-xs text-text-2">{entry.detail}</span>
          </>
        )}
      </Link>
    </li>
  );
}
