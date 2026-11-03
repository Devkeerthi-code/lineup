import type { EventStatus, EventType } from "@/generated/prisma/enums";
import { statusLabel, typeColorVar, typeLabel } from "@/lib/event-meta";
import { cn } from "@/lib/cn";

export function TypeBadge({ type, className }: { type: EventType; className?: string }) {
  const color = typeColorVar(type);
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs font-medium", className)}
      style={{ color, backgroundColor: `color-mix(in oklab, ${color} 13%, transparent)` }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      {typeLabel(type)}
    </span>
  );
}

const STATUS_TONE: Record<EventStatus, string> = {
  INTERESTED: "bg-surface-2 text-text-2",
  REGISTERED: "bg-accent-soft text-accent",
  TEAM_FORMED: "bg-accent-soft text-accent",
  SUBMITTED: "bg-accent-soft text-accent",
  SHORTLISTED: "bg-warn-soft text-warn",
  PARTICIPATED: "bg-surface-2 text-text",
  WON: "bg-success-soft text-success",
  NOT_SELECTED: "bg-surface-2 text-text-3",
};

export function StatusBadge({ status, className }: { status: EventStatus; className?: string }) {
  return (
    <span className={cn("inline-flex rounded-sm px-1.5 py-0.5 text-xs font-medium", STATUS_TONE[status], className)}>
      {statusLabel(status)}
    </span>
  );
}

export function DemoBadge() {
  return (
    <span
      className="inline-flex rounded-sm border border-dashed border-border-strong px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-text-3 uppercase"
      title="Sample data, not a real event"
    >
      Demo
    </span>
  );
}
