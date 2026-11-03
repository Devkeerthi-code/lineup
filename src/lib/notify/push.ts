import "server-only";
import webpush, { WebPushError } from "web-push";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export type PushPayload = { title: string; body: string; url: string; tag?: string };

let configured = false;

export function isPushConfigured(): boolean {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = env();
  return !!VAPID_PUBLIC_KEY && !!VAPID_PRIVATE_KEY;
}

function configure() {
  if (configured) return;
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = env();
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) throw new Error("Push isn't configured (VAPID keys missing).");
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  configured = true;
}

/** 404/410 mean the browser dropped the subscription; it will never work again. */
export function isExpiredSubscription(error: unknown): boolean {
  return error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410);
}

/**
 * Sends to every device the user has. Deletes subscriptions the push service
 * reports as gone. Throws only if no device received it.
 */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<{ delivered: number }> {
  configure();
  const subscriptions = await prisma.pushSubscription.findMany({ where: { userId } });
  if (subscriptions.length === 0) throw new Error("No devices have reminders turned on.");

  let delivered = 0;
  const errors: string[] = [];
  await Promise.all(
    subscriptions.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 6, urgency: "high" },
        );
        delivered++;
      } catch (error) {
        if (isExpiredSubscription(error)) {
          await prisma.pushSubscription.deleteMany({ where: { id: s.id } });
          errors.push("expired subscription removed");
        } else {
          errors.push(error instanceof Error ? error.message : String(error));
        }
      }
    }),
  );

  if (delivered === 0) throw new Error(`Push failed: ${errors.join("; ")}`);
  return { delivered };
}
