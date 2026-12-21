import { PrismaClient, Prisma } from "@prisma/client";
import { createHash, createHmac } from "node:crypto";
import { config } from "./input";
import { slots, midnight, day, type Plan } from "./calendar";
const shared = globalThis as typeof globalThis & { database?: PrismaClient };
export const db = (shared.database ??= new PrismaClient());
export type Tx = Prisma.TransactionClient;
export class Failure extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}
export function check(
  value: unknown,
  message = "conflict",
  status = 409,
): asserts value {
  if (!value) throw new Failure(message, status);
}
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const token = (key: string) =>
  createHmac("sha256", process.env.AUTH_SECRET!)
    .update("track/" + key)
    .digest("base64url");
export async function limited(subject: string, max: number) {
  const bucket = Math.floor(Date.now() / 600000);
  const id = hash(subject + ":" + bucket);
  const update = { hits: { increment: 1 } };
  const row = await db.throttle
    .upsert({
      where: { id },
      create: { id, hits: 1, expires: new Date((bucket + 1) * 600000) },
      update,
    })
    .catch((error: unknown) => {
      // Two requests can create the same MySQL bucket concurrently.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        return db.throttle.update({ where: { id }, data: update });
      throw error;
    });
  if (Math.random() < 0.02)
    await db.throttle.deleteMany({ where: { expires: { lt: new Date() } } });
  check(row.hits <= max, "slow", 429);
}
export async function settings(tx: Tx = db) {
  return config.safeParse(
    (await tx.ground.findUniqueOrThrow({ where: { id: 1 } })).settings,
  ).data;
}
export function locked<T>(
  fn: (tx: Tx) => Promise<T>,
  client: PrismaClient = db,
) {
  return client.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<
        { id: number }[]
      >`SELECT id FROM Ground WHERE id = 1 FOR UPDATE`;
      check(rows.length === 1, "setup", 503);
      return fn(tx);
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      timeout: 15000,
    },
  );
}
export async function calendar(
  tx: Tx,
  d: string,
  p: Plan,
  now: number,
  online = true,
  ignore?: string,
) {
  const busy = await busyPeriods(tx, d, 2, ignore);
  return slots(d, p, busy, now, online);
}
export async function busyPeriods(
  tx: Tx,
  d: string,
  days: number,
  ignore?: string,
) {
  const from = midnight(d);
  const rows = await tx.booking.findMany({
    where: {
      id: { not: ignore },
      status: { in: ["confirmed", "review", "held", "correction", "block"] },
      start: { gte: new Date(from - day), lt: new Date(from + days * day) },
      end: { gt: new Date(from) },
    },
    select: { start: true, end: true, deadline: true, status: true },
  });
  return rows.map((b) => ({
    ...b,
    start: +b.start,
    end: +b.end,
    deadline: +b.deadline,
  }));
}
