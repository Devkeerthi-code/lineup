"use client";

import { Check } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Countdown } from "@/components/countdown";
import { cn } from "@/lib/cn";
import { setDeadlineDoneAction } from "@/server/actions/events";

export type DeadlineRow = {
  id: string;
  label: string;
  when: string;
  dueAt: string;
  done: boolean;
  /** False once the status makes this deadline irrelevant (e.g. already registered). */
  active: boolean;
};

export function DeadlineList({ deadlines, serverNow }: { deadlines: DeadlineRow[]; serverNow: string }) {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {deadlines.map((d) => (
        <DeadlineItem key={d.id} deadline={d} serverNow={serverNow} />
      ))}
    </ul>
  );
}

function DeadlineItem({ deadline, serverNow }: { deadline: DeadlineRow; serverNow: string }) {
  const [done, setDone] = useOptimistic(deadline.done);
  const [, startTransition] = useTransition();
  const past = new Date(deadline.dueAt) < new Date(serverNow);

  function toggle() {
    startTransition(async () => {
      setDone(!done);
      const result = await setDeadlineDoneAction(deadline.id, !done).catch(() => null);
      if (!result?.ok) toast.error(result && !result.ok ? result.error : "Couldn't save. Check your connection.");
    });
  }

  return (
    <li className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`Mark "${deadline.label}" as done`}
        onClick={toggle}
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-sm border transition-colors duration-150",
          done ? "border-accent bg-accent text-accent-fg" : "border-border-strong bg-surface hover:border-text-3",
        )}
      >
        {done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
      </button>
      <div className={cn("min-w-0 flex-1", (done || !deadline.active) && "text-text-3")}>
        <p className={cn("truncate text-sm font-medium", done && "line-through")}>{deadline.label}</p>
        <p className="text-xs text-text-3">{deadline.when} IST</p>
      </div>
      {!done && deadline.active && !past && <Countdown dueAt={deadline.dueAt} serverNow={serverNow} />}
      {!done && past && <span className="text-xs text-text-3">Passed</span>}
    </li>
  );
}
