"use client";
import type { schedule, venue } from "@/lib/public";
import { useText, wa, Label, Button, clock, cash } from "./ui";
import { dateOf } from "@/lib/calendar";

export type VisitorProps = {
  p: Awaited<ReturnType<typeof venue>>;
  initial: Awaited<ReturnType<typeof schedule>>;
  date: string;
};

export function dayLabel(date: string, lang: string) {
  return new Date(date).toLocaleDateString(lang === "ur" ? "ur-PK" : "en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function PlayTime({ start, end }: { start: number; end: number }) {
  const { lang } = useText();
  return (
    <div className="play-time">
      <strong>{dayLabel(dateOf(start), lang)}</strong>
      <bdi>
        {clock(start)} –{" "}
        {dateOf(end) !== dateOf(start) && dayLabel(dateOf(end), lang) + " "}
        {clock(end)}
      </bdi>
    </div>
  );
}

type CostsProps = { total: number; amount: number } & (
  { mode: "quote"; minutes: number } | { mode: "confirmed" | "pending" }
);
export function BookingCosts(props: CostsProps) {
  const { t } = useText();
  const { amount, total, mode } = props;
  const split =
    mode !== "pending" && total > 0 && amount >= 0 && amount <= total;
  return (
    <>
      <dl className="costs">
        <div>
          <dt>
            {t("Total", "کل")}
            {mode === "quote" && " · " + props.minutes + " " + t("min", "منٹ")}
          </dt>
          <dd>{cash(total)}</dd>
        </div>
        <div className={mode === "quote" ? "accent" : undefined}>
          <dt>
            {split && <i aria-hidden className="part-key" />}
            {mode === "quote"
              ? t("Advance payment", "پیشگی رقم")
              : t("Amount paid", "ادا شدہ رقم")}
          </dt>
          <dd>{cash(amount)}</dd>
        </div>
        {mode !== "pending" && (
          <div>
            <dt>
              {split && <i aria-hidden className="part-key rest" />}
              {mode === "quote"
                ? t("Due on arrival", "آمد پر بقایا")
                : t("Due on arrival", "آمد پر بقایا")}
            </dt>
            <dd>{cash(Math.max(0, total - amount))}</dd>
          </div>
        )}
      </dl>
      {split && (
        <div className="payment-split" aria-hidden="true">
          <span style={{ width: (100 * amount) / total + "%" }} />
        </div>
      )}
    </>
  );
}
export function Progress({ current }: { current: number }) {
  const { t } = useText();
  const steps = [
    t("Time", "وقت"),
    t("Details", "تفصیل"),
    t("Payment", "ادائیگی"),
    t("Status", "حالت"),
  ];
  return (
    <ol className="progress" aria-label={t("Booking steps", "بکنگ کے مراحل")}>
      {steps.map((title, i) => (
        <li
          key={title}
          aria-current={current === i ? "step" : undefined}
          data-done={i < current}
        >
          <span>{i < current ? "✓" : i + 1}</span>
          {title}
        </li>
      ))}
    </ol>
  );
}

export function Help({
  contact,
  reference,
}: {
  contact?: string;
  reference?: string;
}) {
  const { t } = useText();
  if (!contact) return null;
  const message = reference
    ? reference +
      " " +
      t("I need help with my booking.", "میری بکنگ میں مدد درکار ہے۔")
    : t(
        "When is the next indoor slot available?",
        "اگلا انڈور سلاٹ کب دستیاب ہے؟",
      );
  return (
    <a
      href={wa(contact, message)}
      target="_blank"
      rel="noopener noreferrer"
      className="cta"
    >
      {t("Ask on WhatsApp", "واٹس ایپ پر پوچھیں")} ↗
    </a>
  );
}

export function BookingClosed({ contact }: { contact?: string }) {
  const { t } = useText();
  return (
    <div className="panel closed-note">
      <div>
        <strong>
          <Label code="setup" />
        </strong>
        {contact && (
          <p>
            {t(
              "Ask the venue about opening times and bookings.",
              "اوقات اور بکنگ کے لیے انتظامیہ سے پوچھیں۔",
            )}
          </p>
        )}
      </div>
      <Help contact={contact} />
    </div>
  );
}

function CalendarDay({ date }: { date: string }) {
  return (
    <svg
      aria-hidden="true"
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
    >
      <path
        d="M3 5h22v21H3zM3 10h22M9 2v5m10-5v5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <text
        x="14"
        y="22"
        fill="currentColor"
        fontSize="11.5"
        fontWeight="700"
        textAnchor="middle"
        direction="ltr"
        lang="en"
      >
        {Number(date.slice(-2))}
      </text>
    </svg>
  );
}

export function BookLink({
  date,
  label,
  calendarDay,
}: {
  date?: string;
  label?: string;
  calendarDay?: string;
}) {
  const { t, lang } = useText();
  return (
    <Button asChild primary>
      <a className="cta" href={date ? "/book?date=" + date : "/book"}>
        {calendarDay && <CalendarDay date={calendarDay} />}
        {label ??
          (date
            ? t("See times for ", "اوقات دیکھیں ") + dayLabel(date, lang)
            : t("See available times", "دستیاب اوقات دیکھیں"))}{" "}
        {!calendarDay && (
          <span aria-hidden="true" className="forward">
            →
          </span>
        )}
      </a>
    </Button>
  );
}
