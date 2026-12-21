import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    const ground = await db.ground.findUnique({
      where: { id: 1 },
      select: { id: true },
    });
    if (ground)
      return Response.json(
        { status: "ok", revision: process.env.INDOOR_BUILD_REVISION },
        { headers },
      );
  } catch {
    console.error("Health check could not reach the database");
  }
  return Response.json({ status: "unavailable" }, { status: 503, headers });
}
