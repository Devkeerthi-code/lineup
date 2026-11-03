import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { deleteAbandonedDrafts, runReminders } from "@/lib/reminders/run";

export const maxDuration = 60;

function authorised(request: Request): boolean {
  const secret = env().CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Called by Vercel Cron (daily on Hobby) and by an external scheduler every
 * 15 minutes. Safe to call as often as you like: each reminder is claimed in
 * the database before it's sent.
 */
export async function GET(request: Request) {
  if (!authorised(request)) return Response.json({ error: "Unauthorised" }, { status: 401 });

  const started = Date.now();
  const reminders = await runReminders();
  const draftsDeleted = await deleteAbandonedDrafts();
  return Response.json({ ...reminders, draftsDeleted, ms: Date.now() - started });
}
