import { auth } from "@/auth";
import { db, Failure, check, limited, hash } from "@/lib/db";
import { reserve, track } from "@/lib/reserve";
import { execute, staff, previewCustom } from "@/lib/admin";
import { dashboard } from "@/lib/dashboard";
import { changePassword } from "@/lib/account";
import { schedule } from "@/lib/public";
import { dayInput, hold, customTime } from "@/lib/input";
import { dateOf } from "@/lib/calendar";
import { attach, proofFile } from "@/lib/proofs";
import { z } from "zod";
export const runtime = "nodejs";
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers });
async function body(req: Request) {
  check(
    req.headers.get("content-type")?.startsWith("application/json") &&
      Number(req.headers.get("content-length")) <= 100000,
    "invalid",
    400,
  );
  const reader = req.body?.getReader();
  check(reader, "invalid", 400);
  let size = 0;
  const chunks = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    check(size <= 100000, "invalid", 413);
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
async function handle(
  req: Request,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const parts = (await ctx.params).path,
    path = parts.join("/"),
    get = req.method === "GET",
    params = new URL(req.url).searchParams;
  let conflictDate: string | undefined;
  try {
    if (!get)
      check(
        req.headers.get("origin") === new URL(process.env.AUTH_URL!).origin,
        "denied",
        403,
      );
    if (get && path === "availability")
      return json(
        await schedule(dayInput.parse(params.get("date")), params.has("next")),
      );
    if (get && parts[0] === "track" && parts.length === 2)
      return json(await track(parts[1]));
    if (!get && path === "holds") {
      const data = hold.parse(await body(req));
      await limited("hold/" + data.phone, 6);
      conflictDate = dateOf(data.starts[0]);
      return json(await reserve(data));
    }
    if (
      !get &&
      parts[0] === "holds" &&
      parts[2] === "proof" &&
      parts.length === 3
    ) {
      await attach(
        z.cuid().parse(parts[1]),
        z
          .string()
          .regex(/^Bearer [\w-]{43}$/)
          .parse(req.headers.get("authorization"))
          .slice(7),
        req,
      );
      return json({ ok: true });
    }
    if (parts[0] === "admin") {
      const session = await auth();
      check(session?.user?.id, "login", 401);
      const actor = { id: session.user.id, version: Number(session.user.name) };
      if (get && path === "admin/custom") {
        const { start, end } = customTime.parse({
          start: Number(params.get("start")),
          end: Number(params.get("end")),
        });
        return json(await previewCustom(actor, start, end));
      }
      await staff(db, actor);
      if (!get && path === "admin/password") {
        await changePassword(actor, await body(req));
        return json({ ok: true });
      }
      if (get && parts[1] === "proof" && parts.length === 3)
        return new Response(new Uint8Array(await proofFile(parts[2])), {
          headers: { ...headers, "Content-Type": "image/webp" },
        });
      if (path === "admin")
        return json(
          get
            ? await dashboard(actor, params)
            : await execute(actor, await body(req)),
        );
    }
    return json({ error: "missing" }, 404);
  } catch (e) {
    if (e instanceof Failure)
      return json(
        {
          error: e.message,
          ...(e.status === 409 && conflictDate
            ? { availability: await schedule(conflictDate) }
            : {}),
        },
        e.status,
      );
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return json(
        {
          error: "invalid",
          fields:
            e instanceof z.ZodError
              ? e.issues.map((i) => i.path.join("."))
              : [],
        },
        400,
      );
    console.error(
      "Request failed",
      parts[0] === "admin" ? "staff" : "guest",
      e instanceof Error ? e.name : "unknown",
    );
    return json({ error: "server" }, 500);
  }
}
export { handle as GET, handle as POST };
