import { db, settings, calendar } from "./db";
import { dateOf, shift } from "./calendar";
export async function schedule(date: string, next = false) {
  const p = await settings();
  const now = Date.now();
  if (!p || !p.accounts.length) return { slots: [], next: null };
  const slots = await calendar(db, date, p, now);
  const tomorrow = await calendar(db, shift(date, 1), p, now);
  for (const s of tomorrow) {
    if (slots.at(-1)?.end !== s.start) break;
    slots.push(s);
  }
  if (next && !slots.some((s) => s.state === "available")) {
    const limit = shift(dateOf(now), p.window);
    for (let d = shift(date, 1); d < limit; d = shift(d, 1))
      if ((await calendar(db, d, p, now)).some((s) => s.state === "available"))
        return { slots, next: d };
  }
  return { slots, next: null };
}
