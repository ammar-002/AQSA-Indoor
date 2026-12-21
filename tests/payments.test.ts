import test from "node:test";
import assert from "node:assert/strict";
import { paymentSummary } from "../lib/payments";

test("Empty reports have no bars", () => {
  assert.deepEqual(paymentSummary([]), { breakdown: [], gross: 0, refunds: 0 });
});
test("Positive receipts stay separate from reversals and refunds, including refund-only methods", () => {
  assert.deepEqual(
    paymentSummary([
      { method: "Bank", amount: -500 },
      { method: "Cash", amount: 125 },
      { method: "Cash", amount: -30 },
      { method: "Cash", amount: 200 },
    ]),
    {
      gross: 325,
      refunds: 530,
      breakdown: [
        { method: "Cash", gross: 325, refunds: 30 },
        { method: "Bank", gross: 0, refunds: 500 },
      ],
    },
  );
});
