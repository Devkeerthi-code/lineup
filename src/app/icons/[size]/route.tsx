import { ImageResponse } from "next/og";
import { IconArt } from "@/lib/icon-art";

const SIZES = new Set([96, 192, 512]);

export async function GET(request: Request, ctx: RouteContext<"/icons/[size]">) {
  const size = Number((await ctx.params).size);
  if (!SIZES.has(size)) return new Response("Not found", { status: 404 });
  const maskable = new URL(request.url).searchParams.has("maskable");
  return new ImageResponse(<IconArt size={size} padded={maskable} />, {
    width: size,
    height: size,
    headers: { "Cache-Control": "public, max-age=86400, immutable" },
  });
}
