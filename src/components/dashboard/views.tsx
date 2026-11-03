import { CalendarDays, Flag, Users } from "lucide-react";
import Link from "next/link";
import { DemoBadge, StatusBadge, TypeBadge } from "@/components/badges";
import { Countdown } from "@/components/countdown";
import { typeColorVar } from "@/lib/event-meta";
import { groupByDay, type TimelineItem } from "@/lib/timeline";
import { formatDate, formatTime, isMidnightIst } from "@/lib/time";
import { needsReminder } from "@/lib/reminders/schedule";
import type { EventListItem } from "@/server/events";
import { cn } from "@/lib/cn";

export function TimelineView({ items, now }: { items: TimelineItem[]; now: Date }) {
  const groups = groupByDay(items, now);
  const serverNow = now.toISOString();
  return (
    <ol className="flex flex-col gap-6">
      {groups.map((group) => (
        <li key={group.dateKey}>
          <h3 className="mb-2 flex items-baseline gap-2 text-xs font-semibold tracking-wide text-text-3 uppercase">
            {group.heading && <span className="text-text-2">{group.heading}</span>}
            <span>{formatDate(group.items[0].at)}</span>
          </h3>
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {group.items.map((item) => (
              <TimelineRow key={item.key} item={item} now={now} serverNow={serverNow} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function TimelineRow({ item, now, serverNow }: { item: TimelineItem; now: Date; serverNow: string }) {
  const isStart = item.kind === "EVENT_START";
  const urgent = !isStart && item.at.getTime() - now.getTime() <= 24 * 60 * 60 * 1000;
  return (
    <li className={cn("relative", urgent && "bg-urgent-soft/40")}>
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: typeColorVar(item.event.type) }} aria-hidden />
      <Link
        href={`/events/${item.event.id}`}
        className="flex items-center gap-3 py-3 pr-3 pl-4 transition-colors duration-150 hover:bg-surface-2"
      >
        <span className="shrink-0 text-text-3" aria-hidden>
          {isStart ? <CalendarDays className="size-4" /> : <Flag className="size-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {isStart ? "Event day" : item.kind === "REGISTRATION" ? "Registration closes" : item.label}
          </span>
          <span className="flex items-center gap-1.5 truncate text-xs text-text-2">
            <span className="truncate">{item.event.name}</span>
            {item.event.isDemo && <DemoBadge />}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          {isStart ? (
            <span className="text-xs text-text-3">{isMidnightIst(item.at) ? "All day" : formatTime(item.at)}</span>
          ) : (
            <>
              <Countdown dueAt={item.at.toISOString()} serverNow={serverNow} />
              <span className="text-xs text-text-3">{item.timeKnown ? formatTime(item.at) : "End of day"}</span>
            </>
          )}
        </span>
      </Link>
    </li>
  );
}

function nextDeadline(event: EventListItem, now: Date) {
  return event.deadlines.find((d) => d.dueAt > now && needsReminder(d, event.status));
}

export function EventListView({ events, now }: { events: EventListItem[]; now: Date }) {
  const serverNow = now.toISOString();
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
      {events.map((event) => {
        const next = nextDeadline(event, now);
        return (
          <li key={event.id} className="relative">
            <span className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: typeColorVar(event.type) }} aria-hidden />
            <Link href={`/events/${event.id}`} className="grid gap-2 py-3 pr-3 pl-4 transition-colors duration-150 hover:bg-surface-2 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-medium">{event.name}</span>
                  {event.isDemo && <DemoBadge />}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-2">
                  <TypeBadge type={event.type} />
                  {[event.college, event.city].filter(Boolean).join(", ") || null}
                  {event.startsAt && <span>{formatDate(event.startsAt)}</span>}
                  {event.team && (
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3.5" aria-hidden />
                      {event.team._count.members}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <StatusBadge status={event.status} />
                {next && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-text-2">
                    <span className="hidden truncate sm:inline">{next.kind === "REGISTRATION" ? "Registration" : next.label}</span>
                    <Countdown dueAt={next.dueAt.toISOString()} serverNow={serverNow} />
                  </span>
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function UrgentBanner({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <div role="status" className="mb-5 flex items-center gap-2 rounded-md bg-urgent-soft px-3 py-2.5 text-sm font-medium text-urgent">
      <Flag className="size-4" aria-hidden />
      {count === 1 ? "1 deadline is due in the next 24 hours." : `${count} deadlines are due in the next 24 hours.`}
    </div>
  );
}
