import { db, settings, busyPeriods } from "./db";
import { dateOf, shift, slots as generate, midnight, day } from "./calendar";
import type { Settings } from "./input";

export function bookingBlocker(
  p: Settings | undefined,
): "setup" | "hours" | "pricing" | "payments" | null {
  if (!p) return "setup";
  if (!p.rules.some((rule) => rule.kind === "open")) return "hours";
  if (!p.base && !p.rules.some((rule) => rule.kind === "rate" && rule.price))
    return "pricing";
  if (!p.accounts.length) return "payments";
  return null;
}
export async function venue() {
  const p = await settings();
  if (!p) return;
  const {
    address,
    contact,
    gallery,
    facilities,
    hours,
    map,
    window,
    advance,
    percent,
    terms,
  } = p;
  return {
    address,
    contact,
    gallery,
    facilities,
    hours,
    map,
    window,
    advance,
    percent,
    terms,
    enabled: !bookingBlocker(p),
    length: p.length,
    hold: p.hold,
  };
}
export async function schedule(date: string, next = false) {
  const p = await settings();
  const now = Date.now(),
    today = dateOf(now);
  if (!p || bookingBlocker(p) || date < today || date >= shift(today, p.window))
    return { slots: [], next: null };
  const busy = await busyPeriods(db, date, 3);
  const slots = generate(date, p, busy, now).filter((s) => s.start > now);
  if (next && !slots.some((s) => s.state === "available")) {
    const limit = shift(today, p.window);
    for (
      let cursor = shift(date, 1);
      cursor < limit;
      cursor = shift(cursor, 14)
    ) {
      const rows = await busyPeriods(db, cursor, 15);
      for (let i = 0; i < 14 && shift(cursor, i) < limit; i++) {
        const d = shift(cursor, i),
          from = midnight(d);
        const eligible = rows.filter(
          (b) => b.start < from + 2 * day && b.end > from,
        );
        if (generate(d, p, eligible, now).some((s) => s.state === "available"))
          return { slots, next: d };
      }
    }
    return { slots, next: null };
  }
  for (const s of generate(shift(date, 1), p, busy, now)) {
    if (slots.at(-1)?.end !== s.start) break;
    slots.push(s);
  }
  return { slots, next: null };
}
