import {
  day,
  dateOf,
  midnight,
  shift,
  validDate,
  type Slot,
} from "@/lib/calendar";
import { cash, clock, fitsSelection, Slots, useText } from "./ui";
import { dayLabel } from "./visitor";
import "./time-picker.css";

export function DatePicker({
  today,
  selected,
  days,
  pick,
  expanded = false,
}: {
  today: string;
  selected: string;
  days: number;
  pick: (value: string) => void;
  expanded?: boolean;
}) {
  const { t, lang } = useText();
  const last = shift(today, days - 1);
  return (
    <div
      className="date-options"
      role="group"
      aria-label={t("Booking date", "بکنگ کی تاریخ")}
    >
      {Array.from({ length: Math.min(days, expanded ? 6 : 2) }, (_, i) => {
        const d = shift(today, i);
        const format = (options: Intl.DateTimeFormatOptions) =>
          new Date(d).toLocaleDateString(lang === "ur" ? "ur-PK" : "en-GB", {
            ...options,
            timeZone: "UTC",
          });
        return (
          <button
            type="button"
            title={dayLabel(d, lang)}
            aria-label={i > 1 ? dayLabel(d, lang) : undefined}
            key={d}
            aria-pressed={selected === d}
            onClick={() => pick(d)}
          >
            {i === 0
              ? t("Today", "آج")
              : i === 1
                ? t("Tomorrow", "کل")
                : format({ weekday: "short" })}
            {expanded && (
              <strong aria-hidden>
                {format({ day: "numeric", month: "short" })}
              </strong>
            )}
          </button>
        );
      })}
      <input
        aria-label={t("Choose date", "تاریخ چنیں")}
        type="date"
        value={selected}
        min={today}
        max={last}
        onChange={(e) => {
          const value = e.target.value;
          if (validDate(value) && value >= today && value <= last) pick(value);
        }}
      />
    </div>
  );
}

export function usePeriods() {
  const { t } = useText();
  return [
    t("Night", "رات"),
    t("Morning", "صبح"),
    t("Afternoon", "دوپہر"),
    t("Evening", "شام"),
  ];
}

export function PeriodIcon({ index }: { index: number }) {
  return (
    <svg
      className="period-icon"
      viewBox="0 0 24 24"
      width="19"
      height="19"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {index === 0 ? (
        <path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z" />
      ) : index === 2 ? (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </>
      ) : (
        <>
          <path d="M2 17h20M6 21h12M7 17a5 5 0 0 1 10 0M4 9l1.5 1.5M20 9l-1.5 1.5" />
          <path
            d={index === 1 ? "M12 9V2m-3 3 3-3 3 3" : "M12 2v7M9 6l3 3 3-3"}
          />
        </>
      )}
    </svg>
  );
}

export function periodOf(start: number) {
  return Math.floor((start - midnight(dateOf(start))) / (day / 4));
}

export function commonRate(slots: Slot[]) {
  const prices = new Set(
    slots.filter((s) => s.state === "available").map((s) => s.price),
  );
  return prices.size === 1 ? [...prices][0] : undefined;
}

export function TimeLabel({ slot, priced }: { slot: Slot; priced: boolean }) {
  return (
    <>
      <bdi>{clock(slot.start)}</bdi>
      {slot.state === "available" && (
        <span className={priced ? "time-price" : "sr-only"}>
          {cash(slot.price)}
        </span>
      )}
    </>
  );
}

export function DaySchedule({
  selectedDate,
  slots,
  chosen,
  choose,
}: {
  selectedDate: string;
  slots: Slot[];
  chosen: number[];
  choose: (times: number[]) => void;
}) {
  const labels = usePeriods();
  const { t, lang } = useText();
  const rate = commonRate(slots);
  const end = slots.find((slot) => slot.start === chosen.at(-1))?.end;
  const next =
    end === undefined
      ? undefined
      : slots.find(
          (slot) =>
            slot.start === end &&
            slot.state === "available" &&
            fitsSelection(chosen, end, slot),
        );
  const groups = new Map<string, Slot[]>();
  for (const slot of slots) {
    const key = dateOf(slot.start) + "-" + periodOf(slot.start);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(slot);
  }
  return (
    <div className="visitor-slots">
      <div className="time-legend">
        <span>
          {chosen.length
            ? next
              ? t(
                  `Add ${clock(next.start)} to play longer`,
                  `مزید وقت کے لیے ${clock(next.start)} چنیں`,
                )
              : t(
                  "No later slot can be added",
                  "اس کے بعد مزید وقت دستیاب نہیں",
                )
            : t("Choose a start time", "شروع کا وقت چنیں")}
        </span>
        {rate !== undefined && (
          <strong>
            {cash(rate)} {t("per slot", "فی سلاٹ")}
          </strong>
        )}
        {slots.some((s) => s.state !== "available") && (
          <span className="unavailable-key">
            {t("Unavailable", "غیر دستیاب")}
          </span>
        )}
      </div>
      {Array.from(groups, ([key, group]) => {
        const index = periodOf(group[0].start);
        const date = dateOf(group[0].start);
        const price = commonRate(group);
        return (
          <div className="period-row" key={key}>
            <h2>
              <PeriodIcon index={index} />
              {labels[index]}
              {date !== selectedDate && <small>{dayLabel(date, lang)}</small>}
              {rate === undefined && price !== undefined && (
                <small>{cash(price)}</small>
              )}
            </h2>
            <div className="time-grid">
              <Slots
                slots={slots}
                chosen={chosen}
                choose={choose}
                visible={group}
                renderTime={(s) => (
                  <TimeLabel slot={s} priced={price === undefined} />
                )}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
