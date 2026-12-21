import test from "node:test";
import assert from "node:assert/strict";
import {
  customSlot,
  midnight,
  minute,
  slots,
  type Plan,
} from "../lib/calendar";
const date = "2028-06-03";
const at = (m: number) => midnight(date) + minute * m;
const p: Plan = {
  length: 60,
  base: 200000,
  percent: true,
  advance: 30,
  window: 10,
  hold: 10,
  closed: [],
  rules: [{ kind: "open", on: "*", start: 240, end: 600 }],
};
const busy = { start: at(340), end: at(400), status: "confirmed", deadline: 0 };
test("05:40–06:40 takes exactly one hour, adjacent times remain free", () => {
  const select = (start: number, end: number) =>
    customSlot(p, [busy], at(start), at(end), at(0));
  assert.equal(select(280, 340)?.price, p.base);
  assert.equal(select(400, 460)?.price, p.base);
  assert.equal(select(399, 459), null);
  assert.equal(select(281, 341), null);
  assert.equal(select(240, 480), null);
  assert.deepEqual(
    slots(date, p, [busy], at(0)).map((s) => s.state),
    ["available", "booked", "booked", "available", "available", "available"],
  );
});
test("Price follows rate boundaries and slot duration, rounded once", () => {
  const plan = {
    ...p,
    rules: [
      ...p.rules,
      { kind: "rate" as const, on: date, start: 360, end: 480, price: 300000 },
    ],
  };
  assert.equal(customSlot(plan, [], at(340), at(400), at(0))?.price, 266667);
  assert.equal(
    customSlot({ ...p, length: 30 }, [], at(340), at(400), at(0))?.price,
    400000,
  );
});
test("Reject gaps, breaks, closed dates, past, sub-minute and invalid times", () => {
  for (const plan of [
    { ...p, closed: [date] },
    {
      ...p,
      rules: [
        ...p.rules,
        { kind: "break" as const, on: "*", start: 350, end: 351 },
      ],
    },
    {
      ...p,
      rules: [
        ...p.rules,
        { kind: "open" as const, on: date, start: 360, end: 600 },
      ],
    },
  ])
    assert.equal(customSlot(plan, [], at(340), at(400), at(0)), null);
  for (const [s, e] of [
    [339, 339],
    [340, 310],
    [230, 260],
    [340, 340.5],
    [340, 2000],
    [240, 300],
  ])
    assert.equal(customSlot(p, [], at(s), at(e), at(300)), null);
});
test("Overnight opening respects next day's closure and active holds", () => {
  const overnight: Plan = {
    ...p,
    rules: [{ kind: "open", on: date, start: 1320, end: 1530 }],
  };
  const hold = { ...busy, status: "held", start: at(1440), end: at(1500) };
  assert.ok(customSlot(overnight, [hold], at(1420), at(1480), at(0)));
  assert.equal(
    customSlot(
      overnight,
      [{ ...hold, deadline: at(60) }],
      at(1420),
      at(1480),
      at(0),
    ),
    null,
  );
  assert.equal(
    customSlot(
      { ...overnight, closed: ["2028-06-04"] },
      [],
      at(1420),
      at(1480),
      at(0),
    ),
    null,
  );
});
