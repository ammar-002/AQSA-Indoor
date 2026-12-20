import { randomBytes } from "node:crypto";
import { dateOf, minute, quote, shift, type Slot } from "./calendar";
import { calendar, check, hash, locked, settings, token, type Tx } from "./db";
import { hold, type Settings } from "./input";
export async function select(
  tx: Tx,
  p: Settings,
  starts: number[],
  now: number,
  online: boolean,
  ignore?: string,
) {
  const dates = [...new Set(starts.map(dateOf))];
  check(
    dates.length <= 2 &&
      (dates.length === 1 || shift(dates[0], 1) === dates[1]),
  );
  const available = (
    await Promise.all(dates.map((d) => calendar(tx, d, p, now, online, ignore)))
  ).flat();
  const lines = available.filter((s) => starts.includes(s.start));
  check(
    lines.length === starts.length &&
      lines.every((s, i) => s.start === starts[i]),
  );
  return lines;
}
export function snapshot(lines: Slot[], p: Settings, expected: number) {
  const q = quote(lines, p);
  check(q && q.total === expected && q.end - q.start <= 1440 * minute);
  return {
    start: new Date(q.start),
    end: new Date(q.end),
    lines,
    total: q.total,
    advance: q.advance,
    policy: { percent: p.percent, advance: p.advance, terms: p.terms },
    month: dateOf(q.start).slice(0, 7),
  };
}
export function identity(
  guest: { name: string; phone: string; lang: string },
  source: string,
  now: number,
  p: Settings,
) {
  return {
    name: guest.name,
    phone: guest.phone,
    lang: guest.lang,
    ref: randomBytes(8).toString("hex").toUpperCase(),
    deadline: new Date(now + p.hold * minute),
    source,
  };
}
export async function reserve(
  data: unknown,
  client?: import("@prisma/client").PrismaClient,
) {
  const input = hold.parse(data);
  const fingerprint = hash(JSON.stringify(input)),
    key = hash("guest/" + input.key),
    secret = token(input.key);
  return locked(async (tx) => {
    const prior = await tx.audit.findUnique({ where: { key } });
    if (prior) {
      check(prior.fingerprint === fingerprint);
      const b = await tx.booking.findUniqueOrThrow({
        where: { id: prior.target },
      });
      check(b.digest === hash(secret));
      return { id: b.id, deadline: b.deadline, link: "/track/" + secret };
    }
    const p = await settings(tx),
      now = Date.now();
    check(p && p.accounts.length, "setup");
    const lines = await select(tx, p, input.starts, now, true);
    const price = snapshot(lines, p, input.expected);
    check(price.advance > 0);
    const b = await tx.booking.create({
      data: {
        ...identity(input, "online", now, p),
        ...price,
        status: "held",
        digest: hash(secret),
      },
    });
    await tx.audit.create({
      data: {
        key,
        fingerprint,
        target: b.id,
        actor: "guest",
        action: "reserve",
      },
    });
    return { id: b.id, deadline: b.deadline, link: "/track/" + secret };
  }, client);
}
export const live = (
  b: { status: string; deadline: Date },
  now = Date.now(),
) =>
  ["held", "correction"].includes(b.status) && +b.deadline <= now
    ? "expired"
    : b.status;
export const paid = (b: { allocations: { amount: number }[] }) =>
  b.allocations.reduce((n, a) => n + a.amount, 0);
export async function track(secret: string) {
  const { db } = await import("./db");
  check(/^[\w-]{43}$/.test(secret), "missing", 404);
  const b = await db.booking.findUnique({
    where: { digest: hash(secret) },
    include: { allocations: true },
  });
  check(b, "missing", 404);
  const { id, ref, start, end, total, advance, deadline, reason } = b;
  const p = await settings(db);
  return {
    id,
    ref,
    start: +start,
    end: +end,
    total,
    advance,
    deadline: +deadline,
    reason: ["correction", "cancelled", "rejected"].includes(b.status)
      ? reason
      : "",
    status: live(b),
    paid: paid(b),
    accounts: ["held", "correction"].includes(live(b))
      ? p?.accounts
      : undefined,
    contact: p?.contact,
  };
}
