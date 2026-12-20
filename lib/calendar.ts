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
export function slots(
  d: string,
  p: Plan,
  busy: (Period & { status: string; deadline: number })[],
  now: number,
  publicSale = true,
) {
  const result: Slot[] = [];
  const rules = (date: string) => {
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
  };
  const all = [...rules(shift(d, -1)), ...rules(d), ...rules(shift(d, 1))];
  const step = p.length * minute;
  for (const date of [shift(d, -1), d]) {
    const openings = rules(date).filter((r) => r.kind === "open");
    const special = openings.some((r) => r.on === date);
    for (const o of openings.filter((r) => !special || r.on === date)) {
      for (let start = o.start; start + step <= o.end; start += step) {
        if (dateOf(start) !== d) continue;
        const end = start + step,
          interval = { start, end };
        const price =
          all.find(
            (r) =>
              r.kind === "rate" &&
              r.on.length === 10 &&
              r.start <= start &&
              start < r.end,
          )?.price ??
          all.find(
            (r) => r.kind === "rate" && r.start <= start && start < r.end,
          )?.price ??
          p.base;
        const taken = busy.find(
          (b) =>
            overlaps(b, interval) &&
            (!["held", "correction"].includes(b.status) || b.deadline > now),
        );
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
    advance: p.percent
      ? Math.round((total * p.advance) / 100)
      : Math.min(total, p.advance),
    start: lines[0].start,
    end: lines.at(-1)!.end,
  };
}
