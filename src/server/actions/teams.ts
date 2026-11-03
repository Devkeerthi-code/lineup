"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { can, visibleEventsWhere } from "@/lib/access";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { trackUsage } from "@/lib/usage";
import { getEventForUser } from "@/server/events";
import { fail, type ActionResult } from "./types";

const idSchema = z.string().min(1).max(40);
const newToken = () => randomBytes(18).toString("base64url");

export async function createTeamAction(eventId: string): Promise<ActionResult> {
  const user = await requireUser();
  const found = await getEventForUser(user.id, idSchema.parse(eventId));
  if (!found || !can(found.role, "manageTeam")) return fail("Only the person who added this event can create its team.");
  if (found.event.team) return { ok: true };

  try {
    await prisma.$transaction([
      prisma.team.create({
        data: {
          eventId: found.event.id,
          name: `${found.event.name} team`.slice(0, 120),
          inviteToken: newToken(),
          members: { create: { userId: user.id, role: "OWNER" } },
        },
      }),
      prisma.event.update({
        where: { id: found.event.id },
        data: found.event.status === "INTERESTED" || found.event.status === "REGISTERED" ? { status: "TEAM_FORMED" } : {},
      }),
    ]);
  } catch (error) {
    // Two taps at once: the unique eventId means the second create fails harmlessly.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { ok: true };
    throw error;
  }
  await trackUsage("TEAM_CREATED", user.id);
  revalidatePath(`/events/${found.event.id}`);
  return { ok: true, message: "Team created. Share the invite link with your teammates." };
}

export async function resetInviteAction(eventId: string): Promise<ActionResult> {
  const user = await requireUser();
  const found = await getEventForUser(user.id, idSchema.parse(eventId));
  if (!found?.event.team || !can(found.role, "manageTeam")) return fail("Only the team owner can reset the link.");
  await prisma.team.update({ where: { id: found.event.team.id }, data: { inviteToken: newToken() } });
  revalidatePath(`/events/${found.event.id}`);
  return { ok: true, message: "New invite link created. The old one no longer works." };
}

export async function joinTeamAction(token: string) {
  const user = await requireUser();
  const team = await prisma.team.findUnique({ where: { inviteToken: z.string().min(10).max(64).parse(token) } });
  if (!team) redirect("/join/invalid");

  await prisma.teamMember.upsert({
    where: { teamId_userId: { teamId: team.id, userId: user.id } },
    create: { teamId: team.id, userId: user.id },
    update: {},
  });
  await trackUsage("TEAM_JOINED", user.id);
  revalidatePath("/", "layout");
  redirect(`/events/${team.eventId}?joined=1`);
}

export async function removeMemberAction(eventId: string, memberId: string): Promise<ActionResult> {
  const user = await requireUser();
  const found = await getEventForUser(user.id, idSchema.parse(eventId));
  if (!found?.event.team || !can(found.role, "manageTeam")) return fail("Only the team owner can remove people.");
  if (memberId === found.event.ownerId) return fail("The owner can't be removed.");

  await prisma.$transaction([
    prisma.task.updateMany({ where: { eventId: found.event.id, assigneeId: memberId }, data: { assigneeId: null } }),
    prisma.teamMember.deleteMany({ where: { teamId: found.event.team.id, userId: idSchema.parse(memberId) } }),
  ]);
  revalidatePath(`/events/${found.event.id}`);
  return { ok: true, message: "Removed from the team." };
}

export async function leaveTeamAction(eventId: string) {
  const user = await requireUser();
  const found = await getEventForUser(user.id, idSchema.parse(eventId));
  if (!found?.event.team || !can(found.role, "leaveTeam")) return;
  await prisma.$transaction([
    prisma.task.updateMany({ where: { eventId: found.event.id, assigneeId: user.id }, data: { assigneeId: null } }),
    prisma.teamMember.deleteMany({ where: { teamId: found.event.team.id, userId: user.id } }),
  ]);
  revalidatePath("/", "layout");
  redirect("/?left=1");
}

// ---------- Tasks ----------

const taskSchema = z.object({
  title: z.string().trim().min(1, "Write the task first.").max(200),
  assigneeId: z.string().max(40).optional(),
});

/** The assignee must be on the event's team (or be the owner). */
function isAssignable(event: NonNullable<Awaited<ReturnType<typeof getEventForUser>>>["event"], userId: string) {
  return userId === event.ownerId || !!event.team?.members.some((m) => m.userId === userId);
}

export async function addTaskAction(eventId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const found = await getEventForUser(user.id, idSchema.parse(eventId));
  if (!found || !can(found.role, "manageTasks")) return fail("You don't have access to this event.");

  const parsed = taskSchema.safeParse({
    title: formData.get("title"),
    assigneeId: (formData.get("assigneeId") as string | null) || undefined,
  });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const assigneeId = parsed.data.assigneeId && isAssignable(found.event, parsed.data.assigneeId) ? parsed.data.assigneeId : null;

  await prisma.task.create({ data: { eventId: found.event.id, title: parsed.data.title, assigneeId } });
  revalidatePath(`/events/${found.event.id}`);
  return { ok: true };
}

async function findTaskForUser(userId: string, taskId: string) {
  return prisma.task.findFirst({
    where: { id: idSchema.parse(taskId), event: visibleEventsWhere(userId) },
    select: { id: true, eventId: true },
  });
}

export async function toggleTaskAction(taskId: string, done: boolean): Promise<ActionResult> {
  const user = await requireUser();
  const task = await findTaskForUser(user.id, taskId);
  if (!task) return fail("You don't have access to this task.");
  await prisma.task.update({ where: { id: task.id }, data: { doneAt: done ? new Date() : null } });
  revalidatePath(`/events/${task.eventId}`);
  return { ok: true };
}

export async function assignTaskAction(taskId: string, assigneeId: string): Promise<ActionResult> {
  const user = await requireUser();
  const task = await findTaskForUser(user.id, taskId);
  if (!task) return fail("You don't have access to this task.");
  const found = await getEventForUser(user.id, task.eventId);
  if (!found) return fail("You don't have access to this task.");
  if (assigneeId && !isAssignable(found.event, assigneeId)) return fail("That person isn't on the team.");
  await prisma.task.update({ where: { id: task.id }, data: { assigneeId: assigneeId || null } });
  revalidatePath(`/events/${task.eventId}`);
  return { ok: true };
}

export async function deleteTaskAction(taskId: string): Promise<ActionResult> {
  const user = await requireUser();
  const task = await findTaskForUser(user.id, taskId);
  if (!task) return fail("You don't have access to this task.");
  await prisma.task.delete({ where: { id: task.id } });
  revalidatePath(`/events/${task.eventId}`);
  return { ok: true };
}
