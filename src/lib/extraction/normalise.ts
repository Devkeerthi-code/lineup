import { addDaysToDateKey, todayIst } from "@/lib/time";
import {
  cleanMultiline,
  cleanString,
  cleanStringList,
  parseBoolean,
  parseDate,
  parseEventMode,
  parseEventType,
  parseRupees,
  parseTeamSize,
  parseTime,
  parseUrl,
} from "./clean";
import { extractedEventSchema, type ExtractedDate, type ExtractedEvent } from "./schema";

type Raw = Record<string, unknown>;

export type NormaliseOptions = {
  now?: Date;
  /** Original text, when we have it, used to reject links the model made up. */
  sourceText?: string | null;
};

// Dates far outside this window are almost always a misread year.
const PAST_WINDOW_DAYS = 365;
const FUTURE_WINDOW_DAYS = 730;

function asRecord(value: unknown): Raw {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : {};
}

function normaliseDate(value: unknown, today: string): ExtractedDate | null {
  const raw = asRecord(value);
  const date = parseDate(raw.date ?? value);
  if (!date) return null;
  if (date < addDaysToDateKey(today, -PAST_WINDOW_DAYS) || date > addDaysToDateKey(today, FUTURE_WINDOW_DAYS)) {
    return null;
  }
  return { date, time: parseTime(raw.time) };
}

function sameMoment(a: ExtractedDate | null, b: ExtractedDate): boolean {
  return !!a && a.date === b.date && a.time === b.time;
}

function normaliseRounds(value: unknown, today: string, exclude: (ExtractedDate | null)[]): ExtractedEvent["rounds"] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const rounds: ExtractedEvent["rounds"] = [];
  for (const item of value) {
    const raw = asRecord(item);
    const when = normaliseDate(raw, today);
    if (!when || exclude.some((d) => sameMoment(d, when))) continue;
    const label = cleanString(raw.label, 120) ?? "Round deadline";
    const key = `${label.toLowerCase()}|${when.date}|${when.time}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rounds.push({ label, ...when });
  }
  return rounds.sort((a, b) => `${a.date}${a.time ?? "99"}`.localeCompare(`${b.date}${b.time ?? "99"}`)).slice(0, 20);
}

/** Drops a link whose domain never appears in the source text. */
export function keepUrlIfSeen(url: string | null, sourceText: string | null | undefined): string | null {
  if (!url || !sourceText) return url;
  const host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  return sourceText.toLowerCase().includes(host) ? url : null;
}

function normaliseFee(raw: Raw): number | null {
  if (parseBoolean(raw.isFree) === true) return 0;
  return parseRupees(raw.feeAmount);
}

/**
 * Turns whatever the model returned into a validated ExtractedEvent.
 * Unknown or implausible values become null. Nothing is filled in.
 */
export function normaliseExtraction(output: unknown, options: NormaliseOptions = {}): ExtractedEvent {
  const raw = asRecord(output);
  const today = todayIst(options.now);

  const startDate = normaliseDate(raw.startDate, today);
  let endDate = normaliseDate(raw.endDate, today);
  if (startDate && endDate && (endDate.date < startDate.date || sameMoment(startDate, endDate))) endDate = null;

  const registrationDeadline = normaliseDate(raw.registrationDeadline, today);
  const rounds = normaliseRounds(raw.rounds, today, [registrationDeadline, startDate]);
  const mode = parseEventMode(raw.mode);

  const result: ExtractedEvent = {
    name: cleanString(raw.name, 200),
    type: parseEventType(raw.type),
    organiser: cleanString(raw.organiser, 200),
    college: cleanString(raw.college, 200),
    mode,
    venue: mode === "ONLINE" ? null : cleanString(raw.venue, 300),
    city: cleanString(raw.city, 100),
    startDate,
    endDate,
    registrationDeadline,
    rounds,
    ...parseTeamSize(raw.teamMin, raw.teamMax),
    feeAmount: normaliseFee(raw),
    feeNote: cleanString(raw.feeNote, 300),
    prizePool: cleanString(raw.prizePool, 300),
    eligibility: cleanMultiline(raw.eligibility, 1000),
    openToOtherColleges: parseBoolean(raw.openToOtherColleges),
    registrationUrl: keepUrlIfSeen(parseUrl(raw.registrationUrl), options.sourceText),
    contact: cleanMultiline(raw.contact, 1000),
    committees: cleanStringList(raw.committees),
    tracks: cleanStringList(raw.tracks),
    debateFormat: cleanString(raw.debateFormat, 200),
  };

  return extractedEventSchema.parse(result);
}

/** True when the model found nothing usable, so the UI can say so plainly. */
export function isEmptyExtraction(event: ExtractedEvent): boolean {
  return !event.name && !event.startDate && !event.registrationDeadline && event.rounds.length === 0;
}
