import { describe, expect, it } from "vitest";
import { findDuplicates, mergeEventData, nameKey, nameSimilarity } from "@/lib/events/duplicates";
import type { EventData } from "@/lib/events/form";
import { csvCell, toCsv } from "@/lib/export/csv";
import { buildIcs, escapeIcsText, foldLine } from "@/lib/export/ics";
import { formatCountdown, istToUtc, monthGrid, utcToIstParts } from "@/lib/time";

function eventData(overrides: Partial<EventData> = {}): EventData {
  return {
    name: "Smart India Hackathon",
    type: "HACKATHON",
    organiser: null,
    college: null,
    mode: null,
    venue: null,
    city: null,
    startsAt: null,
    endsAt: null,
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
    deadlines: [],
    ...overrides,
  };
}

describe("duplicate detection", () => {
  it("normalises names", () => {
    expect(nameKey("The HackNITR 2026 (7th Ed.)")).toBe("hacknitr");
  });

  it("matches the same event added from a poster and a WhatsApp forward", () => {
    const startsAt = new Date("2026-12-12T03:30:00Z");
    const candidates = [
      { id: "a", name: "HackNITR 2026", startsAt, registrationUrl: null },
      { id: "b", name: "Quiz Bowl", startsAt, registrationUrl: null },
    ];
    expect(findDuplicates({ name: "HACKNITR", startsAt, registrationUrl: null }, candidates).map((c) => c.id)).toEqual(["a"]);
  });

  it("matches on the registration link even if the names differ", () => {
    const candidates = [{ id: "a", name: "CodeSprint", startsAt: null, registrationUrl: "https://unstop.com/p/codesprint-123/" }];
    const found = findDuplicates(
      { name: "Annual coding contest", startsAt: null, registrationUrl: "https://www.unstop.com/p/codesprint-123?ref=wa" },
      candidates,
    );
    expect(found).toHaveLength(1);
  });

  it("doesn't flag similarly named events months apart", () => {
    const candidates = [{ id: "a", name: "DebSoc Open", startsAt: new Date("2026-08-01T00:00:00Z"), registrationUrl: null }];
    expect(findDuplicates({ name: "DebSoc Open", startsAt: new Date("2026-12-01T00:00:00Z"), registrationUrl: null }, candidates)).toEqual([]);
  });

  it("similarity is symmetric and bounded", () => {
    expect(nameSimilarity("Model UN", "Model UN")).toBe(1);
    expect(nameSimilarity("abc", "xyz")).toBe(0);
    expect(nameSimilarity("Case Clash", "Case Clash 2.0")).toBeCloseTo(nameSimilarity("Case Clash 2.0", "Case Clash"));
  });

  it("merge keeps saved values, fills gaps and adds only new deadlines", () => {
    const reg = { kind: "REGISTRATION" as const, label: "Registration closes", dueAt: new Date("2026-11-20T18:29:00Z"), timeKnown: false };
    const existing = eventData({ city: "Pune", deadlines: [reg], tracks: ["AI"] });
    const incoming = eventData({
      city: "Mumbai",
      prizePool: "₹50,000",
      tracks: ["ai", "Fintech"],
      deadlines: [
        { ...reg, dueAt: new Date("2026-11-21T18:29:00Z") },
        { kind: "ROUND", label: "Prototype", dueAt: new Date("2026-11-28T12:30:00Z"), timeKnown: true },
      ],
    });
    const { data, newDeadlines } = mergeEventData(existing, incoming);
    expect(data.city).toBe("Pune");
    expect(data.prizePool).toBe("₹50,000");
    expect(data.tracks).toEqual(["AI", "Fintech"]);
    expect(newDeadlines.map((d) => d.label)).toEqual(["Prototype"]);
  });
});

describe("time helpers", () => {
  it("converts between IST and UTC", () => {
    expect(istToUtc("2026-11-20", "23:59").toISOString()).toBe("2026-11-20T18:29:00.000Z");
    expect(utcToIstParts(new Date("2026-11-20T20:00:00Z"))).toEqual({ date: "2026-11-21", time: "01:30" });
  });

  it("formats countdowns", () => {
    const now = new Date("2026-11-10T00:00:00Z");
    expect(formatCountdown(new Date("2026-11-12T04:00:00Z"), now)).toBe("in 2d 4h");
    expect(formatCountdown(new Date("2026-11-10T03:20:00Z"), now)).toBe("in 3h 20m");
    expect(formatCountdown(new Date("2026-11-09T22:00:00Z"), now)).toBe("2h ago");
  });

  it("builds a Monday-first month grid", () => {
    const grid = monthGrid("2026-11");
    expect(grid[0][0]).toBe("2026-10-26");
    expect(grid.flat()).toContain("2026-11-30");
    expect(grid.every((w) => w.length === 7)).toBe(true);
  });
});

describe("ics export", () => {
  const now = new Date("2026-11-01T00:00:00Z");

  it("escapes text and folds long lines", () => {
    expect(escapeIcsText("a, b; c\nd")).toBe("a\\, b\\; c\\nd");
    const folded = foldLine(`SUMMARY:${"x".repeat(100)}`);
    expect(folded.split("\r\n ").every((part) => part.length <= 75)).toBe(true);
  });

  it("writes an all-day event and a timed deadline in UTC", () => {
    const ics = buildIcs(
      {
        id: "e1",
        name: "Delhi MUN, 2026",
        startsAt: istToUtc("2026-12-12"),
        endsAt: istToUtc("2026-12-13"),
        venue: "Main hall",
        city: "Delhi",
        registrationUrl: null,
        deadlines: [{ id: "d1", label: "Registration closes", dueAt: istToUtc("2026-11-30", "18:00") }],
      },
      now,
    );
    expect(ics).toContain("DTSTART;VALUE=DATE:20261212");
    expect(ics).toContain("DTEND;VALUE=DATE:20261214");
    expect(ics).toContain("SUMMARY:Delhi MUN\\, 2026");
    expect(ics).toContain("DTSTART:20261130T123000Z");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
  });
});

describe("csv export", () => {
  it("quotes and neutralises formulas", () => {
    expect(csvCell('He said "hi", then left')).toBe('"He said ""hi"", then left"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(null)).toBe("");
  });

  it("starts with a BOM and uses CRLF", () => {
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("﻿a,b\r\n1,x\r\n");
  });
});

describe("file sniffing", () => {
  it("identifies files by magic bytes, not extension", async () => {
    const { sniffFile } = await import("@/lib/files");
    expect(sniffFile(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe("image/jpeg");
    expect(sniffFile(new TextEncoder().encode("%PDF-1.7"))?.kind).toBe("PDF");
    expect(sniffFile(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});
