import { visibleEventsWhere } from "@/lib/access";
import { prisma } from "@/lib/db";
import { getOptionalUser } from "@/lib/session";

/** Serves an uploaded poster/PDF to its owner, or to teammates once it's an event. */
export async function GET(_request: Request, ctx: RouteContext<"/api/sources/[id]/file">) {
  const user = await getOptionalUser();
  if (!user) return new Response("Sign in first.", { status: 401 });
  const { id } = await ctx.params;

  const source = await prisma.source.findFirst({
    where: { id, OR: [{ userId: user.id }, { event: visibleEventsWhere(user.id) }] },
    select: { fileBytes: true, mimeType: true, fileName: true },
  });
  if (!source?.fileBytes || !source.mimeType) return new Response("Not found.", { status: 404 });

  return new Response(Buffer.from(source.fileBytes), {
    headers: {
      "Content-Type": source.mimeType,
      "Content-Disposition": `inline; filename="${source.fileName ?? "notice"}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
