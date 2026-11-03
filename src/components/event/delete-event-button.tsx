"use client";

import { Trash2 } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { deleteEventAction } from "@/server/actions/events";

export function DeleteEventButton({ eventId }: { eventId: string }) {
  return (
    <ActionButton
      action={() => deleteEventAction(eventId)}
      variant="danger"
      size="sm"
      pendingLabel="Deleting…"
      confirm="Delete this event for you and your team? This can't be undone."
    >
      <Trash2 aria-hidden />
      Delete
    </ActionButton>
  );
}
