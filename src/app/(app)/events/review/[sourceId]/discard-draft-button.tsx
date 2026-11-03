"use client";

import { ActionButton } from "@/components/action-button";
import { discardDraftAction } from "@/server/actions/events";

export function DiscardDraftButton({ sourceId }: { sourceId: string }) {
  return (
    <ActionButton action={() => discardDraftAction(sourceId)} variant="ghost" size="sm" confirm="Discard this draft?">
      Discard
    </ActionButton>
  );
}
