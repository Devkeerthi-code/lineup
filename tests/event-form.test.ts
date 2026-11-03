import { describe, expect, it } from "vitest";
import { eventToForm, extractedToForm, parseEventForm, type EventFormValues } from "@/lib/events/form";
import { emptyExtraction } from "@/lib/extraction/schema";

function toFormData(values: EventFormValues): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (key === "rounds") continue;
    fd.set(key, String(value));
  }
  for (const r of values.rounds) {
    fd.append("roundLabel", r.label);
    fd.append("roundDate", r.date);
    fd.append("roundTime", r.time);
  }
  return fd;
}

function baseValues(overrides: Partial<EventFormValues> = {}): EventFormValues {
  return { ...extractedToForm(emptyExtraction()), name: "Case Clash", ...overrides };
}

describe("parseEventForm", () => {
  it("requires a name", () => {
    const result = parseEventForm(toFormData(baseValues({ name: "  " })));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.name).toBeDefined();
  });

  it("stores IST input as UTC", () => {
    const result = parseEventForm(toFormData(baseValues({ startDate: "2026-12-01", startTime: "10:00" })));
    expect(result.ok && result.data.startsAt?.toISOString()).toBe("2026-12-01T04:30:00.000Z");
  });

  it("treats a deadline without a time as 23:59 IST and remembers that", () => {
    const result = parseEventForm(toFormData(baseValues({ regDate: "2026-11-20" })));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.deadlines).toEqual([
      { kind: "REGISTRATION", label: "Registration closes", dueAt: new Date("2026-11-20T18:29:00.000Z"), timeKnown: false },
    ]);
  });

  it("parses rounds and skips blank rows", () => {
    const result = parseEventForm(
      toFormData(
        baseValues({
          rounds: [
            { label: "PPT", date: "2026-11-25", time: "18:00" },
            { label: "", date: "", time: "" },
          ],
        }),
      ),
    );
    expect(result.ok && result.data.deadlines.map((d) => d.label)).toEqual(["PPT"]);
  });

  it("flags a round with a label but no date", () => {
    const result = parseEventForm(toFormData(baseValues({ rounds: [{ label: "Finals", date: "", time: "" }] })));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors["round.0"]).toBeDefined();
  });

  it("rejects an end before the start", () => {
    const result = parseEventForm(toFormData(baseValues({ startDate: "2026-12-05", endDate: "2026-12-01" })));
    expect(result.ok).toBe(false);
  });

  it("requires an amount for paid events and stores free as 0", () => {
    expect(parseEventForm(toFormData(baseValues({ fee: "paid", feeAmount: "" }))).ok).toBe(false);
    const free = parseEventForm(toFormData(baseValues({ fee: "free" })));
    expect(free.ok && free.data.feeAmount).toBe(0);
  });

  it("rejects bad links and unknown types fall back to OTHER", () => {
    expect(parseEventForm(toFormData(baseValues({ registrationUrl: "ftp://x" }))).ok).toBe(false);
    const result = parseEventForm(toFormData(baseValues({ type: "PARTY" })));
    expect(result.ok && result.data.type).toBe("OTHER");
  });

  it("round-trips through eventToForm", () => {
    const first = parseEventForm(
      toFormData(
        baseValues({
          startDate: "2026-12-01",
          regDate: "2026-11-20",
          regTime: "17:00",
          rounds: [{ label: "Prototype", date: "2026-11-28", time: "" }],
          committees: "UNSC\nDISEC",
        }),
      ),
    );
    if (!first.ok) throw new Error("expected ok");
    const values = eventToForm(first.data);
    expect(values).toMatchObject({
      startDate: "2026-12-01",
      startTime: "",
      regDate: "2026-11-20",
      regTime: "17:00",
      rounds: [{ label: "Prototype", date: "2026-11-28", time: "" }],
      committees: "UNSC\nDISEC",
    });
  });
});
