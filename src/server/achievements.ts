import "server-only";
import type { EventStatus, EventType } from "@/generated/prisma/enums";
import { visibleEventsWhere } from "@/lib/access";
import { prisma } from "@/lib/db";

const ACHIEVEMENT_STATUSES: EventStatus[] = ["PARTICIPATED", "WON", "SHORTLISTED"];

export type Achievement = {
  id: string;
  name: string;
  type: EventType;
  status: EventStatus;
  college: string | null;
  startsAt: Date | null;
  isDemo: boolean;
};

/**
 * Built from statuses. Only names, type, host college and date are exposed,
 * since the public page shares this list.
 */
export async function listAchievements(userId: string, includeDemo: boolean): Promise<Achievement[]> {
  return prisma.event.findMany({
    where: { ...visibleEventsWhere(userId), status: { in: ACHIEVEMENT_STATUSES }, ...(includeDemo ? {} : { isDemo: false }) },
    select: { id: true, name: true, type: true, status: true, college: true, startsAt: true, isDemo: true },
    orderBy: [{ startsAt: { sort: "desc", nulls: "last" } }],
  });
}

export function summarise(items: Achievement[]) {
  return {
    won: items.filter((i) => i.status === "WON").length,
    shortlisted: items.filter((i) => i.status === "SHORTLISTED").length,
    participated: items.length,
  };
}
