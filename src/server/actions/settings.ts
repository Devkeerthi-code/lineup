"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { appUrl } from "@/lib/env";
import { isEmailConfigured, sendEmail } from "@/lib/notify/email";
import { isPushConfigured, sendPushToUser } from "@/lib/notify/push";
import { requireUser } from "@/lib/session";
import { fail, type ActionResult } from "./types";

const subscriptionSchema = z.object({
  endpoint: z.url().max(1000).startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
  userAgent: z.string().max(300).optional(),
});

export async function savePushSubscriptionAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) return fail("The browser sent an invalid subscription.");
  const { endpoint, keys, userAgent } = parsed.data;
  // Upsert on endpoint: a device that signs into another account moves with it.
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { endpoint, p256dh: keys.p256dh, auth: keys.auth, userAgent, userId: user.id },
    update: { p256dh: keys.p256dh, auth: keys.auth, userAgent, userId: user.id },
  });
  revalidatePath("/settings");
  return { ok: true, message: "Reminders are on for this device." };
}

export async function removePushSubscriptionAction(endpoint: string): Promise<ActionResult> {
  const user = await requireUser();
  await prisma.pushSubscription.deleteMany({ where: { endpoint: z.string().max(1000).parse(endpoint), userId: user.id } });
  revalidatePath("/settings");
  return { ok: true, message: "Reminders are off for this device." };
}

export async function sendTestNotificationAction(): Promise<ActionResult> {
  const user = await requireUser();
  const settings = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { emailReminders: true, _count: { select: { pushSubscriptions: true } } },
  });

  const sent: string[] = [];
  const problems: string[] = [];

  if (settings._count.pushSubscriptions > 0 && isPushConfigured()) {
    try {
      const { delivered } = await sendPushToUser(user.id, {
        title: "Lineup test reminder",
        body: "If you can see this, deadline reminders will reach this device.",
        url: "/settings",
        tag: "test",
      });
      sent.push(`push to ${delivered} device${delivered === 1 ? "" : "s"}`);
    } catch (error) {
      problems.push(error instanceof Error ? error.message : "push failed");
    }
  }

  if (settings.emailReminders && isEmailConfigured()) {
    try {
      await sendEmail({
        to: user.email,
        subject: "Lineup test reminder",
        lines: ["This is a test. Deadline reminders will arrive at this address."],
        action: { label: "Open Lineup", url: appUrl("/settings") },
        footer: "You can turn email reminders off in Lineup settings.",
      });
      sent.push("an email");
    } catch (error) {
      problems.push(error instanceof Error ? error.message : "email failed");
    }
  }

  if (sent.length === 0) {
    return fail(problems.length ? `Couldn't send: ${problems.join("; ")}` : "Turn on reminders for this device or email first.");
  }
  return { ok: true, message: `Sent ${sent.join(" and ")}.${problems.length ? ` (${problems.join("; ")})` : ""}` };
}

export async function setEmailRemindersAction(enabled: boolean): Promise<ActionResult> {
  const user = await requireUser();
  await prisma.user.update({ where: { id: user.id }, data: { emailReminders: z.boolean().parse(enabled) } });
  revalidatePath("/settings");
  return { ok: true, message: enabled ? "Email reminders on." : "Email reminders off." };
}

export async function setAchievementsPublicAction(enabled: boolean): Promise<ActionResult> {
  const user = await requireUser();
  const current = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { achievementsSlug: true } });
  await prisma.user.update({
    where: { id: user.id },
    data: {
      achievementsPublic: z.boolean().parse(enabled),
      achievementsSlug: current.achievementsSlug ?? randomBytes(9).toString("base64url"),
    },
  });
  revalidatePath("/achievements");
  return { ok: true, message: enabled ? "Your achievements page is public." : "Your achievements page is private again." };
}

export async function updateNameAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const name = z.string().trim().max(80).safeParse(formData.get("name"));
  if (!name.success) return fail("Keep your name under 80 characters.");
  await prisma.user.update({ where: { id: user.id }, data: { name: name.data || null } });
  revalidatePath("/", "layout");
  return { ok: true, message: "Name saved." };
}
