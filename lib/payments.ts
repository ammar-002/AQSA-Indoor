export function paymentSummary(
  receipts: readonly { method: string; amount: number }[],
) {
  const methods = new Map<
    string,
    { method: string; gross: number; refunds: number }
  >();
  for (const { method, amount } of receipts) {
    const row = methods.get(method) ?? { method, gross: 0, refunds: 0 };
    if (amount > 0) row.gross += amount;
    else row.refunds -= amount;
    methods.set(method, row);
  }
  const breakdown = Array.from(methods.values()).sort(
    (a, b) => b.gross - a.gross || a.method.localeCompare(b.method),
  );
  return {
    breakdown,
    gross: breakdown.reduce((n, r) => n + r.gross, 0),
    refunds: breakdown.reduce((n, r) => n + r.refunds, 0),
  };
}
