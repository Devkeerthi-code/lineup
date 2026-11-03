import type { EventMode, EventStatus, EventType } from "@/generated/prisma/enums";

export const EVENT_TYPES: { value: EventType; label: string }[] = [
  { value: "MUN", label: "MUN" },
  { value: "DEBATE", label: "Debate" },
  { value: "QUIZ", label: "Quiz" },
  { value: "HACKATHON", label: "Hackathon" },
  { value: "IDEATHON", label: "Ideathon" },
  { value: "STARTUP_SPRINT", label: "Startup sprint" },
  { value: "CASE_COMP", label: "Case competition" },
  { value: "OTHER", label: "Other" },
];

export const EVENT_MODES: { value: EventMode; label: string }[] = [
  { value: "OFFLINE", label: "Offline" },
  { value: "ONLINE", label: "Online" },
  { value: "HYBRID", label: "Hybrid" },
];

export const EVENT_STATUSES: { value: EventStatus; label: string }[] = [
  { value: "INTERESTED", label: "Interested" },
  { value: "REGISTERED", label: "Registered" },
  { value: "TEAM_FORMED", label: "Team formed" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "PARTICIPATED", label: "Participated" },
  { value: "WON", label: "Won" },
  { value: "NOT_SELECTED", label: "Not selected" },
];

/** Once an event reaches one of these, nothing is left to remind about. */
export const FINISHED_STATUSES: readonly EventStatus[] = ["PARTICIPATED", "WON", "NOT_SELECTED"];

const typeLabels = new Map(EVENT_TYPES.map((t) => [t.value, t.label]));
const modeLabels = new Map(EVENT_MODES.map((m) => [m.value, m.label]));
const statusLabels = new Map(EVENT_STATUSES.map((s) => [s.value, s.label]));

export function typeLabel(type: EventType): string {
  return typeLabels.get(type) ?? type;
}

export function modeLabel(mode: EventMode): string {
  return modeLabels.get(mode) ?? mode;
}

export function statusLabel(status: EventStatus): string {
  return statusLabels.get(status) ?? status;
}

/** CSS custom property holding the subtle colour for each event type. */
export function typeColorVar(type: EventType): string {
  return `var(--type-${type.toLowerCase().replace("_", "-")})`;
}

export function isEventType(value: string): value is EventType {
  return typeLabels.has(value as EventType);
}

export function isEventMode(value: string): value is EventMode {
  return modeLabels.has(value as EventMode);
}

export function isEventStatus(value: string): value is EventStatus {
  return statusLabels.has(value as EventStatus);
}
