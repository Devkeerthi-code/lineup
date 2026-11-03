import { addDaysToDateKey, istDateKey, isMidnightIst } from "@/lib/time";

export type IcsEvent = {
  id: string;
  name: string;
  startsAt: Date | null;
  endsAt: Date | null;
  venue: string | null;
  city: string | null;
  registrationUrl: string | null;
  deadlines: { id: string; label: string; dueAt: Date }[];
};

/** RFC 5545 text escaping. */
export function escapeIcsText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 octets are folded with CRLF + space. */
export function foldLine(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  for (const char of line) {
    const size = new TextEncoder().encode(char).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (currentBytes + size > limit) {
      parts.push(current);
      current = "";
      currentBytes = 0;
    }
    current += char;
    currentBytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function dateValue(key: string): string {
  return key.replace(/-/g, "");
}

function eventBlock(event: IcsEvent, now: Date): string[] {
  if (!event.startsAt) return [];
  const location = [event.venue, event.city].filter(Boolean).join(", ");
  const lines = ["BEGIN:VEVENT", `UID:event-${event.id}@lineup`, `DTSTAMP:${utcStamp(now)}`];

  const allDay = isMidnightIst(event.startsAt) && (!event.endsAt || isMidnightIst(event.endsAt));
  if (allDay) {
    const startKey = istDateKey(event.startsAt);
    // DTEND is exclusive for all-day events, so add a day.
    const endKey = addDaysToDateKey(event.endsAt ? istDateKey(event.endsAt) : startKey, 1);
    lines.push(`DTSTART;VALUE=DATE:${dateValue(startKey)}`, `DTEND;VALUE=DATE:${dateValue(endKey)}`);
  } else {
    const end = event.endsAt ?? new Date(event.startsAt.getTime() + 2 * 60 * 60 * 1000);
    lines.push(`DTSTART:${utcStamp(event.startsAt)}`, `DTEND:${utcStamp(end)}`);
  }

  lines.push(`SUMMARY:${escapeIcsText(event.name)}`);
  if (location) lines.push(`LOCATION:${escapeIcsText(location)}`);
  if (event.registrationUrl) lines.push(`URL:${event.registrationUrl}`);
  lines.push("END:VEVENT");
  return lines;
}

function deadlineBlock(event: IcsEvent, deadline: IcsEvent["deadlines"][number], now: Date): string[] {
  const end = new Date(deadline.dueAt.getTime() + 15 * 60 * 1000);
  return [
    "BEGIN:VEVENT",
    `UID:deadline-${deadline.id}@lineup`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(deadline.dueAt)}`,
    `DTEND:${utcStamp(end)}`,
    `SUMMARY:${escapeIcsText(`${deadline.label}: ${event.name}`)}`,
    ...(event.registrationUrl ? [`URL:${event.registrationUrl}`] : []),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(`${deadline.label}: ${event.name}`)}`,
    "TRIGGER:-PT3H",
    "END:VALARM",
    "END:VEVENT",
  ];
}

/** One calendar with the event itself plus each deadline as its own entry. */
export function buildIcs(event: IcsEvent, now = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Lineup//Event tracker//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...eventBlock(event, now),
    ...event.deadlines.flatMap((d) => deadlineBlock(event, d, now)),
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

export function icsFileName(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  return `${slug || "event"}.ics`;
}
