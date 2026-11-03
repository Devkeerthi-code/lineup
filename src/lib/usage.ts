import "server-only";
import type { UsageAction } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";

/** Counts an action. Never throws: analytics must not break the real flow. */
export async function trackUsage(action: UsageAction, userId?: string | null): Promise<void> {
  try {
    await prisma.usageEvent.create({ data: { action, userId: userId ?? null } });
  } catch (error) {
    console.error("usage tracking failed", error);
  }
}

export async function countRecentUsage(action: UsageAction, userId: string, sinceMs: number): Promise<number> {
  return prisma.usageEvent.count({
    where: { action, userId, createdAt: { gte: new Date(Date.now() - sinceMs) } },
  });
}
