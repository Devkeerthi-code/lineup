import { CalendarClock, Plus, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarView } from "@/components/dashboard/calendar-view";
import { FilterBar } from "@/components/dashboard/filter-bar";
import { FlashToast } from "@/components/flash-toast";
import { EventListView, TimelineView, UrgentBanner } from "@/components/dashboard/views";
import { LoadDemoButton } from "@/components/load-demo-button";
import { PageHeader } from "@/components/page-header";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/panel";
import { buildCalendarEntries } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import { activeFilterCount, parseDashboardQuery, type DashboardView } from "@/lib/filters";
import { requireUser } from "@/lib/session";
import { buildTimeline, countDueWithin24h } from "@/lib/timeline";
import { formatMonth, monthGrid, monthKeyOf, shiftMonth, todayIst } from "@/lib/time";
import { listCities, listEvents } from "@/server/events";

export const metadata: Metadata = { title: "Coming up" };

const VIEWS: { value: DashboardView; label: string }[] = [
  { value: "timeline", label: "Timeline" },
  { value: "list", label: "List" },
  { value: "calendar", label: "Calendar" },
];

type Params = Record<string, string | string[] | undefined>;

function hrefWith(params: Params, changes: Record<string, string | null>): string {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (typeof v === "string") next.set(k, v);
  for (const [k, v] of Object.entries(changes)) {
    if (v === null) next.delete(k);
    else next.set(k, v);
  }
  return next.size ? `/?${next}` : "/";
}

const FLASH = {
  deleted: "Event deleted.",
  left: "You left the team.",
};

export default async function DashboardPage(props: PageProps<"/">) {
  const user = await requireUser();
  const params = await props.searchParams;
  const now = new Date();
  const { view, month, filters } = parseDashboardQuery(params, now);
  const [events, cities] = await Promise.all([listEvents(user.id, filters), listCities(user.id)]);

  const filterCount = activeFilterCount(filters) + (filters.q ? 1 : 0);
  const timeline = buildTimeline(events, now);
  const urgentCount = countDueWithin24h(timeline, now);
  const hasAnyEvents = events.length > 0 || filterCount > 0;

  if (!hasAnyEvents) {
    return (
      <>
        <PageHeader title="Coming up" />
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<CalendarClock />}
            title="Nothing tracked yet"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <LinkButton href="/events/new" variant="primary">
                  <Plus aria-hidden />
                  Add your first event
                </LinkButton>
                <LoadDemoButton />
              </div>
            }
          >
            Paste a WhatsApp forward, upload a poster or a PDF brochure, and Lineup will pull out the deadlines for you.
          </EmptyState>
        </div>
        <FlashToast messages={FLASH} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Coming up"
        description={`${events.length} event${events.length === 1 ? "" : "s"}${filterCount ? " match your filters" : ""}`}
        actions={
          <LinkButton href="/events/new" variant="primary" className="hidden md:inline-flex">
            <Plus aria-hidden />
            Add event
          </LinkButton>
        }
      />
      <UrgentBanner count={urgentCount} />
      <FilterBar cities={cities} activeCount={activeFilterCount(filters)} />

      <nav aria-label="View" className="mb-4 inline-flex rounded-md bg-surface-2 p-1 text-sm">
        {VIEWS.map((v) => (
          <Link
            key={v.value}
            href={hrefWith(params, { view: v.value === "timeline" ? null : v.value })}
            aria-current={view === v.value ? "page" : undefined}
            scroll={false}
            className={cn(
              "h-8 rounded-sm px-3 leading-8 transition-colors duration-150",
              view === v.value ? "bg-surface font-medium shadow-[0_1px_2px_rgb(0_0_0/0.06)]" : "text-text-2 hover:text-text",
            )}
          >
            {v.label}
          </Link>
        ))}
      </nav>

      {events.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState icon={<SearchX />} title="No events match">
            Try a different search or clear some filters.
          </EmptyState>
        </div>
      ) : view === "timeline" ? (
        timeline.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface">
            <EmptyState icon={<CalendarClock />} title="No upcoming deadlines">
              Everything here is done or in the past. Switch to List to see all your events.
            </EmptyState>
          </div>
        ) : (
          <TimelineView items={timeline} now={now} />
        )
      ) : view === "list" ? (
        <EventListView events={events} now={now} />
      ) : (
        <Calendar params={params} month={month} events={events} />
      )}
      <FlashToast messages={FLASH} />
    </>
  );
}

function Calendar({ params, month, events }: { params: Params; month: string; events: Parameters<typeof buildCalendarEntries>[0] }) {
  const weeks = monthGrid(month);
  const today = todayIst();
  return (
    <CalendarView
      monthKey={month}
      monthLabel={formatMonth(month)}
      weeks={weeks}
      entries={buildCalendarEntries(events, weeks.flat())}
      today={today}
      prevHref={hrefWith(params, { month: shiftMonth(month, -1) })}
      nextHref={hrefWith(params, { month: shiftMonth(month, 1) })}
      todayHref={hrefWith(params, { month: monthKeyOf(today) })}
    />
  );
}
