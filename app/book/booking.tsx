"use client";
import { useEffect, useState, useRef } from "react";
import { dateOf, quote, shift, validDate } from "@/lib/calendar";
import {
  GuestFields,
  Slots,
  Button,
  ErrorText,
  useText,
  useLive,
  useSubmit,
  cash,
  clock,
} from "../ui";
import {
  type VisitorProps,
  Progress,
  PlayTime,
  Help,
  BookingClosed,
  dayLabel,
} from "../visitor";
import "../visitor.css";
import { CustomRequest } from "../custom-request";

export function Book({
  p,
  date,
  initial,
  selected,
  start,
}: VisitorProps & { selected: string; start?: number }) {
  const { t, lang } = useText();
  const [day, pick] = useState(selected);
  const [chosen, setChosen] = useState<number[]>(() =>
    start &&
    initial.slots.some(
      (s) =>
        s.start === start &&
        dateOf(s.start) === selected &&
        s.state === "available",
    )
      ? [start]
      : [],
  );
  const [stale, setStale] = useState(!!start && !chosen.length);
  const [details, setDetails] = useState(false);
  const [reviewed, reviewPrice] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const submit = useSubmit();
  const { data, error, reload } = useLive(
    "availability?next=1&date=" + day,
    initial,
  );
  const slots = data?.slots ?? [];
  const lines = slots.filter((s) => chosen.includes(s.start));
  const q = p && lines.length === chosen.length ? quote(lines, p) : null;
  const changed = !!data && chosen.length > 0 && !q;
  const checking = details && !!q;
  const priceChanged = checking && q.total !== reviewed;

  useEffect(() => {
    const onBack = () => setDetails(location.hash === "#details");
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
  useEffect(() => {
    if (changed && details) setDetails(false);
  }, [changed, details]);
  useEffect(() => {
    if (heading.current) {
      heading.current.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [details]);
  function select(starts: number[]) {
    setStale(false);
    setChosen(starts);
    submit.clearError();
  }
  function change(next: string) {
    if (
      !p ||
      !validDate(next) ||
      next === day ||
      next < date ||
      next >= shift(date, p.window)
    )
      return;
    pick(next);
    select([]);
    setDetails(false);
  }
  function edit() {
    setDetails(false);
    submit.clearError();
    if (location.hash === "#details") window.history.back();
  }
  function proceed() {
    if (!q) return;
    reviewPrice(q.total);
    if (location.hash !== "#details")
      window.history.pushState(null, "", "#details");
    setDetails(true);
  }

  if (!p?.enabled)
    return (
      <div className="journey">
        <a href="/">{t("Back to home", "ہوم پر واپس")}</a>
        <BookingClosed contact={p?.contact} />
      </div>
    );
  const hasTimes = slots.some((s) => s.state === "available");
  const summary = q && (
    <div className="quote">
      <PlayTime start={q.start} end={q.end} />
      <dl>
        <div>
          <dt>
            {t("Total", "کل")} · {(q.end - q.start) / 60000} {t("min", "منٹ")}
          </dt>
          <dd>{cash(q.total)}</dd>
        </div>
        <div className="accent">
          <dt>{t("Advance to pay", "پیشگی رقم")}</dt>
          <dd>{cash(q.advance)}</dd>
        </div>
        <div>
          <dt>{t("Balance after approval", "تصدیق کے بعد بقایا")}</dt>
          <dd>{cash(q.total - q.advance)}</dd>
        </div>
      </dl>
    </div>
  );
  return (
    <div className="journey">
      <Progress current={checking ? 1 : 0} />
      <div className="row step-heading">
        <h1 ref={heading} tabIndex={-1}>
          {checking
            ? t("Your details", "آپ کی تفصیل")
            : t("Pick a date & time", "تاریخ اور وقت چنیں")}
        </h1>
        {checking ? (
          <button disabled={submit.busy} onClick={edit}>
            {t("Edit time", "وقت بدلیں")}
          </button>
        ) : (
          <a href="/">{t("Home", "ہوم")}</a>
        )}
      </div>
      <div hidden={checking}>
        <div className="row day-picker">
          <label>
            {t("Play date · Pakistan time", "تاریخ · پاکستانی وقت")}
            <input
              type="date"
              min={date}
              max={shift(date, p.window - 1)}
              value={day}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <button onClick={reload}>{t("Refresh", "تازہ کریں")}</button>
          <CustomRequest venue={p} today={date} selected={day} />
        </div>
        <div className="strip date-strip">
          {Array.from({ length: Math.min(p.window, 14) }, (_, i) => {
            const value = shift(date, i);
            return (
              <button
                key={value}
                aria-pressed={day === value}
                onClick={() => change(value)}
              >
                {i === 0
                  ? t("Today", "آج")
                  : i === 1
                    ? t("Tomorrow", "کل")
                    : dayLabel(value, lang)}
              </button>
            );
          })}
        </div>
        <div className="row day-title">
          <h2>{dayLabel(day, lang)}</h2>
          <small>
            {p.length} {t("min per slot", "منٹ فی سلاٹ")}
          </small>
        </div>
        <ErrorText error={error} />
        {!error && !data && (
          <p role="status">
            {t("Checking available times…", "دستیاب اوقات دیکھ رہے ہیں…")}
          </p>
        )}
        {(changed || stale) && (
          <div className="panel" role="alert">
            {t(
              "That time is no longer available. Choose another slot.",
              "یہ وقت دستیاب نہیں۔ دوسرا وقت منتخب کریں۔",
            )}
            {changed && (
              <button onClick={() => select([])}>
                {t("Clear selection", "انتخاب صاف کریں")}
              </button>
            )}
          </div>
        )}
        {hasTimes && (
          <>
            <p>
              {chosen.length
                ? t(
                    "Tap a neighbouring time to extend. A separate time replaces your pick.",
                    "ساتھ والا وقت منتخب کرنے سے دورانیہ بڑھے گا۔ الگ وقت چننے سے پچھلا انتخاب بدل جائے گا۔",
                  )
                : t(
                    "Tap a free time. You can join consecutive slots.",
                    "دستیاب وقت چنیں۔ مسلسل سلاٹ اکٹھے بک ہو سکتے ہیں۔",
                  )}
            </p>
            <div className="visitor-slots">
              <Slots
                slots={slots}
                chosen={changed ? [] : chosen}
                choose={select}
              />
            </div>
          </>
        )}
        {data && !hasTimes && (
          <div className="panel no-times">
            <strong>
              {t(
                "No free slots on this date",
                "اس تاریخ پر کوئی وقت خالی نہیں",
              )}
            </strong>
            {data.next ? (
              <Button primary onClick={() => change(data.next!)}>
                {t("Next available", "اگلا دستیاب دن")} ·{" "}
                {dayLabel(data.next, lang)}
              </Button>
            ) : (
              <>
                <p>
                  {t(
                    "Try another date or ask the venue for help.",
                    "دوسری تاریخ چنیں یا انتظامیہ سے رابطہ کریں۔",
                  )}
                </p>
                <Help contact={p.contact} />
              </>
            )}
          </div>
        )}
        {q && (
          <div className="selection-bar stickybar">
            <div aria-live="polite">
              <strong dir="ltr">
                {clock(q.start)} – {clock(q.end)}
              </strong>
              <small>
                {t("Total", "کل")} {cash(q.total)} · {t("Advance", "پیشگی")}{" "}
                {cash(q.advance)}
              </small>
            </div>
            <button onClick={() => select([])}>{t("Clear", "صاف کریں")}</button>
            <Button primary onClick={proceed}>
              {t("Continue", "آگے بڑھیں")}{" "}
              <span className="forward" aria-hidden="true">
                →
              </span>
            </Button>
          </div>
        )}
      </div>
      <div hidden={!checking}>
        <div className="checkout details-step">
          <article>
            <h2>{t("Your booking", "آپ کی بکنگ")}</h2>
            {summary}
            <p>
              {t(
                "Your time is held only after you reserve. You’ll have",
                "بکنگ کے بعد رسید بھیجنے کے لیے",
              )}{" "}
              <strong>
                {p.hold} {t("minutes", "منٹ")}
              </strong>{" "}
              {t("to upload your payment receipt.", "ہوں گے۔")}
            </p>
            <details className="policy">
              <summary>
                {t("Cancellation terms", "منسوخی کی شرائط")}{" "}
                <span aria-hidden="true">⌄</span>
              </summary>
              <p>{p.terms[lang]}</p>
            </details>
          </article>
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              if (!q || !checking || priceChanged || submit.busy) return;
              const form = new FormData(e.currentTarget);
              submit.send<{ link: string }>(
                "holds",
                {
                  ...Object.fromEntries(form),
                  lang,
                  starts: chosen,
                  expected: q.total,
                },
                (v) => location.replace(v.link),
              );
            }}
          >
            <GuestFields />
            <small>
              {t(
                "Use the number staff can reach you on.",
                "وہ نمبر دیں جس پر آپ سے رابطہ ہو سکے۔",
              )}
            </small>
            <ErrorText error={submit.error} />
            {priceChanged && (
              <p role="alert">
                {t(
                  "Price changed. Edit the time and review your total again.",
                  "قیمت بدل گئی۔ وقت اور رقم دوبارہ دیکھیں۔",
                )}
              </p>
            )}
            {submit.error === "conflict" || priceChanged ? (
              <Button
                type="button"
                primary
                onClick={() => {
                  edit();
                  select([]);
                  reload();
                }}
              >
                {t("Choose another time", "دوسرا وقت چنیں")}
              </Button>
            ) : (
              <Button primary disabled={submit.busy}>
                {submit.busy
                  ? t("Reserving…", "بکنگ جاری ہے…")
                  : t("Reserve and pay", "بک کریں اور ادا کریں")}
              </Button>
            )}
            <small>
              {t(
                "Next, transfer the advance and upload a screenshot. No automatic charge.",
                "اگلا قدم رقم بھیجنا اور رسید اپ لوڈ کرنا ہے۔ رقم خود نہیں کٹے گی۔",
              )}
            </small>
          </form>
        </div>
      </div>
    </div>
  );
}
