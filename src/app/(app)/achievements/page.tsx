import { Trophy } from "lucide-react";
import type { Metadata } from "next";
import { AchievementList, AchievementStats } from "@/components/achievement-list";
import { PageHeader } from "@/components/page-header";
import { EmptyState, Panel } from "@/components/ui/panel";
import { prisma } from "@/lib/db";
import { appUrl } from "@/lib/env";
import { requireUser } from "@/lib/session";
import { listAchievements, summarise } from "@/server/achievements";
import { ShareControls } from "./share-controls";

export const metadata: Metadata = { title: "Achievements" };

export default async function AchievementsPage() {
  const user = await requireUser();
  const [items, settings] = await Promise.all([
    listAchievements(user.id, true),
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { achievementsPublic: true, achievementsSlug: true } }),
  ]);

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <PageHeader
        title="Achievements"
        description="Built from your event statuses. Mark an event Participated, Shortlisted or Won and it shows up here."
      />

      <Panel title="Public page" description="Off by default. Shows event names, type, host college, date and result. Nothing else.">
        <ShareControls
          isPublic={settings.achievementsPublic}
          url={settings.achievementsSlug ? appUrl(`/a/${settings.achievementsSlug}`) : null}
        />
      </Panel>

      {items.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState icon={<Trophy />} title="Nothing here yet">
            When an event is over, set its status to Participated, Shortlisted or Won.
          </EmptyState>
        </div>
      ) : (
        <>
          <AchievementStats {...summarise(items)} />
          <AchievementList items={items} showDemo />
          {items.some((i) => i.isDemo) && <p className="text-xs text-text-3">Demo events never appear on your public page.</p>}
        </>
      )}
    </div>
  );
}
