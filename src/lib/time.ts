// All times are stored in UTC and shown in IST. IST has no DST, so a fixed
// +05:30 offset is exact and we don't need a timezone library.
export const IST_TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MS = 330 * 60 * 1000;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

export function isValidDateString(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d;
}

export function isValidTimeString(value: string): boolean {
  return TIME_RE.test(value);
}

/** Converts an IST wall-clock date (and optional HH:mm) to a UTC Date. */
export function istToUtc(date: string, time?: string | null): Date {
  if (!isValidDateString(date)) throw new Error(`Invalid date: ${date}`);
  const t = time && isValidTimeString(time) ? time : "00:00";
  return new Date(`${date}T${t}:00+05:30`);
}

/** IST date-and-time parts for a UTC instant, e.g. for form inputs. */
export function utcToIstParts(instant: Date): { date: string; time: string } {
  const iso = new Date(instant.getTime() + IST_OFFSET_MS).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

export function istDateKey(instant: Date): string {
  return utcToIstParts(instant).date;
}

/** Event start/end saved without a time are stored at 00:00 IST. */
export function isMidnightIst(instant: Date): boolean {
  return utcToIstParts(instant).time === "00:00";
}

export function todayIst(now = new Date()): string {
  return istDateKey(now);
}

export function addDaysToDateKey(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
});

const dateYearFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const monthFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});

export function formatDate(instant: Date): string {
  return dateFormatter.format(instant);
}

export function formatDateWithYear(instant: Date): string {
  return dateYearFormatter.format(instant);
}

export function formatTime(instant: Date): string {
  return timeFormatter.format(instant).toUpperCase();
}

/** "Sat, 15 Nov, 6:00 PM" or "Sat, 15 Nov" when the time isn't known. */
export function formatDateTime(instant: Date, timeKnown = true): string {
  return timeKnown ? `${formatDate(instant)}, ${formatTime(instant)}` : formatDate(instant);
}

export function formatMonth(monthKey: string): string {
  return monthFormatter.format(new Date(`${monthKey}-01T00:00:00Z`));
}

/** "in 2d 4h", "in 3h 20m", "in 12m", or "2h ago". */
export function formatCountdown(dueAt: Date, now: Date): string {
  const diff = dueAt.getTime() - now.getTime();
  const abs = Math.abs(diff);
  const days = Math.floor(abs / DAY_MS);
  const hours = Math.floor((abs % DAY_MS) / HOUR_MS);
  const minutes = Math.floor((abs % HOUR_MS) / 60000);

  let span: string;
  if (days > 0) span = hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  else if (hours > 0) span = minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  else span = `${Math.max(minutes, 1)}m`;

  return diff >= 0 ? `in ${span}` : `${span} ago`;
}

export type Urgency = "past" | "urgent" | "soon" | "later";

export function urgencyOf(dueAt: Date, now: Date): Urgency {
  const diff = dueAt.getTime() - now.getTime();
  if (diff < 0) return "past";
  if (diff <= DAY_MS) return "urgent";
  if (diff <= 3 * DAY_MS) return "soon";
  return "later";
}

export function monthKeyOf(date: string): string {
  return date.slice(0, 7);
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

export function isValidMonthKey(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Weeks (Monday first) covering the month, as YYYY-MM-DD strings. */
export function monthGrid(monthKey: string): string[][] {
  const first = `${monthKey}-01`;
  const firstDay = new Date(`${first}T00:00:00Z`).getUTCDay();
  const mondayOffset = (firstDay + 6) % 7;
  let cursor = addDaysToDateKey(first, -mondayOffset);
  const nextMonth = `${shiftMonth(monthKey, 1)}-01`;

  const weeks: string[][] = [];
  while (cursor < nextMonth) {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(cursor);
      cursor = addDaysToDateKey(cursor, 1);
    }
    weeks.push(week);
  }
  return weeks;
}

/** Deadlines without a known time are stored as 23:59 IST and shown as "end of day". */
export function formatDeadline(instant: Date, timeKnown: boolean): string {
  return timeKnown ? formatDateTime(instant) : `${formatDate(instant)}, end of day`;
}
