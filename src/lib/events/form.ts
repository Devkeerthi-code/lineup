import { z } from "zod";
import type { DeadlineKind, EventMode, EventType } from "@/generated/prisma/enums";
import type { ExtractedDate, ExtractedEvent } from "@/lib/extraction/schema";
import {
  cleanMultiline,
  cleanString,
  cleanStringList,
  parseDate,
  parseEventMode,
  parseRupees,
  parseTeamSize,
  parseTime,
  parseUrl,
} from "@/lib/extraction/clean";
import { isEventType } from "@/lib/event-meta";
import { istToUtc, isMidnightIst, utcToIstParts } from "@/lib/time";

/** Form state on the review/edit screen. Everything is a string, like the inputs. */
export type EventFormValues = {
  name: string;
  type: string;
  organiser: string;
  college: string;
  mode: string;
  venue: string;
  city: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  regDate: string;
  regTime: string;
  rounds: { label: string; date: string; time: string }[];
  teamMin: string;
  teamMax: string;
  fee: "free" | "paid" | "unknown";
  feeAmount: string;
  feeNote: string;
  prizePool: string;
  eligibility: string;
  openToOtherColleges: "yes" | "no" | "unknown";
  registrationUrl: string;
  contact: string;
  committees: string;
  tracks: string;
  debateFormat: string;
};

export type DeadlineData = {
  kind: DeadlineKind;
  label: string;
  dueAt: Date;
  timeKnown: boolean;
};

/** Validated, DB-ready event fields. */
export type EventData = {
  name: string;
  type: EventType;
  organiser: string | null;
  college: string | null;
  mode: EventMode | null;
  venue: string | null;
  city: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  teamMin: number | null;
  teamMax: number | null;
  feeAmount: number | null;
  feeNote: string | null;
  prizePool: string | null;
  eligibility: string | null;
  openToOtherColleges: boolean | null;
  registrationUrl: string | null;
  contact: string | null;
  committees: string[];
  tracks: string[];
  debateFormat: string | null;
  deadlines: DeadlineData[];
};

export type FieldErrors = Partial<Record<string, string>>;

const str = (value: string | null | undefined) => value ?? "";
const datePartOf = (d: ExtractedDate | null) => ({ date: str(d?.date), time: str(d?.time) });

export function emptyFormValues(): EventFormValues {
  return extractedToForm(null);
}

export function extractedToForm(e: ExtractedEvent | null): EventFormValues {
  const start = datePartOf(e?.startDate ?? null);
  const end = datePartOf(e?.endDate ?? null);
  const reg = datePartOf(e?.registrationDeadline ?? null);
  return {
    name: str(e?.name),
    type: e?.type ?? "OTHER",
    organiser: str(e?.organiser),
    college: str(e?.college),
    mode: e?.mode ?? "",
    venue: str(e?.venue),
    city: str(e?.city),
    startDate: start.date,
    startTime: start.time,
    endDate: end.date,
    endTime: end.time,
    regDate: reg.date,
    regTime: reg.time,
    rounds: (e?.rounds ?? []).map((r) => ({ label: r.label, date: r.date, time: str(r.time) })),
    teamMin: e?.teamMin?.toString() ?? "",
    teamMax: e?.teamMax?.toString() ?? "",
    fee: e?.feeAmount === 0 ? "free" : e?.feeAmount ? "paid" : "unknown",
    feeAmount: e?.feeAmount ? String(e.feeAmount) : "",
    feeNote: str(e?.feeNote),
    prizePool: str(e?.prizePool),
    eligibility: str(e?.eligibility),
    openToOtherColleges: e?.openToOtherColleges === true ? "yes" : e?.openToOtherColleges === false ? "no" : "unknown",
    registrationUrl: str(e?.registrationUrl),
    contact: str(e?.contact),
    committees: (e?.committees ?? []).join("\n"),
    tracks: (e?.tracks ?? []).join("\n"),
    debateFormat: str(e?.debateFormat),
  };
}

type StoredEvent = Omit<EventData, "deadlines"> & {
  deadlines: { kind: DeadlineKind; label: string; dueAt: Date; timeKnown: boolean }[];
};

function instantToParts(instant: Date | null, timeKnown: boolean) {
  if (!instant) return { date: "", time: "" };
  const parts = utcToIstParts(instant);
  return { date: parts.date, time: timeKnown ? parts.time : "" };
}

export function eventToForm(event: StoredEvent): EventFormValues {
  const start = instantToParts(event.startsAt, !!event.startsAt && !isMidnightIst(event.startsAt));
  const end = instantToParts(event.endsAt, !!event.endsAt && !isMidnightIst(event.endsAt));
  const registration = event.deadlines.find((d) => d.kind === "REGISTRATION");
  const reg = instantToParts(registration?.dueAt ?? null, registration?.timeKnown ?? false);
  return {
    name: event.name,
    type: event.type,
    organiser: str(event.organiser),
    college: str(event.college),
    mode: event.mode ?? "",
    venue: str(event.venue),
    city: str(event.city),
    startDate: start.date,
    startTime: start.time,
    endDate: end.date,
    endTime: end.time,
    regDate: reg.date,
    regTime: reg.time,
    rounds: event.deadlines
      .filter((d) => d.kind === "ROUND")
      .map((d) => ({ label: d.label, ...instantToParts(d.dueAt, d.timeKnown) })),
    teamMin: event.teamMin?.toString() ?? "",
    teamMax: event.teamMax?.toString() ?? "",
    fee: event.feeAmount === 0 ? "free" : event.feeAmount ? "paid" : "unknown",
    feeAmount: event.feeAmount ? String(event.feeAmount) : "",
    feeNote: str(event.feeNote),
    prizePool: str(event.prizePool),
    eligibility: str(event.eligibility),
    openToOtherColleges:
      event.openToOtherColleges === true ? "yes" : event.openToOtherColleges === false ? "no" : "unknown",
    registrationUrl: str(event.registrationUrl),
    contact: str(event.contact),
    committees: event.committees.join("\n"),
    tracks: event.tracks.join("\n"),
    debateFormat: str(event.debateFormat),
  };
}

const formSchema = z.object({
  name: z.string().max(400),
  type: z.string().max(40),
  organiser: z.string().max(400),
  college: z.string().max(400),
  mode: z.string().max(40),
  venue: z.string().max(600),
  city: z.string().max(200),
  startDate: z.string().max(20),
  startTime: z.string().max(10),
  endDate: z.string().max(20),
  endTime: z.string().max(10),
  regDate: z.string().max(20),
  regTime: z.string().max(10),
  roundLabel: z.array(z.string().max(240)).max(20),
  roundDate: z.array(z.string().max(20)).max(20),
  roundTime: z.array(z.string().max(10)).max(20),
  teamMin: z.string().max(10),
  teamMax: z.string().max(10),
  fee: z.enum(["free", "paid", "unknown"]),
  feeAmount: z.string().max(20),
  feeNote: z.string().max(600),
  prizePool: z.string().max(600),
  eligibility: z.string().max(2000),
  openToOtherColleges: z.enum(["yes", "no", "unknown"]),
  registrationUrl: z.string().max(1000),
  contact: z.string().max(2000),
  committees: z.string().max(4000),
  tracks: z.string().max(4000),
  debateFormat: z.string().max(400),
});

function readForm(formData: FormData) {
  const one = (key: string) => {
    const v = formData.get(key);
    return typeof v === "string" ? v : "";
  };
  const many = (key: string) => formData.getAll(key).map((v) => (typeof v === "string" ? v : ""));
  return formSchema.safeParse({
    ...Object.fromEntries(Object.keys(formSchema.shape).map((k) => [k, one(k)])),
    fee: one("fee") || "unknown",
    openToOtherColleges: one("openToOtherColleges") || "unknown",
    roundLabel: many("roundLabel"),
    roundDate: many("roundDate"),
    roundTime: many("roundTime"),
  });
}

function toInstant(
  date: string,
  time: string,
  field: string,
  errors: FieldErrors,
  fallbackTime: string,
): { at: Date; timeKnown: boolean } | null {
  if (!date.trim()) return null;
  const d = parseDate(date);
  if (!d) {
    errors[field] = "Use a valid date.";
    return null;
  }
  const t = time.trim() ? parseTime(time) : null;
  if (time.trim() && !t) {
    errors[field] = "Use a valid time, like 18:00.";
    return null;
  }
  return { at: istToUtc(d, t ?? fallbackTime), timeKnown: t !== null };
}

// Deadlines given without a time are treated as the end of that day in IST.
const END_OF_DAY = "23:59";

/** Server-side validation of the review/edit form. Never trust the client. */
export function parseEventForm(formData: FormData): { ok: true; data: EventData } | { ok: false; errors: FieldErrors } {
  const parsed = readForm(formData);
  if (!parsed.success) return { ok: false, errors: { form: "Some fields were too long or malformed." } };
  const f = parsed.data;
  const errors: FieldErrors = {};

  const name = cleanString(f.name, 200);
  if (!name) errors.name = "Give the event a name.";

  const start = toInstant(f.startDate, f.startTime, "startDate", errors, "00:00");
  const end = toInstant(f.endDate, f.endTime, "endDate", errors, "00:00");
  if (start && end && end.at < start.at) errors.endDate = "End can't be before the start.";

  const deadlines: DeadlineData[] = [];
  const reg = toInstant(f.regDate, f.regTime, "regDate", errors, END_OF_DAY);
  if (reg) deadlines.push({ kind: "REGISTRATION", label: "Registration closes", dueAt: reg.at, timeKnown: reg.timeKnown });

  f.roundDate.forEach((date, i) => {
    const label = cleanString(f.roundLabel[i], 120);
    if (!date.trim() && !label) return;
    if (!date.trim()) {
      errors[`round.${i}`] = "Add a date for this round, or remove it.";
      return;
    }
    const at = toInstant(date, f.roundTime[i] ?? "", `round.${i}`, errors, END_OF_DAY);
    if (at) deadlines.push({ kind: "ROUND", label: label ?? "Round deadline", dueAt: at.at, timeKnown: at.timeKnown });
  });

  const registrationUrl = f.registrationUrl.trim() ? parseUrl(f.registrationUrl) : null;
  if (f.registrationUrl.trim() && !registrationUrl) errors.registrationUrl = "Use a full link, like https://unstop.com/...";

  let feeAmount: number | null = null;
  if (f.fee === "free") feeAmount = 0;
  if (f.fee === "paid") {
    feeAmount = parseRupees(f.feeAmount);
    if (!feeAmount) errors.feeAmount = "Enter the fee in rupees.";
  }

  if (Object.keys(errors).length > 0 || !name) return { ok: false, errors };

  return {
    ok: true,
    data: {
      name,
      type: isEventType(f.type) ? f.type : "OTHER",
      organiser: cleanString(f.organiser, 200),
      college: cleanString(f.college, 200),
      mode: parseEventMode(f.mode),
      venue: cleanString(f.venue, 300),
      city: cleanString(f.city, 100),
      startsAt: start?.at ?? null,
      endsAt: end?.at ?? null,
      ...parseTeamSize(f.teamMin, f.teamMax),
      feeAmount,
      feeNote: cleanString(f.feeNote, 300),
      prizePool: cleanString(f.prizePool, 300),
      eligibility: cleanMultiline(f.eligibility, 1000),
      openToOtherColleges: f.openToOtherColleges === "unknown" ? null : f.openToOtherColleges === "yes",
      registrationUrl,
      contact: cleanMultiline(f.contact, 1000),
      committees: cleanStringList(f.committees),
      tracks: cleanStringList(f.tracks),
      debateFormat: cleanString(f.debateFormat, 200),
      deadlines,
    },
  };
}
