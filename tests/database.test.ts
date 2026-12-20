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
  const original = await db.ground.findUniqueOrThrow({ where: { id: 1 } });
  t.after(async () => {
    await db.$transaction([
      db.allocation.deleteMany(),
      db.receipt.deleteMany(),
      db.proof.deleteMany(),
      db.booking.deleteMany(),
      db.series.deleteMany(),
      db.audit.deleteMany(),
      db.ground.update({
        where: { id: 1 },
        data: { settings: original.settings as object },
      }),
    ]);
    await db.$disconnect();
  });
  await db.ground.update({ where: { id: 1 }, data: { settings: p } });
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
  const results = await Promise.allSettled(requests.map(reserve));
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
  await reserve(guest());
  assert.equal(await db.booking.count(), 2);
});
