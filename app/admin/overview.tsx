"use client";
import { cash, clock, useText } from "../ui";
import type { Daily } from "./shared";
import { dateOf } from "@/lib/calendar";

const icons: Record<string, string> = {
  alert: "M12 8v5m0 3v.1M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20",
  previous: "m15 6-6 6 6 6",
  next: "m9 6 6 6-6 6",
  hours: "M12 7v5l4 2M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20",
  pricing: "M3 3h9l9 9-9 9-9-9ZM8 8h.1",
  venue:
    "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  payments: "M3 5h18v14H3zM3 10h18M7 15h4",
  staff:
    "M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm4-3a4 4 0 0 1 0 7m2 3q3 1 3 6",
  chevron: "m6 9 6 6 6-6",
  today: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  calendar: "M3 5h18v16H3zM3 10h18M7 3v4m10-4v4M8 15h3",
  bookings: "M5 4h14v17H5zM9 3h6v3H9zM9 11h6m-6 5h6",
  reports: "M4 20V9m7 11V4m7 16v-7M2 20h20",
  settings:
    "M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M8 4h4v4H8zM14 10h4v4h-4zM6 16h4v4H6z",
  review: "M12 7v6l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  confirmed: "M4 12l5 5L20 6",
  due: "M3 6h18v14H3zM3 10h18M7 16h4",
  refresh: "M20 11a8 8 0 1 0-2 7M20 4v7h-7",
};
export function Icon({ name }: { name: string }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
export function Overview({
  data,
  date,
  filter,
  select,
  open,
}: {
  data: Daily;
  date: string;
  filter: string;
  select: (s: string) => void;
  open: () => void;
}) {
  const { t } = useText(),
    summary = data.overview;
  if (!summary) return null;
  const free = data.slots.filter(
    (s) => s.state === "available" && dateOf(s.start) === date,
  );
  const cards = [
    ["review", t("Payments to check", "ادائیگیاں چیک کریں"), summary.reviews],
    ["confirmed", t("Confirmed bookings", "آج کی پکی بکنگ"), summary.confirmed],
    ["due", t("Payments due", "باقی ادائیگیاں"), summary.due],
    ["calendar", t("Available slots", "دستیاب اوقات"), free.length],
  ] as const;
  const next = summary.next;
  return (
    <section className="overview">
      <div className="metrics">
        {cards.map(([key, title, value]) => {
          const selected = filter === "&focus=" + key;
          return (
            <button
              type="button"
              key={key}
              aria-pressed={selected}
              data-key={key}
              onClick={() =>
                key === "calendar"
                  ? open()
                  : select(selected ? "" : "&focus=" + key)
              }
            >
              <span>{title}</span>
              <Icon name={key} />
              <strong>{value}</strong>
            </button>
          );
        })}
      </div>
      {data.plan && (next || free.length > 0) && (
        <div className="arrival">
          <div>
            <small>{t("Next customer", "اگلا گاہک")}</small>
            <strong>
              {next ? (
                <>
                  {next.name} · <bdi>{clock(next.start)}</bdi>
                </>
              ) : (
                t("No more arrivals today", "آج مزید آمد نہیں")
              )}
            </strong>
          </div>
          {next && (
            <div>
              <small>{t("Due on arrival", "آمد پر بقایا")}</small>
              <strong>{cash(next.due)}</strong>
            </div>
          )}
          {free.length > 0 && (
            <div>
              <small>{t("Next available time", "اگلا دستیاب وقت")}</small>
              <strong dir="ltr">{clock(free[0].start)}</strong>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
