import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { phone, password, command, hold, dayInput, config } from "../lib/input";
import { quote, slots, midnight, minute, type Plan } from "../lib/calendar";
test("normalize Pakistani mobile numbers and reject invalid data", () => {
  for (const s of ["03001234567", "0300 1234567", "+92-300-1234567"])
    assert.equal(phone.parse(s), "+923001234567");
  for (const s of [
    "+92300123456",
    "030012345678",
    "00923001234567",
    "0300123456x",
    "",
    null,
  ])
    assert.ok(!phone.safeParse(s).success);
  for (const d of [
    "2025-02-29",
    "2027-13-10",
    "2027-11-31",
    "2026-1-2",
    "yesterday",
  ])
    assert.ok(!dayInput.safeParse(d).success);
  assert.ok(dayInput.safeParse("2028-02-29").success);
});
test("reject authority fields, missing reasons, unsafe amounts and bcrypt truncation", () => {
  const valid = {
    key: randomUUID(),
    name: "نیا نام",
    phone: "03001234567",
    lang: "ur",
    starts: [Date.now()],
    expected: 100,
  };
  assert.ok(hold.safeParse(valid).success);
  for (const patch of [
    { owner: true },
    { status: "confirmed" },
    { starts: [] },
    { expected: 1.2 },
    { expected: -1 },
    { lang: "xx" },
    { name: " " },
    { key: "bad" },
  ])
    assert.ok(!hold.safeParse({ ...valid, ...patch }).success);
  assert.ok(
    !command.safeParse({
      key: randomUUID(),
      action: "correction",
      id: "ck12345678901234567890123",
      reason: " ",
    }).success,
  );
  assert.ok(!password.safeParse("short").success);
  assert.ok(!password.safeParse("ا".repeat(37)).success);
});
const date = "2028-02-29",
  start = midnight(date);
const plan: Plan = {
  rules: [
    { on: "*", start: 540, end: 900, kind: "open" },
    { on: date, start: 600, end: 720, kind: "open" },
  ],
  base: 101,
  advance: 50,
  percent: true,
  window: 7,
  length: 60,
  hold: 5,
  closed: [],
};
test("specific opening replaces weekly rule, rounding once and capping fixed advance", () => {
  const lines = slots(date, plan, [], start);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].start, start + 600 * minute);
  assert.equal(quote(lines, plan)?.advance, 101);
  assert.equal(quote(lines.slice(0, 1), plan)?.advance, 51);
  assert.equal(quote(lines, { percent: false, advance: 500 })?.advance, 202);
  assert.equal(slots(date, plan, [], lines[0].start)[0].state, "closed");
  assert.equal(
    slots(date, plan, [], lines[0].start, false)[0].state,
    "available",
  );
});
test("validate venue URLs, interval bounds and percentage caps", () => {
  const venue = {
    ...plan,
    terms: { en: "Terms", ur: "شرائط" },
    contact: "03001234567",
    accounts: [],
    gallery: [],
  };
  assert.ok(config.safeParse(venue).success);
  for (const patch of [
    { map: "javascript:alert(1)" },
    { gallery: ["data:text/plain,test"] },
    { advance: 101 },
    { hold: 0 },
    { length: 0 },
    { rules: [{ on: "*", start: 60, end: 60, kind: "break" }] },
  ])
    assert.ok(!config.safeParse({ ...venue, ...patch }).success);
});
