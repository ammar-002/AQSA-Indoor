import { db, check, settings, calendar } from "./db";
import { staff, type Principal } from "./admin";
import { dayInput, method } from "./input";
import { dateOf, midnight, day, shift } from "./calendar";
import { live, paid } from "./reserve";
import { z } from "zod";
async function staffSlots(
  date: string,
  p: NonNullable<Awaited<ReturnType<typeof settings>>>,
  now: number,
  moving?: string,
) {
  const days = await Promise.all(
    [date, shift(date, 1)].map((d) => calendar(db, d, p, now, false, moving)),
  );
  const slots = days[0];
  for (const slot of days[1]) {
    if (slots.at(-1)?.end !== slot.start) break;
    slots.push(slot);
  }
  return slots.map((s) =>
    s.end <= now && s.state === "available" ? { ...s, state: "closed" } : s,
  );
}
export async function dashboard(user: Principal, params: URLSearchParams) {
  const actor = await staff(db, user);
  const moving = z
    .cuid()
    .optional()
    .parse(params.get("moving") ?? undefined);
  const { view, date, search, status, monthly, payment, page } = z
    .object({
      view: z.enum(["today", "calendar", "bookings", "reports", "settings"]),
      date: dayInput,
      search: z.string().trim().max(100).default(""),
      status: z.string().max(15).default(""),
      monthly: z.enum(["yes", "no"]).optional(),
      payment: method.optional(),
      page: z.coerce.number().int().min(0).max(10000).default(0),
    })
    .parse(Object.fromEntries(params));
  const now = Date.now(),
    p = await settings();
  const base = {
    actor,
    missing: !p
      ? ("setup" as const)
      : !p.rules.some((rule) => rule.kind === "open")
        ? ("hours" as const)
        : !p.base && !p.rules.some((rule) => rule.kind === "rate" && rule.price)
          ? ("pricing" as const)
          : !p.accounts.length
            ? ("payments" as const)
            : null,
    plan: p
      ? { length: p.length, advance: p.advance, percent: p.percent }
      : null,
  };
  if (view === "settings") {
    check(actor.owner, "denied", 403);
    return {
      ...base,
      settings: p ?? null,
      staff: await db.staff.findMany({
        select: { id: true, login: true, active: true, owner: true },
      }),
    };
  }
  const from = midnight(monthly === "yes" ? date.slice(0, 7) + "-01" : date);
  const to =
    monthly === "yes"
      ? midnight(dateOf(from + 32 * day).slice(0, 7) + "-01")
      : from + day;
  const range = { gte: new Date(from), lt: new Date(to) };
  if (view === "reports") {
    check(actor.owner, "denied", 403);
    const [receipts, visits] = await Promise.all([
      db.receipt.findMany({
        where: { received: range, method: payment },
        orderBy: { received: "desc" },
        include: {
          allocations: {
            select: { amount: true, booking: { select: { ref: true } } },
          },
        },
      }),
      db.booking.findMany({
        where: {
          start: range,
          status: { in: ["confirmed", "completed", "no-show", "cancelled"] },
        },
        select: {
          status: true,
          total: true,
          allocations: { select: { amount: true } },
        },
      }),
    ]);
    const gross = receipts.reduce((n, r) => n + Math.max(0, r.amount), 0),
      refunds = receipts.reduce((n, r) => n - Math.min(0, r.amount), 0);
    const totals = visits.reduce(
      (a, b) => {
        const value = b.status === "cancelled" ? 0 : b.total;
        a.value += value;
        a.outstanding += Math.max(0, value - paid(b));
        a.credit += Math.max(0, paid(b) - value);
        return a;
      },
      {
        gross,
        refunds,
        net: gross - refunds,
        value: 0,
        outstanding: 0,
        credit: 0,
      },
    );
    return { ...base, totals, receipts };
  }
  const all = view === "bookings" && (search || params.get("all") === "yes");
  const focus = z
    .enum(["all", "review", "confirmed", "due"])
    .parse(params.get("focus") || "all");
  const window = { start: { lt: range.lt }, end: { gt: range.gte } };
  const [visits, reviews] =
    view === "today"
      ? await Promise.all([
          db.booking.findMany({
            where: {
              ...window,
              status: { in: ["confirmed", "completed", "no-show"] },
            },
            select: {
              id: true,
              name: true,
              status: true,
              start: true,
              end: true,
              total: true,
              allocations: { select: { amount: true } },
            },
            orderBy: { start: "asc" },
          }),
          db.booking.count({ where: { status: "review" } }),
        ])
      : ([[], 0] as const);
  const confirmed = visits.filter((v) => v.status === "confirmed");
  const next = confirmed.find((v) => +v.start > now);
  const due = visits.filter((v) => paid(v) < v.total);
  const overview =
    view === "today"
      ? {
          reviews,
          confirmed: confirmed.length,
          due: due.length,
          next: next
            ? {
                name: next.name,
                start: +next.start,
                end: +next.end,
                due: Math.max(0, next.total - paid(next)),
              }
            : null,
        }
      : null;
  const todayFilters = {
    all: {
      OR: [
        { status: "review" },
        {
          ...window,
          status: { in: ["confirmed", "completed", "no-show", "block"] },
        },
        {
          ...window,
          status: { in: ["held", "correction"] },
          deadline: { gt: new Date(now) },
        },
      ],
    },
    review: { status: "review" },
    confirmed: { id: { in: confirmed.map((v) => v.id) } },
    due: { id: { in: due.map((v) => v.id) } },
  };
  const rows = await db.booking.findMany({
    where: {
      ...(all ? {} : view === "today" ? todayFilters[focus] : window),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { phone: { contains: search.replace(/^0/, "+92") } },
              { ref: { startsWith: search } },
            ],
          }
        : {}),
      ...(status === "expired"
        ? {
            status: { in: ["held", "correction"] },
            deadline: { lte: new Date(now) },
          }
        : status
          ? {
              status,
              ...(["held", "correction"].includes(status)
                ? { deadline: { gt: new Date(now) } }
                : {}),
            }
          : {}),
    },
    include: {
      allocations: { select: { amount: true } },
      proofs: { orderBy: { created: "desc" }, take: 1, select: { id: true } },
    },
    orderBy: { start: all ? "desc" : "asc" },
    take: 101,
    skip: page * 100,
  });
  const bookings = rows
    .slice(0, 100)
    .map(({ digest, allocations, policy, lines, proofs, ...b }) => ({
      ...b,
      start: +b.start,
      end: +b.end,
      updated: +b.updated,
      status: live(b),
      paid: paid({ allocations }),
      proof: proofs[0]?.id,
    }));
  const groups = await db.series.findMany({
    where: {
      id: {
        in: [...new Set(bookings.flatMap((b) => (b.series ? [b.series] : [])))],
      },
    },
  });
  return {
    ...base,
    bookings,
    overview,
    groups,
    more: rows.length > 100,
    slots: p ? await staffSlots(date, p, now, moving) : [],
  };
}
