"use client";

import { ActionButton } from "@/components/action-button";
import { loadDemoEventsAction } from "@/server/actions/events";

export function LoadDemoButton() {
  return (
    <ActionButton action={loadDemoEventsAction} pendingLabel="Loading…">
      Load demo events
    </ActionButton>
  );
}
