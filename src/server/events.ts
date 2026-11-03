import "server-only";
import type { EventMode, EventStatus, EventType } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { roleFor, visibleEventsWhere } from "@/lib/access";
import { prisma } from "@/lib/db";
import { nameKey, type DuplicateCandidate } from "@/lib/events/duplicates";
import type { DeadlineData, EventData } from "@/lib/events/form";
import { istToUtc, addDaysToDateKey } from "@/lib/time";

export const eventDetailInclude = {
  deadlines: { orderBy: { dueAt: "asc" } },
  team: {
    include: {
      members: {
        orderBy: { joinedAt: "asc" },
        include: { user: { select: { id: true, name: true, email: true } } },
      },
    },
  },
  tasks: {
    orderBy: { createdAt: "asc" },
    include: { assignee: { select: { id: true, name: true, email: true } } },
  },
  source: { select: { id: true, kind: true, rawText: true, mimeType: true, fileName: true } },
} satisfies Prisma.EventInclude;

export type EventDetail = Prisma.EventGetPayload<{ include: typeof eventDetailInclude }>;

/** Loads an event only if the user owns it or is on its team. */
export async function getEventForUser(userId: string, eventId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, ...visibleEventsWhere(userId) },
    include: eventDetailInclude,
  });
  if (!event) return null;
  const role = roleFor(userId, event);
  return role ? { event, role } : null;
}

export type EventFilters = {
  q?: string;
  type?: EventType;
  mode?: EventMode;
  city?: string;
  fee?: "free" | "paid";
  status?: EventStatus;
  from?: string;
  to?: string;
};

export function filtersWhere(userId: string, f: EventFilters): Prisma.EventWhereInput {
  const and: Prisma.EventWhereInput[] = [visibleEventsWhere(userId)];
  if (f.q) {
    and.push({
      OR: [
        { name: { contains: f.q, mode: "insensitive" } },
        { organiser: { contains: f.q, mode: "insensitive" } },
        { college: { contains: f.q, mode: "insensitive" } },
        { city: { contains: f.q, mode: "insensitive" } },
      ],
    });
  }
  if (f.type) and.push({ type: f.type });
  if (f.mode) and.push({ mode: f.mode });
  if (f.city) and.push({ city: { equals: f.city, mode: "insensitive" } });
  if (f.status) and.push({ status: f.status });
  if (f.fee === "free") and.push({ feeAmount: 0 });
  if (f.fee === "paid") and.push({ feeAmount: { gt: 0 } });
  if (f.from || f.to) {
    const range: Prisma.DateTimeFilter = {};
    if (f.from) range.gte = istToUtc(f.from);
    if (f.to) range.lt = istToUtc(addDaysToDateKey(f.to, 1));
    and.push({ OR: [{ startsAt: range }, { deadlines: { some: { dueAt: range } } }] });
  }
  return { AND: and };
}

export const eventListInclude = {
  deadlines: { orderBy: { dueAt: "asc" } },
  team: { select: { id: true, _count: { select: { members: true } } } },
} satisfies Prisma.EventInclude;

export type EventListItem = Prisma.EventGetPayload<{ include: typeof eventListInclude }>;

export async function listEvents(userId: string, filters: EventFilters): Promise<EventListItem[]> {
  return prisma.event.findMany({
    where: filtersWhere(userId, filters),
    include: eventListInclude,
    orderBy: [{ startsAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    take: 300,
  });
}

export async function listCities(userId: string): Promise<string[]> {
  const rows = await prisma.event.findMany({
    where: { ...visibleEventsWhere(userId), city: { not: null } },
    select: { city: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
  });
  return rows.map((r) => r.city).filter((c): c is string => !!c);
}

export async function duplicateCandidates(userId: string, excludeId?: string): Promise<DuplicateCandidate[]> {
  return prisma.event.findMany({
    where: { ...visibleEventsWhere(userId), ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true, name: true, startsAt: true, registrationUrl: true },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
}

function eventColumns(data: EventData) {
  const { deadlines, ...columns } = data;
  return { ...columns, nameKey: nameKey(data.name) };
}

export async function createEvent(
  ownerId: string,
  data: EventData,
  opts: { sourceId?: string; isDemo?: boolean } = {},
) {
  return prisma.event.create({
    data: {
      ...eventColumns(data),
      ownerId,
      sourceId: opts.sourceId,
      isDemo: opts.isDemo ?? false,
      deadlines: { create: data.deadlines },
    },
    select: { id: true },
  });
}

function deadlineSignature(d: Pick<DeadlineData, "kind" | "label" | "dueAt">): string {
  return `${d.kind}|${d.label}|${d.dueAt.toISOString()}`;
}

/**
 * Updates fields and syncs deadlines. Unchanged deadlines keep their id, so
 * their "done" state and reminder history survive an edit. Changed ones are
 * recreated and get fresh reminders.
 */
export async function updateEvent(eventId: string, data: EventData) {
  const existing = await prisma.deadline.findMany({ where: { eventId } });
  const wanted = new Map(data.deadlines.map((d) => [deadlineSignature(d), d]));
  const keep = existing.filter((d) => wanted.has(deadlineSignature(d)));
  const keepSigs = new Set(keep.map(deadlineSignature));
  const toCreate = data.deadlines.filter((d) => !keepSigs.has(deadlineSignature(d)));

  await prisma.$transaction([
    prisma.deadline.deleteMany({ where: { eventId, id: { notIn: keep.map((d) => d.id) } } }),
    prisma.deadline.createMany({ data: toCreate.map((d) => ({ ...d, eventId })) }),
    prisma.event.update({ where: { id: eventId }, data: eventColumns(data) }),
  ]);
}

export function eventToData(event: EventDetail): EventData {
  return {
    name: event.name,
    type: event.type,
    organiser: event.organiser,
    college: event.college,
    mode: event.mode,
    venue: event.venue,
    city: event.city,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    teamMin: event.teamMin,
    teamMax: event.teamMax,
    feeAmount: event.feeAmount,
    feeNote: event.feeNote,
    prizePool: event.prizePool,
    eligibility: event.eligibility,
    openToOtherColleges: event.openToOtherColleges,
    registrationUrl: event.registrationUrl,
    contact: event.contact,
    committees: event.committees,
    tracks: event.tracks,
    debateFormat: event.debateFormat,
    deadlines: event.deadlines.map((d) => ({ kind: d.kind, label: d.label, dueAt: d.dueAt, timeKnown: d.timeKnown })),
  };
}
