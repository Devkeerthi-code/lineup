import type { Prisma } from "@/generated/prisma/client";

export type EventRole = "owner" | "member";

export type EventAction =
  | "view"
  | "updateStatus"
  | "manageTasks"
  | "completeDeadline"
  | "editDetails"
  | "delete"
  | "manageTeam"
  | "leaveTeam";

const PERMISSIONS: Record<EventRole, readonly EventAction[]> = {
  owner: ["view", "updateStatus", "manageTasks", "completeDeadline", "editDetails", "delete", "manageTeam"],
  member: ["view", "updateStatus", "manageTasks", "completeDeadline", "leaveTeam"],
};

type AccessCheckable = {
  ownerId: string;
  team: { members: { userId: string }[] } | null;
};

/** The user's role on an event, or null if they must not see it at all. */
export function roleFor(userId: string, event: AccessCheckable): EventRole | null {
  if (event.ownerId === userId) return "owner";
  if (event.team?.members.some((m) => m.userId === userId)) return "member";
  return null;
}

export function can(role: EventRole | null, action: EventAction): boolean {
  return role !== null && PERMISSIONS[role].includes(action);
}

/**
 * Every event query goes through this filter, so a non-member can't load a
 * team's event even by guessing its id.
 */
export function visibleEventsWhere(userId: string): Prisma.EventWhereInput {
  return {
    OR: [{ ownerId: userId }, { team: { members: { some: { userId } } } }],
  };
}
