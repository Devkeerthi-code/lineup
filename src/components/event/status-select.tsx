"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import type { EventStatus } from "@/generated/prisma/enums";
import { EVENT_STATUSES } from "@/lib/event-meta";
import { setStatusAction } from "@/server/actions/events";

export function StatusSelect({ eventId, status }: { eventId: string; status: EventStatus }) {
  const [optimistic, setOptimistic] = useOptimistic(status);
  const [pending, startTransition] = useTransition();

  function change(next: EventStatus) {
    startTransition(async () => {
      setOptimistic(next);
      const result = await setStatusAction(eventId, next).catch(() => null);
      if (!result) toast.error("Couldn't update the status. Check your connection.");
      else if (!result.ok) toast.error(result.error);
    });
  }

  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-text-3">Status</span>
      <select
        className="field-input min-w-44 font-medium"
        value={optimistic}
        onChange={(e) => change(e.target.value as EventStatus)}
        disabled={pending}
        aria-busy={pending}
      >
        {EVENT_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );
}
