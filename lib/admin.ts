import bcrypt from "bcryptjs";
import {
  calendar,
  busyPeriods,
  check,
  Failure,
  db,
  hash,
  locked,
  settings,
  token,
  type Tx,
} from "./db";
import { command, type Command, type Settings } from "./input";
import {
  dateOf,
  midnight,
  minute,
  day,
  shift,
  quote,
  customSlot,
} from "./calendar";
import { identity, live, paid, select, snapshot } from "./reserve";
export type Principal = { id: string; version: number };
export async function staff(tx: Tx, user: Principal) {
  const actor = await tx.staff.findFirst({
    where: { id: user.id, version: user.version, active: true },
    select: { id: true, owner: true, login: true },
  });
  check(actor, "login", 401);
  return actor;
}
async function exactSlot(
  tx: Tx,
  p: Settings,
  start: number,
  end: number,
  now: number,
) {
  const busy = await busyPeriods(tx, dateOf(start), 2);
  const line = customSlot(p, busy, start, end, now);
  check(line, "unavailableTime");
  return line;
}
export async function previewCustom(
  actor: Principal,
  start: number,
  end: number,
) {
  check((await staff(db, actor)).owner, "denied", 403);
  const plan = await settings(db);
  check(plan, "setup");
  const slot = await exactSlot(db, plan, start, end, Date.now());
  return { price: slot.price };
}

async function receipt(
  tx: Tx,
  method: string,
  parts: { bookingId: string; amount: number }[],
  reversal?: string,
) {
  const amount = parts.reduce((n, a) => n + a.amount, 0);
  check(amount && Math.abs(amount) <= 1000000000);
  return tx.receipt.create({
    data: { method, amount, reversal, allocations: { create: parts } },
  });
}
type Repeat = Extract<Command, { action: "series" | "previewSeries" }>;
async function repeat(tx: Tx, c: Repeat, p: Settings, now: number) {
  check(
    c.from >= dateOf(now) &&
      c.to >= c.from &&
      midnight(c.to) - midnight(c.from) < 366 * day,
  );
  const prior = c.series
    ? await tx.series.findUnique({ where: { id: c.series } })
    : null;
  if (c.series) {
    check(prior && prior.monthly === c.monthly);
    const visits = await tx.booking.findMany({
      where: {
        series: c.series,
        start: { gte: new Date(midnight(c.from)) },
        status: "confirmed",
      },
      include: { allocations: true },
    });
    check(
      visits.every((v) => +v.start > now && !paid(v)),
      "settle",
    );
    await tx.booking.updateMany({
      where: { id: { in: visits.map((v) => v.id) } },
      data: { status: "cancelled", reason: "Schedule revised", series: null },
    });
  }
  const rows: Array<
      ReturnType<typeof snapshot> &
        ReturnType<typeof identity> & { status: string }
    > = [],
    dates = [];
  let total = 0;
  for (let d = c.from; d <= c.to; d = shift(d, 1)) {
    if (c.exclude.includes(d) || !c.weekdays.includes(new Date(d).getUTCDay()))
      continue;
    const starts = Array.from(
      { length: c.count },
      (_, i) => midnight(d) + (c.time + p.length * i) * minute,
    );
    const lines = await select(tx, p, starts, now, false).catch((e) => {
      if (e instanceof Failure) return [];
      throw e;
    });
    const q = quote(lines, p);
    if (
      !q ||
      q.start <= now ||
      q.end - q.start > day ||
      (rows.length > 0 && +rows[rows.length - 1].end > q.start)
    ) {
      dates.push({ date: d, total: null });
      continue;
    }
    total += q.total;
    dates.push({ date: d, total: q.total });
    rows.push({
      ...identity(c, "series", now, p),
      ...snapshot(lines, p, q.total),
      status: "confirmed",
    });
  }
  if (c.action === "previewSeries") return { dates, total };
  check(rows.length && rows.length === dates.length && total === c.expected);
  const { key, action, expected, ...schedule } = c;
  const group = prior
    ? await tx.series.update({ where: { id: prior.id }, data: { schedule } })
    : await tx.series.create({ data: { schedule, monthly: c.monthly } });
  await tx.booking.createMany({
    data: rows.map((r) => ({ ...r, series: group.id })),
  });
  return { id: group.id };
}
export async function execute(user: Principal, data: unknown) {
  const c = command.parse(data);
  const key = hash(user.id + "/" + c.key);
  const fingerprint = hash(
    JSON.stringify(c.action === "staff" ? { ...c, password: "" } : c),
  );
  if (c.action === "staff") check((await staff(db, user)).owner, "denied", 403);
  const digest =
    c.action === "staff" ? await bcrypt.hash(c.password, 12) : null;
  const preview = c.action === "previewSeries";
  class Preview extends Error {
    constructor(public result: unknown) {
      super();
    }
  }
  return locked(async (tx) => {
    const actor = await staff(tx, user);
    if (
      [
        "custom",
        "refund",
        "reverse",
        "settings",
        "preview",
        "staff",
        "toggle",
      ].includes(c.action)
    )
      check(actor.owner, "denied", 403);
    const prior = await tx.audit.findUnique({ where: { key } });
    if (prior) {
      check(prior.fingerprint === fingerprint);
      return {
        id: prior.target,
        ...(c.action === "replace" ? { link: "/track/" + token(key) } : {}),
      };
    }
    const now = Date.now();
    async function save(id: string) {
      await tx.audit.create({
        data: {
          key,
          actor: actor.id,
          action: c.action,
          target: id,
          changes: {
            fields: Object.keys(
              c.action === "settings" ? c.settings : c,
            ).filter((k) => !["password", "key", "action", "id"].includes(k)),
            ...(c.action === "toggle" ? { active: c.active } : {}),
            ...(c.action === "custom"
              ? {
                  start: c.start,
                  end: c.end,
                  quoted: c.expected,
                  total: c.override ?? c.expected,
                }
              : {}),
            ...("reason" in c && c.reason ? { reason: c.reason } : {}),
            ...("amount" in c ? { amount: c.amount, method: c.method } : {}),
            ...("starts" in c ? { starts: c.starts, total: c.expected } : {}),
          },
          fingerprint,
        },
      });
      return { id };
    }
    if (c.action === "staff") {
      check(
        !(await tx.staff.findUnique({ where: { login: c.login } })),
        "invalid",
        400,
      );
      const row = await tx.staff.create({
        data: { login: c.login, password: digest!, owner: c.owner },
      });
      return save(row.id);
    }
    if (c.action === "toggle") {
      check(c.id !== actor.id);
      const result = await tx.staff.updateMany({
        where: { id: c.id, version: c.version, active: !c.active },
        data: { active: c.active, version: { increment: 1 } },
      });
      check(result.count === 1, "staleStaff");
      return save(c.id);
    }
    if (c.action === "settings" || c.action === "preview") {
      const reservations =
        c.action === "preview" && c.settings.closed.length
          ? await tx.booking.findMany({
              where: {
                end: { gt: new Date(now) },
                status: { in: ["review", "confirmed", "held", "correction"] },
              },
              select: {
                ref: true,
                start: true,
                end: true,
                status: true,
                deadline: true,
              },
            })
          : [];
      const conflicts = reservations
        .filter(
          (b) =>
            live(b) !== "expired" &&
            c.settings.closed.some(
              (d) => +b.start < midnight(d) + day && +b.end > midnight(d),
            ),
        )
        .map((b) => b.ref);
      if (c.action === "preview")
        return {
          slots: await calendar(tx, c.date, c.settings, now, false),
          conflicts,
        };
      await tx.ground.update({
        where: { id: 1 },
        data: { settings: c.settings },
      });
      return save("1");
    }
    const p = await settings(tx);
    check(p, "setup");
    if (c.action === "series" || preview) {
      const result = await repeat(tx, c, p, now);
      if ("dates" in result) throw new Preview(result);
      return save(result.id);
    }
    if (c.action === "reverse") {
      const r = await tx.receipt.findUnique({
        where: { id: c.id },
        include: { allocations: true },
      });
      check(
        r &&
          !r.reversal &&
          !(await tx.receipt.findUnique({ where: { reversal: c.id } })),
      );
      for (const a of r.allocations) {
        const balance = await tx.allocation.aggregate({
          where: { bookingId: a.bookingId },
          _sum: { amount: true },
        });
        check((balance._sum.amount ?? 0) >= a.amount, "settle");
      }
      await receipt(
        tx,
        r.method,
        r.allocations.map((a) => ({
          bookingId: a.bookingId,
          amount: -a.amount,
        })),
        r.id,
      );
      return save(r.id);
    }
    if (
      c.action === "walk" ||
      c.action === "block" ||
      c.action === "move" ||
      c.action === "custom"
    ) {
      const lines =
        c.action === "custom"
          ? [await exactSlot(tx, p, c.start, c.end, now)]
          : await select(
              tx,
              p,
              c.starts,
              now,
              false,
              c.action === "move" ? c.id : undefined,
            );
      let expected = c.expected;
      if (c.action === "custom" && c.override !== undefined) {
        check(lines[0].price === expected);
        check(c.reason, "priceReason", 400);
        expected = c.override;
        lines[0].price = expected;
      }
      const price = snapshot(lines, p, expected);
      check(+price.end > now);
      if (c.action === "move") {
        const b = await tx.booking.findUnique({ where: { id: c.id } });
        check(
          b?.status === "confirmed" && +b.start > now && +price.start > now,
        );
        await tx.booking.update({ where: { id: b.id }, data: price });
        return save(b.id);
      }
      const block = c.action === "block";
      if (!block)
        check(
          c.amount <= price.total &&
            (c.amount >= price.advance || (actor.owner && c.reason)),
          "advance",
        );
      const b = await tx.booking.create({
        data: {
          ...price,
          ...identity(
            block ? { name: "", phone: "", lang: "en" } : c,
            c.action,
            now,
            p,
          ),
          status: block ? "block" : "confirmed",
          reason: c.reason || "",
        },
      });
      if (!block && c.amount)
        await receipt(tx, c.method, [{ bookingId: b.id, amount: c.amount }]);
      return save(b.id);
    }
    check("id" in c);
    const b = await tx.booking.findUnique({
      where: { id: c.id },
      include: { allocations: true },
    });
    check(b);
    const status = live(b);
    const update = (status: string, reason = "", deadline = b.deadline) =>
      tx.booking.update({
        where: { id: b.id },
        data: { status, reason, deadline },
      });
    switch (c.action) {
      case "unblock":
        check(status === "block");
        await update("cancelled");
        break;
      case "replace":
        check(status !== "block");
        await tx.booking.update({
          where: { id: b.id },
          data: { digest: hash(token(key)), updated: b.updated },
        });
        return { ...(await save(b.id)), link: "/track/" + token(key) };
      case "completed":
      case "no-show":
        check(status === "confirmed" && +b.end <= now);
        await update(c.action);
        break;
      case "cancel":
        check(["confirmed", "held", "review", "correction"].includes(status));
        if (status === "review")
          await tx.proof.updateMany({
            where: { bookingId: b.id, state: "review" },
            data: { state: "cancelled", reviewer: actor.id, reason: c.reason },
          });
        await update("cancelled", c.reason);
        break;
      case "approve":
      case "correction":
      case "reject": {
        check(status === "review", "staleProof");
        const reason = "reason" in c ? c.reason : "";
        const changed = await tx.proof.updateMany({
          where: { id: c.proofId, bookingId: b.id, state: "review" },
          data: { state: c.action, reviewer: actor.id, reason },
        });
        check(changed.count === 1, "staleProof");
        if (c.action === "approve") {
          check(
            c.amount >= b.advance && c.amount <= b.total && c.method !== "Cash",
            "advance",
          );
          await receipt(tx, c.method, [{ bookingId: b.id, amount: c.amount }]);
          await update("confirmed");
        } else
          await update(
            c.action === "reject" ? "rejected" : "correction",
            reason,
            new Date(now + p.hold * minute),
          );
        break;
      }
      case "monthly": {
        check(
          b.series &&
            (await tx.series.findUnique({ where: { id: b.series } }))?.monthly,
        );
        const visits = await tx.booking.findMany({
          where: {
            series: b.series,
            month: b.month,
            status: { in: ["confirmed", "completed", "no-show"] },
          },
          include: { allocations: true },
          orderBy: { start: "asc" },
        });
        let left = c.amount;
        const parts = [];
        for (const v of visits) {
          const amount = Math.min(left, v.total - paid(v));
          if (amount > 0) {
            parts.push({ bookingId: v.id, amount });
            left -= amount;
          }
        }
        check(!left, "amount");
        await receipt(tx, c.method, parts);
        break;
      }
      case "refund":
      case "collect": {
        const refund = c.action === "refund";
        check(
          c.amount > 0 &&
            (refund
              ? c.amount <= paid(b)
              : ["confirmed", "completed", "no-show"].includes(status) &&
                c.amount <= b.total - paid(b)),
          "amount",
        );
        await receipt(tx, c.method, [
          { bookingId: b.id, amount: refund ? -c.amount : c.amount },
        ]);
        break;
      }
      default:
        check(false);
    }
    return save(b.id);
  }).catch((e) => {
    if (e instanceof Preview) return e.result;
    throw e;
  });
}
