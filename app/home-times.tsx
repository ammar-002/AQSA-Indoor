import { useState } from "react";
import {
  day,
  midnight,
  type Slot,
  dateOf,
  shift,
  validDate,
} from "@/lib/calendar";
import { cash, clock, ErrorText, useLive, useText } from "./ui";
import { dayLabel, Help, type VisitorProps } from "./visitor";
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
  const nextDay = shift(date, 1),
    last = shift(date, p.window - 1);
  const free = data?.slots.filter(
    (s) => s.state === "available" && dateOf(s.start) === selected,
  );
  return (
    <section id="slots" className="home-times" aria-labelledby="slot-title">
      <div className="schedule-heading">
        <div>
          <h2 id="slot-title">{t("Slots & rates", "اوقات اور قیمتیں")}</h2>
          <p>
            {p.length} {t("min per slot", "منٹ فی سلاٹ")} ·{" "}
            {p.percent ? p.advance + "%" : cash(p.advance)}{" "}
            {t("advance", "پیشگی")}
          </p>
        </div>
        <div
          className="home-dates"
          role="group"
          aria-label={t("Play date", "کھیل کی تاریخ")}
        >
          <button
            type="button"
            aria-pressed={selected === date}
            onClick={() => pick(date)}
          >
            {t("Today", "آج")}
          </button>
          {p.window > 1 && (
            <button
              type="button"
              aria-pressed={selected === nextDay}
              onClick={() => pick(nextDay)}
            >
              {t("Tomorrow", "کل")}
            </button>
          )}
          <label>
            <span className="sr-only">{t("Choose date", "تاریخ چنیں")}</span>
            <input
              type="date"
              value={selected}
              min={date}
              max={last}
              onChange={(e) => {
                const d = e.target.value;
                if (validDate(d) && d >= date && d <= last) pick(d);
              }}
            />
          </label>
        </div>
      </div>
      <div className="opening-line">
        <strong>{dayLabel(selected, lang)}</strong>
        <span>{t("Pakistan time", "پاکستانی وقت")}</span>
        <a href={"/book?date=" + selected}>
          {t("All slots", "تمام سلاٹ")}{" "}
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
          <p>{t("Checking available times…", "دستیاب اوقات دیکھ رہے ہیں…")}</p>
        ) : free.length ? (
          <HomeSlots key={selected} free={free} selected={selected} />
        ) : (
          <div className="full-day">
            <strong>
              {t(
                "No free slots on this date",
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
      <div className="schedule-contact">
        <span>
          {t("Need a different start time?", "کسی اور وقت کھیلنا چاہتے ہیں؟")}
        </span>
        <CustomRequest venue={p} today={date} selected={selected} />
      </div>
    </section>
  );
}

function HomeSlots({ free, selected }: { free: Slot[]; selected: string }) {
  const { t } = useText();
  const [filter, setFilter] = useState<number | null>(null);
  const start = midnight(selected);
  const labels = [
    t("Night", "رات"),
    t("Morning", "صبح"),
    t("Afternoon", "دوپہر"),
    t("Evening", "شام"),
  ];
  const interval = day / labels.length;
  const bands = labels.map(() => [] as Slot[]);
  for (const slot of free)
    bands[Math.floor((slot.start - start) / interval)].push(slot);
  const peak = Math.max(...bands.map((band) => band.length));
  const active =
    free.length > 4 && filter !== null && bands[filter].length ? filter : null;
  const matches = active === null ? free : bands[active];
  return (
    <>
      {free.length > 4 && (
        <fieldset className="time-bands">
          <legend>
            {t(
              "Filter free slots by start time",
              "دستیاب سلاٹ دیکھنے کے لیے وقت چنیں",
            )}
          </legend>
          {bands.map((band, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={active === i}
              disabled={!band.length}
              onClick={() => setFilter(active === i ? null : i)}
            >
              <span>{labels[i]}</span>
              <strong>{band.length}</strong>
              <span className="band-meter" aria-hidden="true">
                <span style={{ width: (band.length / peak) * 100 + "%" }} />
              </span>
            </button>
          ))}
        </fieldset>
      )}
      {free.length > 4 && (
        <div className="slot-caption">
          {active === null ? (
            t(
              "First 4 of " + free.length + " available slots",
              free.length + " دستیاب سلاٹس میں سے پہلے 4",
            )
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
      )}
      <ul className="home-slots">
        {(active === null ? matches.slice(0, 4) : matches).map((s) => (
          <li key={s.start}>
            <a href={"/book?date=" + selected + "&start=" + s.start}>
              <bdi>{clock(s.start)}</bdi>
              <span>{cash(s.price)}</span>
              <span className="forward" aria-hidden>
                →
              </span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
