import test from "node:test";
import assert from "node:assert/strict";
import {
  slots,
  quote,
  midnight,
  validDate,
  minute,
  type Plan,
} from "../lib/calendar.ts";
const d = "2026-12-25",
  t = midnight(d),
  p: Plan = {
    base: 150000,
    length: 60,
    advance: 30,
    percent: true,
    window: 10,
    hold: 10,
    closed: [],
    rules: [
      { kind: "open", on: "5", start: 1260, end: 1590 },
      { kind: "rate", on: d, start: 1320, end: 1440, price: 200000 },
    ],
  };
const lines = slots(d, p, [], t);
test("Friday overrides, overnight and partial tail", () => {
  assert.equal(lines.length, 3);
  assert.deepEqual(quote(lines, p), {
    total: 550000,
    advance: 165000,
    start: t + 1260 * minute,
    end: t + 1440 * minute,
  });
  assert.equal(slots("2026-12-26", p, [], t).length, 2);
  assert.equal(
    quote(lines, { ...p, percent: false, advance: 50000 })?.advance,
    50000,
  );
  assert.equal(quote([lines[0], lines[2]], p), null);
});
test("expiry, review, touching boundaries and atomic conflict", () => {
  for (const [status, deadline, state] of [
    ["held", t, "available"],
    ["held", t + 1, "held"],
    ["review", t, "held"],
    ["block", 0, "closed"],
    ["confirmed", 0, "booked"],
  ] as const) {
    const result = slots(d, p, [{ ...lines[1], status, deadline }], t);
    assert.deepEqual(
      result.map((s) => s.state),
      ["available", state, "available"],
    );
    assert.equal(!!quote(result, p), state === "available");
  }
});
test("invalid dates, breaks, unpriced, closures and horizon", () => {
  assert.ok(!validDate("2026-02-29"));
  for (const plan of [
    { ...p, closed: [d] },
    { ...p, base: 0 },
    { ...p, window: 1 },
    {
      ...p,
      rules: [
        ...p.rules,
        { kind: "break" as const, on: d, start: 1260, end: 1270 },
      ],
    },
  ])
    assert.equal(slots(d, plan, [], t - 1)[0].state, "closed");
});
