import { venue } from "@/lib/public";
import { schedule } from "@/lib/public";
import { dateOf, shift, validDate } from "@/lib/calendar";
import { Book } from "./booking";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string | string[];
    start?: string | string[];
  }>;
}) {
  const date = dateOf(Date.now());
  const [p, query] = await Promise.all([venue(), searchParams]);
  const selected =
    typeof query.date === "string" &&
    validDate(query.date) &&
    p &&
    query.date >= date &&
    query.date < shift(date, p.window)
      ? query.date
      : date;
  const start =
    typeof query.start === "string" && /^\d{13}$/.test(query.start)
      ? Number(query.start)
      : undefined;
  return (
    <Book
      p={p}
      initial={await schedule(selected, true)}
      date={date}
      selected={selected}
      start={start}
    />
  );
}
