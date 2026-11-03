import { buildIcs, icsFileName } from "@/lib/export/ics";
import { getOptionalUser } from "@/lib/session";
import { getEventForUser } from "@/server/events";

export async function GET(_request: Request, ctx: RouteContext<"/api/events/[id]/ics">) {
  const user = await getOptionalUser();
  if (!user) return new Response("Sign in first.", { status: 401 });
  const { id } = await ctx.params;
  const found = await getEventForUser(user.id, id);
  if (!found) return new Response("Not found.", { status: 404 });

  const { event } = found;
  const ics = buildIcs({
    id: event.id,
    name: event.name,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    venue: event.venue,
    city: event.city,
    registrationUrl: event.registrationUrl,
    deadlines: event.deadlines
      .filter((d) => !d.completedAt)
      .map((d) => ({ id: d.id, label: d.kind === "REGISTRATION" ? "Registration closes" : d.label, dueAt: d.dueAt })),
  });

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${icsFileName(event.name)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
