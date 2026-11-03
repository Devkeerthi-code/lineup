import { Users } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TypeBadge } from "@/components/badges";
import { LogoMark } from "@/components/logo";
import { Button, LinkButton } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { displayName, getOptionalUser } from "@/lib/session";
import { formatDate } from "@/lib/time";
import { joinTeamAction } from "@/server/actions/teams";

export const metadata: Metadata = { title: "Join a team", robots: { index: false } };

export default async function JoinPage(props: PageProps<"/join/[token]">) {
  const { token } = await props.params;
  const user = await getOptionalUser();
  if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(`/join/${token}`)}`);

  const team = await prisma.team.findUnique({
    where: { inviteToken: token },
    select: {
      eventId: true,
      event: { select: { name: true, type: true, startsAt: true, owner: { select: { name: true, email: true } } } },
      members: { where: { userId: user.id }, select: { userId: true } },
      _count: { select: { members: true } },
    },
  });

  if (!team) {
    return (
      <Shell>
        <h1 className="text-lg font-semibold">This invite link doesn&apos;t work</h1>
        <p className="mt-1 text-sm text-text-2">It may have been reset by the team owner. Ask them for a new link.</p>
        <LinkButton href="/" className="mt-5">
          Go to Lineup
        </LinkButton>
      </Shell>
    );
  }
  if (team.members.length > 0) redirect(`/events/${team.eventId}`);

  return (
    <Shell>
      <Users className="mb-3 size-6 text-accent" aria-hidden />
      <p className="text-sm text-text-2">{displayName(team.event.owner)} invited you to their team for</p>
      <h1 className="mt-1 text-lg font-semibold">{team.event.name}</h1>
      <div className="mt-2 flex items-center gap-2 text-sm text-text-2">
        <TypeBadge type={team.event.type} />
        {team.event.startsAt && formatDate(team.event.startsAt)}
        <span>· {team._count.members} in the team</span>
      </div>
      <p className="mt-4 text-sm text-text-2">You&apos;ll see the event, its deadlines and checklist, and get reminders too.</p>
      <form action={joinTeamAction.bind(null, token)} className="mt-5">
        <Button type="submit" variant="primary">
          Join the team
        </Button>
      </form>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <div className="mb-6 flex items-center gap-2 font-semibold">
        <LogoMark />
        Lineup
      </div>
      <div className="rounded-lg border border-border bg-surface p-6">{children}</div>
    </div>
  );
}
