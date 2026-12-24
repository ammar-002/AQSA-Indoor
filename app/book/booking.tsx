"use client";
import { useEffect, useState, useRef } from "react";
import { dateOf, quote, shift, validDate } from "@/lib/calendar";
import {
  GuestFields,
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
  BookingCosts,
  PlayTime,
  Help,
  BookingClosed,
  dayLabel,
} from "../visitor";
import "../visitor.css";
import { DatePicker, DaySchedule } from "../time-picker";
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
  const [previous, remember] = useState<number[]>([]);
  const [stale, setStale] = useState(!!start && !chosen.length);
  const [ready, setReady] = useState(false);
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
  const previousLines = slots.filter((slot) => previous.includes(slot.start));
  const undo =
    p && previous.length === previousLines.length
      ? quote(previousLines, p)
      : null;
  const changed = !!data && chosen.length > 0 && !q;
  const checking = details && !!q;
  const priceChanged = checking && q.total !== reviewed;

  useEffect(() => {
    setReady(true);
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
  function select(starts: number[], allowUndo = true) {
    remember(
      allowUndo && q && !starts.some((time) => chosen.includes(time))
        ? chosen
        : [],
    );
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
    select([], false);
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
      <BookingCosts
        mode="quote"
        total={q.total}
        amount={q.advance}
        minutes={(q.end - q.start) / 60000}
      />
    </div>
  );
  return (
    <div className="journey">
      <Progress current={checking ? 1 : 0} />
      <div className="row step-heading">
        <h1 ref={heading} tabIndex={-1}>
          {checking
            ? t("Your details", "آپ کی تفصیل")
            : t("Choose your time", "تاریخ اور وقت چنیں")}
        </h1>
        {checking ? (
          <button disabled={submit.busy} onClick={edit}>
            {t("Edit time", "وقت بدلیں")}
          </button>
        ) : (
          <button
            className="reload-times"
            onClick={reload}
            aria-label={t("Refresh", "تازہ کریں")}
            title={t("Refresh", "تازہ کریں")}
          >
            <svg
              width="19"
              height="19"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              viewBox="0 0 24 24"
              aria-hidden
            >
              <path d="M20 10a8.2 8.2 0 1 0 0 5M20 4v6h-6" />
            </svg>
          </button>
        )}
      </div>
      <div hidden={checking}>
        <DatePicker
          today={date}
          days={p.window}
          selected={day}
          pick={change}
          expanded
        />
        <div className="schedule-tools">
          <span>
            {p.length} {t("min", "منٹ")} · {t("Pakistan time", "پاکستانی وقت")}
          </span>
          <CustomRequest venue={p} today={date} selected={day} />
        </div>
        {error && (
          <div className="row">
            <ErrorText error={error} />
            <button onClick={reload}>
              {t("Try again", "دوبارہ کوشش کریں")}
            </button>
          </div>
        )}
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
          <DaySchedule
            selectedDate={day}
            slots={slots}
            chosen={changed ? [] : chosen}
            choose={select}
          />
        )}
        {data && !hasTimes && (
          <div className="panel no-times">
            <strong>
              {t(
                "No times available on this date",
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
        {(q || (undo && !changed)) && (
          <div className="stickybar">
            {undo && !changed && (
              <div className="selection-undo row" role="status">
                <span>
                  {chosen.length
                    ? t("Time changed", "وقت بدل گیا")
                    : t("Selection cleared", "انتخاب ہٹا دیا گیا")}{" "}
                  ·{" "}
                  <bdi>
                    {clock(undo.start)} – {clock(undo.end)}
                  </bdi>
                </span>
                <button onClick={() => select(previous, false)}>
                  {t("Undo", "واپس لائیں")}
                </button>
              </div>
            )}
            {q && (
              <div className="selection-bar">
                <div aria-live="polite">
                  <strong dir="ltr">
                    <bdi>{dayLabel(dateOf(q.start), lang)}</bdi> ·{" "}
                    {clock(q.start)} – {clock(q.end)}
                    {dateOf(q.end) !== dateOf(q.start) && (
                      <bdi> {t("(next day)", "(اگلے دن)")}</bdi>
                    )}
                  </strong>
                  <small>
                    {t("Total", "کل")} {cash(q.total)} · {t("Advance", "پیشگی")}{" "}
                    {cash(q.advance)}
                  </small>
                </div>
                <button onClick={() => select([])}>
                  {t("Clear", "صاف کریں")}
                </button>
                <Button primary disabled={!ready} onClick={proceed}>
                  {t("Continue", "آگے بڑھیں")}{" "}
                  <span className="forward" aria-hidden="true">
                    →
                  </span>
                </Button>
              </div>
            )}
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
                "After you reserve, you have",
                "بکنگ کے بعد رسید بھیجنے کے لیے",
              )}{" "}
              <strong>
                {p.hold} {t("minutes", "منٹ")}
              </strong>{" "}
              {t("to upload your payment receipt.", "ہوں گے۔")}
            </p>
            <details className="policy">
              <summary>
                {t("Cancellation policy", "منسوخی کی شرائط")}{" "}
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
                  "The price changed. Choose Edit time to check the new total.",
                  "قیمت بدل گئی ہے۔ نئی رقم دیکھنے کے لیے وقت بدلیں دبائیں۔",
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
