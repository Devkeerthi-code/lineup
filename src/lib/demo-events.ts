import type { EventStatus } from "@/generated/prisma/enums";
import type { EventData } from "@/lib/events/form";
import { addDaysToDateKey, istToUtc, todayIst } from "@/lib/time";

// Clearly fictional sample events. Saved with isDemo = true, shown with a DEMO
// badge, and never sent as reminders. Dates are relative to today so the
// timeline always has something in it.

type DemoEvent = { status: EventStatus; data: EventData };

export function demoEvents(now = new Date()): DemoEvent[] {
  const today = todayIst(now);
  const day = (offset: number, time?: string) => istToUtc(addDaysToDateKey(today, offset), time);
  const endOfDay = (offset: number) => istToUtc(addDaysToDateKey(today, offset), "23:59");
  const base = {
    organiser: null,
    college: "Sample College (demo)",
    venue: null,
    endsAt: null,
    teamMin: null,
    teamMax: null,
    feeNote: null,
    prizePool: null,
    eligibility: null,
    openToOtherColleges: null,
    registrationUrl: null,
    contact: null,
    committees: [],
    tracks: [],
    debateFormat: null,
  } satisfies Partial<EventData>;

  return [
    {
      status: "INTERESTED",
      data: {
        ...base,
        name: "Demo Model UN 2026",
        type: "MUN",
        organiser: "Demo MUN Society",
        mode: "OFFLINE",
        city: "Pune",
        venue: "Main auditorium",
        startsAt: day(12),
        endsAt: day(13),
        feeAmount: 900,
        feeNote: "Per delegate, includes lunch",
        openToOtherColleges: true,
        committees: ["UNSC", "UNHRC", "Lok Sabha", "AIPPM"],
        deadlines: [{ kind: "REGISTRATION", label: "Registration closes", dueAt: day(0, "23:00"), timeKnown: true }],
      },
    },
    {
      status: "TEAM_FORMED",
      data: {
        ...base,
        name: "Demo 24h Hackathon",
        type: "HACKATHON",
        organiser: "Demo Coding Club",
        mode: "HYBRID",
        city: "Bengaluru",
        startsAt: day(9, "09:00"),
        endsAt: day(10, "09:00"),
        teamMin: 2,
        teamMax: 4,
        feeAmount: 0,
        prizePool: "Demo prizes worth ₹50,000",
        tracks: ["FinTech", "HealthTech", "Open innovation"],
        deadlines: [
          { kind: "REGISTRATION", label: "Registration closes", dueAt: endOfDay(-1), timeKnown: false },
          { kind: "ROUND", label: "Idea submission", dueAt: day(2, "18:00"), timeKnown: true },
          { kind: "ROUND", label: "Prototype round", dueAt: endOfDay(6), timeKnown: false },
        ],
      },
    },
    {
      status: "INTERESTED",
      data: {
        ...base,
        name: "Demo Parliamentary Debate",
        type: "DEBATE",
        organiser: "Demo Literary Society",
        mode: "ONLINE",
        city: null,
        startsAt: day(20),
        teamMin: 2,
        teamMax: 2,
        feeAmount: 300,
        feeNote: "Per team",
        debateFormat: "Asian Parliamentary",
        deadlines: [{ kind: "REGISTRATION", label: "Registration closes", dueAt: endOfDay(5), timeKnown: false }],
      },
    },
    {
      status: "REGISTERED",
      data: {
        ...base,
        name: "Demo Business Quiz",
        type: "QUIZ",
        organiser: "Demo Quiz Club",
        mode: "OFFLINE",
        city: "Chennai",
        startsAt: day(4, "14:00"),
        teamMin: 1,
        teamMax: 3,
        feeAmount: 0,
        deadlines: [{ kind: "REGISTRATION", label: "Registration closes", dueAt: endOfDay(1), timeKnown: false }],
      },
    },
    {
      status: "SUBMITTED",
      data: {
        ...base,
        name: "Demo Case Challenge",
        type: "CASE_COMP",
        organiser: "Demo Consulting Club",
        mode: "ONLINE",
        city: null,
        startsAt: day(15),
        teamMin: 3,
        teamMax: 4,
        feeAmount: 0,
        deadlines: [
          { kind: "ROUND", label: "Case deck submission", dueAt: day(1, "12:00"), timeKnown: true },
          { kind: "ROUND", label: "Finals", dueAt: day(15, "10:00"), timeKnown: true },
        ],
      },
    },
    {
      status: "WON",
      data: {
        ...base,
        name: "Demo Ideathon (past)",
        type: "IDEATHON",
        organiser: "Demo E-Cell",
        mode: "OFFLINE",
        city: "Mumbai",
        startsAt: day(-30),
        feeAmount: 0,
        tracks: ["Sustainability"],
        deadlines: [],
      },
    },
    {
      status: "PARTICIPATED",
      data: {
        ...base,
        name: "Demo Startup Sprint (past)",
        type: "STARTUP_SPRINT",
        organiser: "Demo Incubator",
        mode: "OFFLINE",
        city: "Hyderabad",
        startsAt: day(-60),
        feeAmount: 500,
        deadlines: [],
      },
    },
  ];
}
