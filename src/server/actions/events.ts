"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { can, visibleEventsWhere, type EventAction } from "@/lib/access";
import { prisma } from "@/lib/db";
import { isEventStatus } from "@/lib/event-meta";
import { mergeEventData } from "@/lib/events/duplicates";
import { parseEventForm } from "@/lib/events/form";
import { requireUser } from "@/lib/session";
import { trackUsage } from "@/lib/usage";
import { demoEvents } from "@/lib/demo-events";
import { createEvent, eventToData, getEventForUser, updateEvent } from "@/server/events";
import { fail, type ActionResult } from "./types";

const idSchema = z.string().min(1).max(40);

async function authorise(eventId: string, action: EventAction) {
  const user = await requireUser();
  const id = idSchema.safeParse(eventId);
  const found = id.success ? await getEventForUser(user.id, id.data) : null;
  if (!found || !can(found.role, action)) return null;
  return { user, ...found };
}

/** Saves the review form as a new event, or merges it into a likely duplicate. */
export async function saveDraftAction(sourceId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const source = await prisma.source.findFirst({
    where: { id: idSchema.parse(sourceId), userId: user.id },
    select: { id: true, event: { select: { id: true } } },
  });
  if (!source) return fail("This draft no longer exists. Start again from Add event.");
  // A double-tap on Save shouldn't create two events.
  if (source.event) redirect(`/events/${source.event.id}`);

  const parsed = parseEventForm(formData);
  if (!parsed.ok) return fail("Fix the highlighted fields.", parsed.errors);

  const mergeInto = formData.get("mergeInto");
  if (typeof mergeInto === "string" && mergeInto) {
    const target = await authorise(mergeInto, "editDetails");
    if (!target) return fail("You can only merge into events you own.");
    const { data } = mergeEventData(eventToData(target.event), parsed.data);
    await updateEvent(target.event.id, data);
    await prisma.source.delete({ where: { id: source.id } });
    revalidatePath("/", "layout");
    redirect(`/events/${target.event.id}?merged=1`);
  }

  let eventId: string;
  try {
    eventId = (await createEvent(user.id, parsed.data, { sourceId: source.id })).id;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.event.findUnique({ where: { sourceId: source.id }, select: { id: true } });
      if (existing) redirect(`/events/${existing.id}`);
    }
    throw error;
  }
  await trackUsage("EVENT_ADDED", user.id);
  revalidatePath("/", "layout");
  redirect(`/events/${eventId}?saved=1`);
}

export async function updateEventAction(eventId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const found = await authorise(eventId, "editDetails");
  if (!found) return fail("Only the person who added this event can edit its details.");
  const parsed = parseEventForm(formData);
  if (!parsed.ok) return fail("Fix the highlighted fields.", parsed.errors);
  await updateEvent(found.event.id, parsed.data);
  revalidatePath("/", "layout");
  redirect(`/events/${found.event.id}?updated=1`);
}

export async function setStatusAction(eventId: string, status: string): Promise<ActionResult> {
  if (!isEventStatus(status)) return fail("Unknown status.");
  const found = await authorise(eventId, "updateStatus");
  if (!found) return fail("You don't have access to this event.");
  await prisma.event.update({ where: { id: found.event.id }, data: { status } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setDeadlineDoneAction(deadlineId: string, done: boolean): Promise<ActionResult> {
  const user = await requireUser();
  const deadline = await prisma.deadline.findFirst({
    where: { id: idSchema.parse(deadlineId), event: visibleEventsWhere(user.id) },
    select: { id: true },
  });
  if (!deadline) return fail("You don't have access to this deadline.");
  await prisma.deadline.update({ where: { id: deadline.id }, data: { completedAt: done ? new Date() : null } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteEventAction(eventId: string): Promise<ActionResult> {
  const found = await authorise(eventId, "delete");
  if (!found) return fail("Only the person who added this event can delete it.");
  await prisma.$transaction([
    prisma.event.delete({ where: { id: found.event.id } }),
    ...(found.event.source ? [prisma.source.delete({ where: { id: found.event.source.id } })] : []),
  ]);
  revalidatePath("/", "layout");
  redirect("/?deleted=1");
}

export async function discardDraftAction(sourceId: string) {
  const user = await requireUser();
  await prisma.source.deleteMany({ where: { id: idSchema.parse(sourceId), userId: user.id, event: null } });
  redirect("/events/new");
}

export async function loadDemoEventsAction(): Promise<ActionResult> {
  const user = await requireUser();
  const existing = await prisma.event.count({ where: { ownerId: user.id, isDemo: true } });
  if (existing > 0) return { ok: true, message: "Demo events are already loaded." };
  for (const demo of demoEvents()) {
    const { id } = await createEvent(user.id, demo.data, { isDemo: true });
    await prisma.event.update({ where: { id }, data: { status: demo.status } });
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Loaded demo events. They're marked DEMO and never send reminders." };
}

export async function removeDemoEventsAction(): Promise<ActionResult> {
  const user = await requireUser();
  const { count } = await prisma.event.deleteMany({ where: { ownerId: user.id, isDemo: true } });
  revalidatePath("/", "layout");
  return { ok: true, message: count ? `Removed ${count} demo events.` : "No demo events to remove." };
}
