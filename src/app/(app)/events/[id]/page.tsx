import { ArrowLeft, CalendarPlus, ExternalLink, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DemoBadge, TypeBadge } from "@/components/badges";
import { DeadlineList } from "@/components/event/deadline-list";
import { DeleteEventButton } from "@/components/event/delete-event-button";
import { StatusSelect } from "@/components/event/status-select";
import { TaskList } from "@/components/event/task-list";
import { TeamPanel } from "@/components/event/team-panel";
import { FlashToast } from "@/components/flash-toast";
import { SourcePreview } from "@/components/source-preview";
import { LinkButton, buttonClass } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { can } from "@/lib/access";
import { appUrl } from "@/lib/env";
import { modeLabel } from "@/lib/event-meta";
import { needsReminder } from "@/lib/reminders/schedule";
import { displayName, requireUser } from "@/lib/session";
import { formatDate, formatDateTime, formatDeadline, isMidnightIst } from "@/lib/time";
import { getEventForUser, type EventDetail } from "@/server/events";

export async function generateMetadata(props: PageProps<"/events/[id]">): Promise<Metadata> {
  const user = await requireUser();
  const { id } = await props.params;
  const found = await getEventForUser(user.id, id);
  return { title: found?.event.name ?? "Event not found" };
}

const FLASH = {
  saved: "Event saved.",
  updated: "Changes saved.",
  merged: "Merged the new details into this event.",
  joined: "You joined the team.",
};

function formatWhen(event: EventDetail): string | null {
  if (!event.startsAt) return null;
  const fmt = (d: Date) => (isMidnightIst(d) ? formatDate(d) : formatDateTime(d));
  if (!event.endsAt) return fmt(event.startsAt);
  return `${fmt(event.startsAt)} to ${fmt(event.endsAt)}`;
}

function teamSize(event: EventDetail): string | null {
  const { teamMin: min, teamMax: max } = event;
  if (min && max) return min === max ? `${min}` : `${min} to ${max}`;
  if (max) return `Up to ${max}`;
  if (min) return `At least ${min}`;
  return null;
}

function fee(event: EventDetail): string | null {
  if (event.feeAmount === null) return event.feeNote;
  const amount = event.feeAmount === 0 ? "Free" : `₹${event.feeAmount.toLocaleString("en-IN")}`;
  return event.feeNote ? `${amount} (${event.feeNote})` : amount;
}

export default async function EventPage(props: PageProps<"/events/[id]">) {
  const user = await requireUser();
  const { id } = await props.params;
  const found = await getEventForUser(user.id, id);
  if (!found) notFound();
  const { event, role } = found;
  const now = new Date();
  const serverNow = now.toISOString();
  const isOwner = can(role, "editDetails");

  const details: [string, ReactNode][] = [
    ["When", formatWhen(event)],
    ["Mode", event.mode ? modeLabel(event.mode) : null],
    ["Where", [event.venue, event.city].filter(Boolean).join(", ") || null],
    ["Team size", teamSize(event)],
    ["Fee", fee(event)],
    ["Prizes", event.prizePool],
    ["Eligibility", event.eligibility],
    ["Open to other colleges", event.openToOtherColleges === null ? null : event.openToOtherColleges ? "Yes" : "No"],
    ["Contact", event.contact],
    ["Committees", event.committees.length ? event.committees.join(", ") : null],
    ["Tracks", event.tracks.length ? event.tracks.join(", ") : null],
    ["Debate format", event.debateFormat],
  ];
  const shown = details.filter(([, value]) => value);

  const members = event.team?.members ?? [];
  const assignees = (members.length ? members.map((m) => m.user) : [{ id: user.id, name: user.name, email: user.email }]).map((u) => ({
    id: u.id,
    name: u.id === user.id ? "Me" : displayName(u),
  }));

  return (
    <>
      <Link href="/" className="mb-4 inline-flex items-center gap-1.5 text-sm text-text-2 hover:text-text">
        <ArrowLeft className="size-4" aria-hidden />
        Coming up
      </Link>

      <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <TypeBadge type={event.type} />
            {event.isDemo && <DemoBadge />}
            {role === "member" && <span className="text-xs text-text-3">Shared with you by your team</span>}
          </div>
          <h1 className="text-xl font-semibold tracking-tight break-words md:text-2xl">{event.name}</h1>
          {(event.organiser || event.college) && (
            <p className="mt-1 text-sm text-text-2">{[event.organiser, event.college].filter(Boolean).join(" · ")}</p>
          )}
        </div>
        <StatusSelect eventId={event.id} status={event.status} />
      </header>

      <div className="mb-6 flex flex-wrap gap-2">
        {event.registrationUrl && (
          <a href={event.registrationUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "sm")}>
            <ExternalLink aria-hidden />
            Registration page
          </a>
        )}
        <a href={`/api/events/${event.id}/ics`} className={buttonClass("secondary", "sm")}>
          <CalendarPlus aria-hidden />
          Add to calendar
        </a>
        {isOwner && (
          <LinkButton href={`/events/${event.id}/edit`} size="sm">
            <Pencil aria-hidden />
            Edit
          </LinkButton>
        )}
        {isOwner && <DeleteEventButton eventId={event.id} />}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-4">
          <Panel title="Deadlines" description="Tick one off and its reminders stop.">
            {event.deadlines.length === 0 ? (
              <p className="text-sm text-text-3">No deadlines yet. {isOwner ? "Add them from Edit." : ""}</p>
            ) : (
              <DeadlineList
                serverNow={serverNow}
                deadlines={event.deadlines.map((d) => ({
                  id: d.id,
                  label: d.kind === "REGISTRATION" ? "Registration closes" : d.label,
                  when: formatDeadline(d.dueAt, d.timeKnown),
                  dueAt: d.dueAt.toISOString(),
                  done: !!d.completedAt,
                  active: needsReminder({ kind: d.kind, completedAt: null }, event.status),
                }))}
              />
            )}
          </Panel>

          <Panel title="Details">
            {shown.length === 0 ? (
              <p className="text-sm text-text-3">No other details were in the notice.</p>
            ) : (
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[10rem_1fr]">
                {shown.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-sm text-text-3">{label}</dt>
                    <dd className="text-sm break-words whitespace-pre-line">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Panel>

          {event.source && event.source.kind !== "MANUAL" && (
            <details className="rounded-lg border border-border bg-surface p-4">
              <summary className="cursor-pointer text-sm font-semibold">Original notice</summary>
              <div className="mt-3">
                <SourcePreview source={event.source} />
              </div>
            </details>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <Panel title="Team" description={event.team ? `${members.length} member${members.length === 1 ? "" : "s"}` : undefined}>
            <TeamPanel
              eventId={event.id}
              isOwner={isOwner}
              team={
                event.team
                  ? {
                      inviteUrl: isOwner ? appUrl(`/join/${event.team.inviteToken}`) : null,
                      members: members.map((m) => ({
                        userId: m.userId,
                        name: displayName(m.user),
                        email: m.user.email,
                        isOwner: m.role === "OWNER",
                        isYou: m.userId === user.id,
                      })),
                    }
                  : null
              }
            />
          </Panel>

          <Panel title="Checklist">
            <TaskList
              eventId={event.id}
              assignees={assignees}
              tasks={event.tasks.map((t) => ({ id: t.id, title: t.title, done: !!t.doneAt, assigneeId: t.assigneeId }))}
            />
          </Panel>
        </div>
      </div>
      <FlashToast messages={FLASH} />
    </>
  );
}
