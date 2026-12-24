import { useState } from "react";
import { day, midnight, type Slot, dateOf, shift } from "@/lib/calendar";
import { cash, clock, ErrorText, useLive, useText } from "./ui";
import { dayLabel, Help, type VisitorProps } from "./visitor";
import {
  DatePicker,
  TimeLabel,
  PeriodIcon,
  usePeriods,
  commonRate,
  periodOf,
} from "./time-picker";
import { CustomRequest } from "./custom-request";

type Props = Omit<VisitorProps, "p"> & {
  p: NonNullable<VisitorProps["p"]>;
  selected: string;
  pick: (date: string) => void;
};

export function HomeTimes({ p, date, initial, selected, pick }: Props) {
  const { t, lang } = useText();
  const { data, error, reload } = useLive(
    "availability?next=1&date=" + selected,
    initial,
  );
  const free = data?.slots.filter(
    (s) => s.state === "available" && dateOf(s.start) === selected,
  );
  return (
    <section id="slots" className="home-times" aria-labelledby="slot-title">
      <div className="schedule-heading">
        <div>
          <h2 id="slot-title">{t("Times & prices", "اوقات اور قیمتیں")}</h2>
          <p>
            {p.length} {t("min per slot", "منٹ فی سلاٹ")} ·{" "}
            {p.percent ? p.advance + "%" : cash(p.advance)}{" "}
            {t("advance", "پیشگی")}
          </p>
        </div>
        <DatePicker
          today={date}
          days={p.window}
          selected={selected}
          pick={pick}
        />
        <div className="schedule-contact">
          <CustomRequest venue={p} today={date} selected={selected} />
        </div>
      </div>
      <div className="schedule-results">
        <div className="opening-line">
          <strong>{dayLabel(selected, lang)}</strong>
          <span>{t("Pakistan time", "پاکستانی وقت")}</span>
          <a href={"/book?date=" + selected}>
            {free && free.length > 4
              ? t(`See all ${free.length}`, `تمام ${free.length} دیکھیں`)
              : t("All times", "تمام اوقات")}{" "}
            <span className="forward" aria-hidden>
              →
            </span>
          </a>
        </div>
        <div aria-live="polite" aria-busy={!error && !data}>
          {error ? (
            <div className="row">
              <ErrorText error={error} />
              <button onClick={reload}>
                {t("Try again", "دوبارہ کوشش کریں")}
              </button>
            </div>
          ) : !free ? (
            <p>
              {t("Checking available times…", "دستیاب اوقات دیکھ رہے ہیں…")}
            </p>
          ) : free.length ? (
            <HomeSlots key={selected} free={free} selected={selected} />
          ) : (
            <div className="full-day">
              <strong>
                {t(
                  "No times available on this date",
                  "اس تاریخ پر کوئی وقت خالی نہیں",
                )}
              </strong>
              {data?.next ? (
                <button onClick={() => pick(data.next!)}>
                  {t("Next available", "اگلا دستیاب دن")} ·{" "}
                  {dayLabel(data.next, lang)}
                </button>
              ) : (
                <Help contact={p.contact} />
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function HomeSlots({ free, selected }: { free: Slot[]; selected: string }) {
  const { t } = useText();
  const [filter, setFilter] = useState<number | null>(null);
  const start = midnight(selected);
  const labels = usePeriods();

  const interval = day / labels.length;
  const bands = labels.map(() => [] as Slot[]);
  for (const slot of free) bands[periodOf(slot.start)].push(slot);
  const active =
    free.length > 4 && filter !== null && bands[filter].length ? filter : null;
  const matches = active === null ? free.slice(0, 4) : bands[active];
  const price = commonRate(matches);
  return (
    <>
      {free.length > 4 && (
        <fieldset className="time-bands">
          <legend className="sr-only">
            {t("Show times by part of day", "دن کے حصے کے مطابق وقت دیکھیں")}
          </legend>
          {bands.map((band, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={active === i}
              disabled={!band.length}
              onClick={() => setFilter(active === i ? null : i)}
            >
              <PeriodIcon index={i} />
              <span>{labels[i]}</span>
              <strong>{band.length}</strong>
            </button>
          ))}
        </fieldset>
      )}
      <div className="slot-caption">
        {price !== undefined && (
          <strong>
            {cash(price)} {t("per slot", "فی سلاٹ")}
          </strong>
        )}
        {active === null ? (
          <span>
            {free.length > 4
              ? t("Choose a start time", "شروع کا وقت چنیں")
              : t(`${free.length} available`, `${free.length} دستیاب`)}
          </span>
        ) : (
          <>
            <bdi>
              {clock(start + active * interval)} –{" "}
              {clock(start + (active + 1) * interval)}
            </bdi>
            <button type="button" onClick={() => setFilter(null)}>
              {t("Clear filter", "فلٹر ہٹائیں")}
            </button>
          </>
        )}
      </div>
      <ul className="home-slots time-grid">
        {matches.map((s) => (
          <li key={s.start}>
            <a href={"/book?date=" + selected + "&start=" + s.start}>
              <span className="sr-only">{t("Choose", "چنیں")} </span>
              <TimeLabel slot={s} priced={price === undefined} />
              <span className="sr-only">
                {" "}
                · {t("Ends at", "اختتام")}{" "}
                {dateOf(s.start) !== dateOf(s.end) && dateOf(s.end) + " "}
                {clock(s.end)}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
