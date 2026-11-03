import { z } from "zod";

const EVENT_TYPE_VALUES = ["MUN", "DEBATE", "QUIZ", "HACKATHON", "IDEATHON", "STARTUP_SPRINT", "CASE_COMP", "OTHER"] as const;
const EVENT_MODE_VALUES = ["ONLINE", "OFFLINE", "HYBRID"] as const;

const text = (description: string) => z.string().nullable().describe(description);

const dateTime = z
  .object({
    date: z.string().describe("YYYY-MM-DD"),
    time: z.string().nullable().describe("HH:mm, 24-hour, IST. null if the notice gives no time."),
  })
  .nullable();

/**
 * What we ask Gemini to return. Converted to JSON Schema for structured output.
 * Every field is nullable so the model has a legal way to say "not stated".
 */
export const modelOutputSchema = z.object({
  name: text("Event name as printed, without the college name unless it is part of the title"),
  type: z.enum(EVENT_TYPE_VALUES).nullable(),
  organiser: text("Club, society or company running it"),
  college: text("Host college or university"),
  mode: z.enum(EVENT_MODE_VALUES).nullable(),
  venue: text("Venue or campus location"),
  city: text("City only"),
  startDate: dateTime.describe("When the event itself starts"),
  endDate: dateTime.describe("When the event itself ends"),
  registrationDeadline: dateTime.describe("Last date to register"),
  rounds: z
    .array(
      z.object({
        label: z.string().describe("e.g. Idea submission, Prototype round, Finals"),
        date: z.string().describe("YYYY-MM-DD"),
        time: z.string().nullable().describe("HH:mm, 24-hour, IST, or null"),
      }),
    )
    .describe("Other dated stages. Exclude the registration deadline and the event start date."),
  teamMin: z.number().int().nullable(),
  teamMax: z.number().int().nullable(),
  isFree: z.boolean().nullable().describe("true only if the notice says free / no fee"),
  feeAmount: z.number().nullable().describe("Registration fee in INR as a number"),
  feeNote: text("Fee details such as 'per team' or early-bird pricing"),
  prizePool: text("Prize pool or prizes as written"),
  eligibility: text("Who can take part: years, courses, etc."),
  openToOtherColleges: z.boolean().nullable(),
  registrationUrl: text("Registration link exactly as printed"),
  contact: text("Names with phone numbers or emails"),
  committees: z.array(z.string()).describe("MUN committees or portfolios"),
  tracks: z.array(z.string()).describe("Hackathon or ideathon tracks / themes"),
  debateFormat: text("Debate format or motion style, e.g. Asian Parliamentary"),
});

export type ModelOutput = z.infer<typeof modelOutputSchema>;

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeOnly = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const datePart = z.object({ date: dateOnly, time: timeOnly.nullable() });

/** The shape after normalisation. Anything that survives here is safe to show. */
export const extractedEventSchema = z
  .object({
    name: z.string().min(1).max(200).nullable(),
    type: z.enum(EVENT_TYPE_VALUES).nullable(),
    organiser: z.string().max(200).nullable(),
    college: z.string().max(200).nullable(),
    mode: z.enum(EVENT_MODE_VALUES).nullable(),
    venue: z.string().max(300).nullable(),
    city: z.string().max(100).nullable(),
    startDate: datePart.nullable(),
    endDate: datePart.nullable(),
    registrationDeadline: datePart.nullable(),
    rounds: z.array(datePart.extend({ label: z.string().min(1).max(120) })).max(20),
    teamMin: z.number().int().min(1).max(50).nullable(),
    teamMax: z.number().int().min(1).max(50).nullable(),
    feeAmount: z.number().int().min(0).nullable(),
    feeNote: z.string().max(300).nullable(),
    prizePool: z.string().max(300).nullable(),
    eligibility: z.string().max(1000).nullable(),
    openToOtherColleges: z.boolean().nullable(),
    registrationUrl: z.url().nullable(),
    contact: z.string().max(1000).nullable(),
    committees: z.array(z.string().max(120)).max(30),
    tracks: z.array(z.string().max(120)).max(30),
    debateFormat: z.string().max(200).nullable(),
  })
  .strict();

export type ExtractedEvent = z.infer<typeof extractedEventSchema>;
export type ExtractedDate = NonNullable<ExtractedEvent["startDate"]>;

/** JSON Schema for Gemini's `responseJsonSchema`, minus keys it doesn't accept. */
export function geminiResponseSchema(): unknown {
  const schema = z.toJSONSchema(modelOutputSchema) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
}

export function emptyExtraction(): ExtractedEvent {
  return {
    name: null,
    type: null,
    organiser: null,
    college: null,
    mode: null,
    venue: null,
    city: null,
    startDate: null,
    endDate: null,
    registrationDeadline: null,
    rounds: [],
    teamMin: null,
    teamMax: null,
    feeAmount: null,
    feeNote: null,
    prizePool: null,
    eligibility: null,
    openToOtherColleges: null,
    registrationUrl: null,
    contact: null,
    committees: [],
    tracks: [],
    debateFormat: null,
  };
}
