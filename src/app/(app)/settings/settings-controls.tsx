"use client";

import { useActionState, useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/action-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { submitWithoutReset } from "@/lib/submit-without-reset";
import { loadDemoEventsAction, removeDemoEventsAction } from "@/server/actions/events";
import { setEmailRemindersAction, updateNameAction } from "@/server/actions/settings";
import type { ActionResult } from "@/server/actions/types";

export function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => Promise<ActionResult>;
}) {
  const [optimistic, setOptimistic] = useOptimistic(checked);
  const [pending, start] = useTransition();

  function toggle() {
    start(async () => {
      setOptimistic(!optimistic);
      const result = await onChange(!optimistic).catch(() => null);
      if (!result) toast.error("Couldn't save. Check your connection.");
      else if (!result.ok) toast.error(result.error);
      else if (result.message) toast.success(result.message);
    });
  }

  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {description && <p className="mt-0.5 text-xs text-text-3">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={optimistic}
        aria-label={label}
        onClick={toggle}
        disabled={pending}
        className={cn(
          "relative h-6 w-10 shrink-0 rounded-full transition-colors duration-150",
          optimistic ? "bg-accent" : "bg-border-strong",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.2)] transition-transform duration-150",
            optimistic && "translate-x-4",
          )}
        />
      </button>
    </div>
  );
}

export function EmailToggle({ enabled, configured }: { enabled: boolean; configured: boolean }) {
  return (
    <Toggle
      label="Email reminders"
      description={configured ? "A backup for phones that don't support push. Same schedule." : "Email isn't configured on this server."}
      checked={enabled}
      onChange={setEmailRemindersAction}
    />
  );
}

export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(async (prev: ActionResult | null, fd: FormData) => {
    const result = await updateNameAction(prev, fd);
    if (result.ok) toast.success(result.message ?? "Saved.");
    return result;
  }, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-1.5">
      <label htmlFor="display-name" className="text-sm font-medium text-text-2">
        Name shown to teammates
      </label>
      <div className="flex gap-2">
        <Input id="display-name" name="name" defaultValue={name} maxLength={80} className="flex-1" />
        <Button type="submit" pending={pending} pendingLabel="Saving…">
          Save
        </Button>
      </div>
      {state && !state.ok && <p className="text-xs text-danger">{state.error}</p>}
    </form>
  );
}

export function DemoControls({ hasDemo }: { hasDemo: boolean }) {
  return hasDemo ? (
    <ActionButton action={removeDemoEventsAction} variant="danger" size="sm" confirm="Remove all demo events?">
      Remove demo events
    </ActionButton>
  ) : (
    <ActionButton action={loadDemoEventsAction} size="sm" pendingLabel="Loading…">
      Load demo events
    </ActionButton>
  );
}
