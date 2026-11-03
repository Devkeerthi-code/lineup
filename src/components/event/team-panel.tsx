"use client";

import { Copy, LogOut, RefreshCw, UserMinus, Users } from "lucide-react";
import { toast } from "sonner";
import { ActionButton } from "@/components/action-button";
import { Button } from "@/components/ui/button";
import { createTeamAction, leaveTeamAction, removeMemberAction, resetInviteAction } from "@/server/actions/teams";

export type TeamMemberView = { userId: string; name: string; email: string; isOwner: boolean; isYou: boolean };

type Props = {
  eventId: string;
  isOwner: boolean;
  team: { inviteUrl: string | null; members: TeamMemberView[] } | null;
};

export function TeamPanel({ eventId, isOwner, team }: Props) {
  if (!team) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-text-2">
          Going with friends? Create a team and share the link. Teammates see this event, its deadlines and status, and
          get the same reminders.
        </p>
        {isOwner && (
          <ActionButton action={() => createTeamAction(eventId)} pendingLabel="Creating…" size="sm">
            <Users aria-hidden />
            Create a team
          </ActionButton>
        )}
      </div>
    );
  }

  async function copyLink(url: string) {
    try {
      if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
        await navigator.share({ title: "Join my team on Lineup", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Invite link copied.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Couldn't copy. Select the link and copy it yourself.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {team.inviteUrl && (
        <div className="flex flex-col gap-2">
          <label htmlFor="invite-link" className="text-xs font-medium text-text-3">
            Invite link
          </label>
          <div className="flex gap-2">
            <input id="invite-link" readOnly value={team.inviteUrl} className="field-input min-w-0 flex-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
            <Button size="md" onClick={() => copyLink(team.inviteUrl!)} aria-label="Copy or share invite link">
              <Copy aria-hidden />
            </Button>
          </div>
          <ActionButton
            action={() => resetInviteAction(eventId)}
            variant="ghost"
            size="sm"
            confirm="Make a new link? The old one will stop working."
            className="self-start"
          >
            <RefreshCw aria-hidden />
            Reset link
          </ActionButton>
        </div>
      )}

      <ul className="flex flex-col divide-y divide-border">
        {team.members.map((m) => (
          <li key={m.userId} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold text-text-2" aria-hidden>
              {m.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">
                {m.name}
                {m.isYou && <span className="font-normal text-text-3"> (you)</span>}
              </span>
              <span className="block truncate text-xs text-text-3">{m.isOwner ? "Owner" : m.email}</span>
            </span>
            {isOwner && !m.isOwner && (
              <ActionButton
                action={() => removeMemberAction(eventId, m.userId)}
                variant="ghost"
                size="sm"
                confirm={`Remove ${m.name} from the team?`}
              >
                <UserMinus aria-hidden />
                <span className="sr-only">Remove {m.name}</span>
              </ActionButton>
            )}
          </li>
        ))}
      </ul>

      {!isOwner && (
        <ActionButton action={() => leaveTeamAction(eventId)} variant="danger" size="sm" confirm="Leave this team? You'll lose access to the event." className="self-start">
          <LogOut aria-hidden />
          Leave team
        </ActionButton>
      )}
    </div>
  );
}
