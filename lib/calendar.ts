export const minute = 60000,
  day = 1440 * minute;
export const dateOf = (t: number) =>
  new Date(t + 300 * minute).toISOString().slice(0, 10);
export const midnight = (d: string) => Date.parse(d + "T00:00:00+05:00");
export const shift = (d: string, n: number) => dateOf(midnight(d) + n * day);
export function validDate(d: string) {
  return (
    /^20\d\d-\d\d-\d\d$/.test(d) &&
    Number.isFinite(midnight(d)) &&
    shift(d, 0) === d
  );
}
export type Period = { start: number; end: number };
export const overlaps = (a: Period, b: Period) =>
  a.start < b.end && a.end > b.start;
export type Rule = Period & {
  on: string;
  kind: "open" | "break" | "rate";
  price?: number;
};
export type Plan = {
  rules: Rule[];
  closed: string[];
  length: number;
  base: number;
  window: number;
  hold: number;
  advance: number;
  percent: boolean;
};
export type Slot = Period & { price: number; state: string };
type Busy = Period & { status: string; deadline: number };
function rules(p: Plan, date: string) {
  const weekday = new Date(date).getUTCDay();
  return p.rules
    .filter((r) =>
      [
        date,
        String(weekday),
        "*",
        ...([0, 6].includes(weekday) ? ["weekend"] : []),
      ].includes(r.on),
    )
    .map((r) => ({
      ...r,
      start: midnight(date) + r.start * minute,
      end: midnight(date) + r.end * minute,
    }));
}

function openingsFor(p: Plan, date: string) {
  const openings = rules(p, date).filter((r) => r.kind === "open");
  const special = openings.some((r) => r.on === date);
  return openings.filter((r) => !special || r.on === date);
}
function rateAt(all: Rule[], start: number, base: number) {
  return (
    all.find(
      (r) =>
        r.kind === "rate" &&
        r.on.length === 10 &&
        r.start <= start &&
        start < r.end,
    )?.price ??
    all.find((r) => r.kind === "rate" && r.start <= start && start < r.end)
      ?.price ??
    base
  );
}
function occupied(busy: Busy[], interval: Period, now: number) {
  return busy.find(
    (b) =>
      overlaps(b, interval) &&
      (!["held", "correction"].includes(b.status) || b.deadline > now),
  );
}

// Split only at schedule boundaries and round once, in paisa.
export function customSlot(
  p: Plan,
  busy: Busy[],
  start: number,
  end: number,
  now: number,
): Slot | null {
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start % minute ||
    end % minute ||
    end <= start ||
    end - start > day ||
    end <= now ||
    occupied(busy, { start, end }, now)
  )
    return null;
  const d = dateOf(start);
  const dates = [shift(d, -1), d, shift(d, 1)];
  const all = dates
    .flatMap((date) => rules(p, date))
    .filter((r) => overlaps(r, { start, end }));
  if (
    p.closed.includes(d) ||
    p.closed.includes(dateOf(end - 1)) ||
    all.some((r) => r.kind === "break")
  )
    return null;
  const openings = dates.flatMap((date) =>
    p.closed.includes(date) ? [] : openingsFor(p, date),
  );
  const points = [
    ...new Set([
      start,
      end,
      ...all
        .flatMap((r) => [r.start, r.end])
        .filter((t) => t > start && t < end),
    ]),
  ].sort((a, b) => a - b);
  let cost = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    if (!openings.some((o) => o.start <= a && b <= o.end)) return null;
    const rate = rateAt(all, a, p.base);
    if (!rate) return null;
    cost += rate * ((b - a) / minute);
  }
  const price = Math.round(cost / p.length);
  return price > 0 && price <= 1000000000
    ? { start, end, price, state: "available" }
    : null;
}

export function slots(
  d: string,
  p: Plan,
  busy: Busy[],
  now: number,
  publicSale = true,
) {
  const result: Slot[] = [];
  const all = [
    ...rules(p, shift(d, -1)),
    ...rules(p, d),
    ...rules(p, shift(d, 1)),
  ];
  const step = p.length * minute;
  for (const date of [shift(d, -1), d]) {
    for (const o of openingsFor(p, date)) {
      for (let start = o.start; start + step <= o.end; start += step) {
        if (dateOf(start) !== d) continue;
        const end = start + step,
          interval = { start, end };
        const price = rateAt(all, start, p.base);
        const taken = occupied(busy, interval, now);
        const closed =
          !price ||
          [date, d, dateOf(end - 1)].some((x) => p.closed.includes(x)) ||
          all.some((r) => r.kind === "break" && overlaps(r, interval)) ||
          (publicSale && (start <= now || d >= shift(dateOf(now), p.window)));
        const state = taken
          ? taken.status === "block"
            ? "closed"
            : taken.status === "confirmed"
              ? "booked"
              : "held"
          : closed
            ? "closed"
            : "available";
        if (!result.some((s) => overlaps(s, interval)))
          result.push({ ...interval, state, price });
      }
    }
  }
  return result.sort((a, b) => a.start - b.start);
}
export function advanceFor(
  total: number,
  p: Pick<Plan, "percent" | "advance">,
) {
  return p.percent
    ? Math.round((total * p.advance) / 100)
    : Math.min(total, p.advance);
}
export function quote(lines: Slot[], p: Pick<Plan, "percent" | "advance">) {
  if (
    !lines.length ||
    lines.some(
      (s, i) =>
        s.state !== "available" || (i > 0 && lines[i - 1].end !== s.start),
    )
  )
    return null;
  const total = lines.reduce((n, s) => n + s.price, 0);
  return {
    total,
    advance: advanceFor(total, p),
    start: lines[0].start,
    end: lines.at(-1)!.end,
  };
}
