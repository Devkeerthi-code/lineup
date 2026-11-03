import { describe, expect, it } from "vitest";
import { parseEventMode, parseEventType, parseRupees, parseTime, parseUrl } from "@/lib/extraction/clean";
import { isEmptyExtraction, keepUrlIfSeen, normaliseExtraction } from "@/lib/extraction/normalise";
import { emptyExtraction, extractedEventSchema, geminiResponseSchema } from "@/lib/extraction/schema";

const now = new Date("2026-11-03T10:00:00Z");

describe("normaliseExtraction", () => {
  it("keeps clean model output as-is", () => {
    const result = normaliseExtraction(
      {
        name: "HackNITR 7.0",
        type: "HACKATHON",
        organiser: "OpenCode Club",
        college: "NIT Rourkela",
        mode: "HYBRID",
        venue: "LA-1",
        city: "Rourkela",
        startDate: { date: "2026-12-12", time: "09:00" },
        endDate: { date: "2026-12-13", time: "18:00" },
        registrationDeadline: { date: "2026-11-30", time: null },
        rounds: [{ label: "Idea submission", date: "2026-11-25", time: "23:59" }],
        teamMin: 2,
        teamMax: 4,
        isFree: true,
        feeAmount: null,
        feeNote: null,
        prizePool: "₹2,00,000",
        eligibility: "UG students",
        openToOtherColleges: true,
        registrationUrl: "https://hacknitr.com/register",
        contact: "Riya: 98765 43210",
        committees: [],
        tracks: ["Fintech", "Health"],
        debateFormat: null,
      },
      { now },
    );
    expect(result.name).toBe("HackNITR 7.0");
    expect(result.feeAmount).toBe(0);
    expect(result.registrationDeadline).toEqual({ date: "2026-11-30", time: null });
    expect(result.rounds).toEqual([{ label: "Idea submission", date: "2026-11-25", time: "23:59" }]);
    expect(result.tracks).toEqual(["Fintech", "Health"]);
  });

  it("turns missing and placeholder values into null instead of inventing them", () => {
    const result = normaliseExtraction(
      { name: "Quiz Night", organiser: "N/A", city: "  ", prizePool: "TBA", contact: "not mentioned" },
      { now },
    );
    expect(result.organiser).toBeNull();
    expect(result.city).toBeNull();
    expect(result.prizePool).toBeNull();
    expect(result.contact).toBeNull();
    expect(result.startDate).toBeNull();
    expect(result.feeAmount).toBeNull();
    expect(result.rounds).toEqual([]);
    expect(result.committees).toEqual([]);
  });

  it("returns an empty, valid result for garbage input", () => {
    for (const input of [null, "nope", 42, [], { rounds: "soon" }]) {
      const result = normaliseExtraction(input, { now });
      expect(extractedEventSchema.safeParse(result).success).toBe(true);
      expect(isEmptyExtraction(result)).toBe(true);
    }
  });

  it("rejects impossible dates and times", () => {
    const result = normaliseExtraction(
      {
        name: "Debate",
        startDate: { date: "2026-02-30", time: null },
        registrationDeadline: { date: "2026-11-20", time: "25:00" },
      },
      { now },
    );
    expect(result.startDate).toBeNull();
    expect(result.registrationDeadline).toEqual({ date: "2026-11-20", time: null });
  });

  it("drops dates far outside a plausible window (misread year)", () => {
    const result = normaliseExtraction({ name: "MUN", startDate: { date: "2019-01-10", time: null } }, { now });
    expect(result.startDate).toBeNull();
  });

  it("drops an end date before the start", () => {
    const result = normaliseExtraction(
      { name: "X", startDate: { date: "2026-12-10", time: null }, endDate: { date: "2026-12-01", time: null } },
      { now },
    );
    expect(result.endDate).toBeNull();
  });

  it("dedupes rounds, sorts them, and removes ones that repeat the registration deadline", () => {
    const result = normaliseExtraction(
      {
        name: "Ideathon",
        registrationDeadline: { date: "2026-11-20", time: null },
        rounds: [
          { label: "Finals", date: "2026-12-05", time: null },
          { label: "PPT round", date: "2026-11-28", time: "18:00" },
          { label: "PPT round", date: "2026-11-28", time: "18:00" },
          { label: "Registration", date: "2026-11-20", time: null },
          { label: "Bad", date: "someday", time: null },
        ],
      },
      { now },
    );
    expect(result.rounds.map((r) => r.label)).toEqual(["PPT round", "Finals"]);
  });

  it("fixes reversed team sizes and ignores silly ones", () => {
    expect(normaliseExtraction({ teamMin: 4, teamMax: 2 }, { now })).toMatchObject({ teamMin: 2, teamMax: 4 });
    expect(normaliseExtraction({ teamMin: 0, teamMax: 500 }, { now })).toMatchObject({ teamMin: null, teamMax: null });
  });

  it("parses fee strings and treats isFree as zero", () => {
    expect(normaliseExtraction({ feeAmount: "₹1,200 per team" }, { now }).feeAmount).toBe(1200);
    expect(normaliseExtraction({ isFree: true, feeAmount: 300 }, { now }).feeAmount).toBe(0);
    expect(normaliseExtraction({ feeAmount: -5 }, { now }).feeAmount).toBeNull();
  });

  it("drops a venue for online events", () => {
    expect(normaliseExtraction({ mode: "Online", venue: "Zoom" }, { now }).venue).toBeNull();
  });

  it("rejects a registration link whose domain isn't in the source text", () => {
    const sourceText = "Register at unstop.com/hackathons/codesprint before 20 Nov";
    const ok = normaliseExtraction({ registrationUrl: "https://unstop.com/hackathons/codesprint" }, { now, sourceText });
    const invented = normaliseExtraction({ registrationUrl: "https://codesprint-register.com" }, { now, sourceText });
    expect(ok.registrationUrl).toBe("https://unstop.com/hackathons/codesprint");
    expect(invented.registrationUrl).toBeNull();
  });

  it("never lets a non-http link through", () => {
    expect(normaliseExtraction({ registrationUrl: "javascript:alert(1)" }, { now }).registrationUrl).toBeNull();
  });
});

describe("field parsers", () => {
  it("maps event type names and synonyms", () => {
    expect(parseEventType("Model United Nations")).toBe("MUN");
    expect(parseEventType("case-comp")).toBe("CASE_COMP");
    expect(parseEventType("Startup Sprint")).toBe("STARTUP_SPRINT");
    expect(parseEventType("Cultural fest")).toBe("OTHER");
    expect(parseEventType(null)).toBeNull();
  });

  it("maps modes", () => {
    expect(parseEventMode("In-person")).toBe("OFFLINE");
    expect(parseEventMode("virtual")).toBe("ONLINE");
    expect(parseEventMode("Hybrid (online prelims)")).toBe("HYBRID");
    expect(parseEventMode("maybe")).toBeNull();
  });

  it("parses times in 12h and 24h form", () => {
    expect(parseTime("18:30")).toBe("18:30");
    expect(parseTime("6 PM")).toBe("18:00");
    expect(parseTime("12:15 am")).toBe("00:15");
    expect(parseTime("13 pm")).toBeNull();
  });

  it("parses rupee amounts", () => {
    expect(parseRupees("Rs. 499")).toBe(499);
    expect(parseRupees("Free")).toBe(0);
    expect(parseRupees("pay later")).toBeNull();
  });

  it("adds https to bare domains", () => {
    expect(parseUrl("devfolio.co/hackx")).toBe("https://devfolio.co/hackx");
    expect(parseUrl("not a url")).toBeNull();
  });

  it("keepUrlIfSeen passes through when there is no text to check against", () => {
    expect(keepUrlIfSeen("https://x.com/a", null)).toBe("https://x.com/a");
  });
});

describe("schema", () => {
  it("emptyExtraction is valid", () => {
    expect(extractedEventSchema.safeParse(emptyExtraction()).success).toBe(true);
  });

  it("produces a Gemini schema without $schema", () => {
    const schema = geminiResponseSchema() as Record<string, unknown>;
    expect(schema.$schema).toBeUndefined();
    expect(schema.type).toBe("object");
  });
});
