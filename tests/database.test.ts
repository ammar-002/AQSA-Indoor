import { PrismaClient } from "@prisma/client";
import { schedule, venue } from "../lib/public";
import { execute, staff, previewCustom } from "../lib/admin";
import { changePassword } from "../lib/account";
import bcrypt from "bcryptjs";
import { limited } from "../lib/db";
import { dashboard } from "../lib/dashboard";
import { attach, proofFile } from "../lib/proofs";
import sharp from "sharp";
import { unlink } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db, locked, token } from "../lib/db";
import { reserve, track } from "../lib/reserve";
import { dateOf, shift, midnight, minute } from "../lib/calendar";
const p = {
  base: 150000,
  advance: 30,
  percent: true,
  hold: 10,
  window: 7,
  length: 60,
  closed: [],
  rules: [{ on: "*", kind: "open", start: 600, end: 1200 }],
  accounts: [{ method: "Bank", title: "Test", number: "Test" }],
  contact: "03001234567",
  terms: { en: "Test", ur: "ٹیسٹ" },
  gallery: [],
};
test("MySQL reservation lifecycle", async (t) => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(
    url.hostname === "127.0.0.1" &&
      url.pathname === "/indoor_test" &&
      process.env.RUN_DB_TESTS === "yes",
  );
  assert.equal(
    await db.booking.count(),
    0,
    "Use an empty isolated test database",
  );
  for (const model of [db.staff, db.series, db.audit, db.receipt] as const)
    assert.equal(await (model.count as () => Promise<number>)(), 0);
  const original = await db.ground.findUniqueOrThrow({ where: { id: 1 } });
  t.after(async () => {
    await db.$transaction([
      db.allocation.deleteMany(),
      db.receipt.deleteMany(),
      db.proof.deleteMany(),
      db.booking.deleteMany(),
      db.series.deleteMany(),
      db.audit.deleteMany(),
      db.staff.deleteMany(),
      db.ground.update({
        where: { id: 1 },
        data: { settings: original.settings as object },
      }),
    ]);
    await db.$disconnect();
  });
  for (const incomplete of [{ rules: [] }, { accounts: [] }, { base: 0 }]) {
    await db.ground.update({
      where: { id: 1 },
      data: { settings: { ...p, ...incomplete } },
    });
    assert.equal((await venue())?.enabled, false);
    assert.deepEqual(await schedule(dateOf(Date.now()), true), {
      slots: [],
      next: null,
    });
  }
  await db.ground.update({ where: { id: 1 }, data: { settings: p } });
  const publicVenue = await venue();
  assert.equal(publicVenue?.enabled, true);
  assert.equal(publicVenue.hold, p.hold);
  assert.equal("accounts" in publicVenue, false);
  const start = midnight(shift(dateOf(Date.now()), 1)) + 600 * minute;
  const guest = () => ({
    starts: [start + 60 * minute],
    key: randomUUID(),
    name: "Test",
    phone: "03001234567",
    lang: "en",
    expected: p.base,
  });
  const requests = [guest(), guest()];
  const independent = new PrismaClient();
  t.after(() => independent.$disconnect());
  await independent.$connect();
  const results = await Promise.allSettled([
    reserve(requests[0], db),
    reserve(requests[1], independent),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const winner = requests[results.findIndex((r) => r.status === "fulfilled")];
  const b = await reserve(winner);
  assert.equal((await track(token(winner.key))).status, "held");
  await assert.rejects(track(b.id));
  await assert.rejects(
    reserve({
      ...guest(),
      starts: [start, start + 60 * minute, start + 120 * minute],
      expected: 3 * p.base,
    }),
  );
  await assert.rejects(reserve({ ...guest(), starts: [start], expected: 1 }));
  assert.equal(await db.booking.count(), 1);
  await locked((tx) =>
    tx.booking.update({ where: { id: b.id }, data: { deadline: new Date(0) } }),
  );
  assert.equal((await track(token(winner.key))).status, "expired");
  const second = guest(),
    current = await reserve(second);
  assert.equal(await db.booking.count(), 2);
  const owner = await db.staff.create({
    data: { login: "owner", password: randomUUID(), owner: true },
  });
  const manager = await db.staff.create({
    data: { login: "manager", password: randomUUID() },
  });
  const act = (action: string, body: object = {}, actor = manager) =>
    execute(
      { id: actor.id, version: 1 },
      { key: randomUUID(), action, id: current.id, ...body },
    );
  await assert.rejects(act("refund", { amount: 1, method: "Bank" }));
  const file = await sharp({
    create: { width: 20, height: 20, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const request = (bytes: Buffer) =>
    new Request("http://localhost", {
      method: "POST",
      body: new Uint8Array(bytes),
    });
  await assert.rejects(attach(b.id, token(winner.key), request(file)));
  await assert.rejects(
    attach(current.id, token(second.key), request(Buffer.from("bad"))),
  );
  const upload = () => attach(current.id, token(second.key), request(file));
  await upload();
  await db.booking.update({
    where: { id: current.id },
    data: { deadline: new Date(0) },
  });
  await assert.rejects(reserve(guest()));
  assert.equal(await db.receipt.count(), 0);
  const originalProof = await db.proof.findFirstOrThrow({
    where: { bookingId: current.id, state: "review" },
  });
  await act("correction", { proofId: originalProof.id, reason: "Unreadable" });
  await upload();
  const proofs = await db.proof.findMany();
  for (const proof of proofs) {
    assert.equal(
      (await sharp(await proofFile(proof.id)).metadata()).format,
      "webp",
    );
    await unlink(join(process.env.PROOF_DIR!, proof.id + ".webp"));
  }
  const proofId = proofs.find((p) => p.state === "review")!.id;
  const pay = { proofId, key: randomUUID(), amount: 45000, method: "Bank" };
  await assert.rejects(
    act("approve", { ...pay, proofId: originalProof.id }),
    /staleProof/,
  );
  await assert.rejects(act("approve", { ...pay, amount: 100 }));
  assert.equal(
    (await db.proof.findUniqueOrThrow({ where: { id: proofId } })).state,
    "review",
  );
  const attempts = [pay, { ...pay, key: randomUUID() }];
  const approvals = await Promise.allSettled(
    attempts.map((p) => act("approve", p)),
  );
  assert.equal(approvals.filter((r) => r.status === "fulfilled").length, 1);
  await act(
    "approve",
    attempts[approvals.findIndex((r) => r.status === "fulfilled")],
  );
  assert.equal(await db.receipt.count(), 1);
  const cash = { key: randomUUID(), amount: 105000, method: "Cash" };
  await Promise.all([act("collect", cash), act("collect", cash)]);
  assert.equal((await track(token(second.key))).paid, p.base);
  await assert.rejects(act("collect", { ...cash, key: randomUUID() }));
  const admin = { id: manager.id, version: 1 };
  async function activity(focus: string) {
    const result = await dashboard(
      admin,
      new URLSearchParams({ date: dateOf(start), view: "today", focus }),
    );
    assert.ok("bookings" in result && result.overview);
    assert.ok(!("totals" in result));
    return result;
  }
  assert.equal((await activity("due")).bookings.length, 0);
  await assert.rejects(activity("invalid"));
  await assert.rejects(
    dashboard(
      admin,
      new URLSearchParams({ view: "reports", date: dateOf(start) }),
    ),
  );
  const walk = {
    ...guest(),
    starts: [start],
    action: "walk",
    amount: 45000,
    method: "Cash",
  };
  await execute(admin, walk);
  const outstanding = await activity("due");
  assert.equal(outstanding.bookings.length, 1);
  assert.equal(outstanding.overview?.next?.start, start);
  assert.equal(outstanding.overview?.next?.due, 105000);
  assert.equal((await activity("confirmed")).bookings.length, 2);
  await assert.rejects(act("move", { starts: [start], expected: p.base }));
  assert.equal((await track(token(second.key))).start, start + 60 * minute);
  await execute(admin, {
    action: "block",
    key: randomUUID(),
    starts: [start + 120 * minute],
    expected: p.base,
    reason: "Maintenance",
  });
  await assert.rejects(reserve({ ...guest(), starts: [start + 120 * minute] }));
  const from = dateOf(start);
  const series = {
    key: randomUUID(),
    action: "series",
    name: "Test",
    phone: p.contact,
    lang: "en",
    from,
    to: shift(from, 3),
    time: 900,
    count: 1,
    exclude: [],
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    monthly: true,
    expected: 4 * p.base,
  };
  await execute(admin, series);
  const visits = await db.booking.findMany({
    where: { source: "series" },
    orderBy: { start: "asc" },
  });
  assert.equal(visits.length, 4);
  const month = visits.filter((v) => v.month === visits[0].month);
  await act("monthly", {
    id: visits[0].id,
    amount: p.base * month.length,
    method: "Cash",
  });
  assert.equal(await db.receipt.count(), 4);
  await act("cancel", { id: visits[0].id, reason: "Test" });
  assert.equal(await db.receipt.count(), 4);
  await act(
    "refund",
    { id: visits[0].id, method: "Cash", amount: p.base },
    owner,
  );
  assert.equal(await db.receipt.count(), 5);
  const boss = { id: owner.id, version: 1 };
  const refund = await db.receipt.findFirstOrThrow({
    where: { amount: { lt: 0 } },
  });
  await act("reverse", { id: refund.id, reason: "Wrong entry" }, owner);
  await assert.rejects(
    act("reverse", { id: refund.id, reason: "Repeated" }, owner),
  );
  const audit = await db.audit.findFirstOrThrow({
    where: { action: "reverse" },
  });
  assert.equal((audit.changes as { reason: string }).reason, "Wrong entry");
  const report = await dashboard(
    boss,
    new URLSearchParams({ date: dateOf(Date.now()), view: "reports" }),
  );
  assert.ok("totals" in report);
  assert.equal(report.totals.net, p.base * (1 + month.length) + 45000);
  const preview = (await execute(admin, {
    ...series,
    key: randomUUID(),
    action: "previewSeries",
  })) as { dates: { total: number | null }[] };
  assert.ok(preview.dates.some((d) => d.total === null));
  await assert.rejects(execute(admin, { ...series, key: randomUUID() }));
  const moveStart = start + 180 * minute;
  await act("move", { starts: [moveStart], expected: p.base });
  assert.equal((await track(token(second.key))).start, moveStart);
  const replacement = (await act("replace")) as { link: string };
  await assert.rejects(track(token(second.key)));
  assert.equal((await track(replacement.link.split("/").pop()!)).paid, p.base);
  const block = await db.booking.findFirstOrThrow({
    where: { status: "block" },
  });
  await act("unblock", { id: block.id });
  const rejected = guest();
  const rejectHold = await reserve(rejected);
  await attach(rejectHold.id, token(rejected.key), request(file));
  const queue = await activity("review");
  assert.equal(queue.overview?.reviews, 1);
  assert.deepEqual(
    queue.bookings.map((row) => row.id),
    [rejectHold.id],
  );
  const rejectedProof = await db.proof.findFirstOrThrow({
    where: { bookingId: rejectHold.id },
  });
  await act("reject", {
    id: rejectHold.id,
    proofId: rejectedProof.id,
    reason: "Invalid receipt",
  });
  assert.equal((await track(token(rejected.key))).status, "rejected");
  await unlink(join(process.env.PROOF_DIR!, rejectedProof.id + ".webp"));
  const waived = {
    ...walk,
    key: randomUUID(),
    starts: rejected.starts,
    amount: 0,
    reason: "Approved exception",
  };
  await assert.rejects(execute(admin, waived));
  const waiver = (await execute(boss, waived)) as { id: string };
  const privateLink = (await act("replace", { id: waiver.id })) as {
    link: string;
  };
  assert.equal((await track(privateLink.link.split("/").pop()!)).reason, "");
  await assert.rejects(act("completed", { id: waiver.id }));
  const visitors = await db.booking.findMany({ where: { source: "walk" } });
  for (const [i, visitor] of visitors.entries()) {
    await db.booking.update({
      where: { id: visitor.id },
      data: {
        start: new Date(Date.now() - 7200000),
        end: new Date(Date.now() - 3600000),
      },
    });
    const status = i ? "no-show" : "completed";
    await act(status, { id: visitor.id });
    await assert.rejects(act(status, { id: visitor.id }));
  }
  const newLogin = {
    action: "staff",
    login: "newuser",
    password: randomUUID(),
    owner: false,
    key: randomUUID(),
  };
  await assert.rejects(execute(admin, newLogin));
  await execute(boss, newLogin);
  const newStaff = await db.staff.findUniqueOrThrow({
    where: { login: "newuser" },
  });
  assert.notEqual(newStaff.password, newLogin.password);
  const principal = { id: newStaff.id, version: newStaff.version };
  const credentials = {
    currentPassword: newLogin.password,
    newPassword: randomUUID(),
  };
  const change = (overrides: Record<string, string>) =>
    changePassword(principal, { ...credentials, ...overrides });
  await assert.rejects(change({ id: owner.id }));
  await assert.rejects(change({ newPassword: "短".repeat(25) }));
  await assert.rejects(
    change({ newPassword: " ".repeat(12) }),
    /passwordLength/,
  );
  await assert.rejects(
    change({ newPassword: newLogin.password }),
    /samePassword/,
  );
  await assert.rejects(
    change({ currentPassword: randomUUID() }),
    /wrongPassword/,
  );
  const choices = [credentials.newPassword, randomUUID()];
  const changes = await Promise.allSettled(
    choices.map((newPassword) => change({ newPassword })),
  );
  assert.equal(changes.filter((r) => r.status === "fulfilled").length, 1);
  const updated = await db.staff.findUniqueOrThrow({
    where: { id: newStaff.id },
  });
  assert.equal(updated.version, newStaff.version + 1);
  assert.ok(
    await bcrypt.compare(
      choices[changes.findIndex((r) => r.status === "fulfilled")],
      updated.password,
    ),
  );
  assert.equal(
    await bcrypt.compare(newLogin.password, updated.password),
    false,
  );
  await assert.rejects(staff(db, principal), /login/);
  await assert.rejects(change({}), /login/);
  const events = await db.audit.findMany({
    where: { actor: newStaff.id, action: "passwordChanged" },
  });
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].changes, { sessionsRevoked: true });
  const subject = randomUUID();
  await Promise.all([limited(subject, 2), limited(subject, 2)]);
  await assert.rejects(limited(subject, 2), /slow/);
  const closing = {
    action: "settings",
    settings: { ...p, closed: [from], base: p.base + 100 },
    date: from,
    key: randomUUID(),
  };
  await assert.rejects(execute(admin, closing));
  const proposed = (await execute(boss, { ...closing, action: "preview" })) as {
    conflicts: string[];
  };
  assert.ok(proposed.conflicts.length);
  await execute(boss, closing);
  assert.equal((await schedule(from, true)).next, shift(from, 1));
  assert.equal(
    (await db.booking.findUniqueOrThrow({ where: { id: current.id } })).total,
    p.base,
  );
  const exactStart = midnight(shift(dateOf(start), 3)) + 640 * minute;
  const exactEnd = exactStart + 60 * minute;
  await assert.rejects(previewCustom(admin, exactStart, exactEnd), /denied/);
  const { price: calculated } = await previewCustom(boss, exactStart, exactEnd);
  const custom = {
    ...guest(),
    action: "custom",
    start: exactStart,
    end: exactEnd,
    expected: calculated,
    method: "Cash",
    amount: 50000,
    override: 120000,
    reason: "Owner discount",
  };
  const { starts: unused, ...requestTime } = custom;
  await assert.rejects(execute(admin, requestTime), /denied/);
  await assert.rejects(reserve(requestTime));
  await assert.rejects(
    execute(boss, { ...requestTime, reason: undefined }),
    /priceReason/,
  );
  await assert.rejects(
    execute(boss, { ...requestTime, expected: calculated + 1 }),
    /conflict/,
  );
  await assert.rejects(
    execute(boss, { ...requestTime, amount: 120001 }),
    /advance/,
  );
  const booked = await execute(boss, requestTime);
  assert.deepEqual(await execute(boss, requestTime), booked);
  const saved = await db.booking.findFirstOrThrow({
    where: { start: new Date(exactStart) },
  });
  assert.equal(+saved.end, exactEnd);
  assert.equal(saved.total, 120000);
  assert.equal(saved.advance, 36000);
  await assert.rejects(
    previewCustom(boss, exactStart, exactEnd),
    /unavailableTime/,
  );
  await assert.rejects(
    reserve({
      ...guest(),
      starts: [exactStart - 40 * minute],
      expected: calculated,
    }),
  );
  const adjacent = {
    ...requestTime,
    start: exactEnd,
    end: exactEnd + 60 * minute,
    override: undefined,
    amount: calculated,
  };
  const concurrent = await Promise.allSettled([
    execute(boss, { ...adjacent, key: randomUUID() }),
    execute(boss, { ...adjacent, key: randomUUID() }),
  ]);
  assert.equal(concurrent.filter((r) => r.status === "fulfilled").length, 1);
  const disable = { id: manager.id, version: manager.version, active: false };
  await assert.rejects(act("toggle", disable), /denied/);
  await assert.rejects(act("toggle", { ...disable, id: owner.id }, owner));
  const toggles = await Promise.allSettled([
    act("toggle", disable, owner),
    act("toggle", disable, owner),
  ]);
  assert.equal(toggles.filter((r) => r.status === "fulfilled").length, 1);
  await assert.rejects(
    staff(db, { ...admin, version: manager.version + 1 }),
    /login/,
  );
  await assert.rejects(act("replace"));
  await act(
    "toggle",
    { id: manager.id, version: manager.version + 1, active: true },
    owner,
  );
  await assert.rejects(act("toggle", disable, owner), /staleStaff/);
  await staff(db, { ...admin, version: manager.version + 2 });
  await assert.rejects(act("replace"));
});
