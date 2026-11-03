import { visibleEventsWhere } from "@/lib/access";
import { prisma } from "@/lib/db";
import { modeLabel, statusLabel, typeLabel } from "@/lib/event-meta";
import { toCsv } from "@/lib/export/csv";
import { getOptionalUser } from "@/lib/session";
import { formatDeadline, todayIst, utcToIstParts } from "@/lib/time";

const HEADER = [
  "Name",
  "Type",
  "Status",
  "Organiser",
  "College",
  "Mode",
  "City",
  "Venue",
  "Start (IST)",
  "End (IST)",
  "Registration closes (IST)",
  "Other deadlines",
  "Team size",
  "Fee (INR)",
  "Fee details",
  "Prize pool",
  "Eligibility",
  "Registration link",
  "Contact",
  "Demo data",
];

const istString = (d: Date | null) => {
  if (!d) return "";
  const p = utcToIstParts(d);
  return `${p.date} ${p.time}`;
};

export async function GET() {
  const user = await getOptionalUser();
  if (!user) return new Response("Sign in first.", { status: 401 });

  const events = await prisma.event.findMany({
    where: visibleEventsWhere(user.id),
    include: { deadlines: { orderBy: { dueAt: "asc" } } },
    orderBy: [{ startsAt: { sort: "asc", nulls: "last" } }],
  });

  const rows = events.map((e) => {
    const reg = e.deadlines.find((d) => d.kind === "REGISTRATION");
    const rounds = e.deadlines.filter((d) => d.kind === "ROUND").map((d) => `${d.label}: ${formatDeadline(d.dueAt, d.timeKnown)}`);
    return [
      e.name,
      typeLabel(e.type),
      statusLabel(e.status),
      e.organiser,
      e.college,
      e.mode ? modeLabel(e.mode) : "",
      e.city,
      e.venue,
      istString(e.startsAt),
      istString(e.endsAt),
      reg ? istString(reg.dueAt) : "",
      rounds.join("; "),
      e.teamMin || e.teamMax ? [e.teamMin, e.teamMax].filter(Boolean).join("-") : "",
      e.feeAmount,
      e.feeNote,
      e.prizePool,
      e.eligibility,
      e.registrationUrl,
      e.contact,
      e.isDemo ? "yes" : "",
    ];
  });

  return new Response(toCsv(HEADER, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lineup-events-${todayIst()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
