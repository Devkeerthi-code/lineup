import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AchievementList, AchievementStats } from "@/components/achievement-list";
import { LogoMark } from "@/components/logo";
import { prisma } from "@/lib/db";
import { listAchievements, summarise } from "@/server/achievements";

const findPublicUser = cache(async (slug: string) =>
  prisma.user.findFirst({
    where: { achievementsSlug: slug, achievementsPublic: true },
    select: { id: true, name: true },
  }),
);

export async function generateMetadata(props: PageProps<"/a/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const user = await findPublicUser(slug);
  return {
    title: user?.name?.trim() ? `${user.name.trim()}: competitions` : "Competitions",
    robots: { index: false },
  };
}

export default async function PublicAchievementsPage(props: PageProps<"/a/[slug]">) {
  const { slug } = await props.params;
  const user = await findPublicUser(slug);
  if (!user) notFound();
  const items = await listAchievements(user.id, false);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">{user.name?.trim() || "A Lineup user"}</h1>
      <p className="mt-1 text-sm text-text-2">Competitions and events taken part in.</p>
      <div className="mt-6 flex flex-col gap-4">
        {items.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface px-4 py-8 text-center text-sm text-text-3">Nothing listed yet.</p>
        ) : (
          <>
            <AchievementStats {...summarise(items)} />
            <AchievementList items={items} showDemo={false} />
          </>
        )}
      </div>
      <footer className="mt-10 flex items-center gap-2 text-xs text-text-3">
        <LogoMark className="size-4" />
        Tracked with{" "}
        <Link href="/login" className="underline underline-offset-2">
          Lineup
        </Link>
      </footer>
    </div>
  );
}
