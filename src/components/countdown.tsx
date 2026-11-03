"use client";

import { useEffect, useState } from "react";
import { formatCountdown, urgencyOf } from "@/lib/time";
import { cn } from "@/lib/cn";

const TONES = {
  past: "text-text-3",
  urgent: "bg-urgent-soft text-urgent",
  soon: "bg-warn-soft text-warn",
  later: "bg-surface-2 text-text-2",
};

/**
 * Starts from the server's clock so the first render matches the HTML, then
 * ticks every minute on the client.
 */
export function Countdown({ dueAt, serverNow, className }: { dueAt: string; serverNow: string; className?: string }) {
  const [now, setNow] = useState(() => new Date(serverNow));

  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  const due = new Date(dueAt);
  const urgency = urgencyOf(due, now);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-sm px-1.5 py-0.5 text-xs font-medium tabular-nums",
        TONES[urgency],
        className,
      )}
    >
      {formatCountdown(due, now)}
    </span>
  );
}
