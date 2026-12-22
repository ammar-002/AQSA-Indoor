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
              ? t("Advance to pay", "پیشگی رقم")
              : t("Verified", "تصدیق شدہ")}
          </dt>
          <dd>{cash(amount)}</dd>
        </div>
        {mode !== "pending" && (
          <div>
            <dt>
              {split && <i aria-hidden className="part-key rest" />}
              {mode === "quote"
                ? t("Balance after approval", "تصدیق کے بعد بقایا")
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

export function BookLink({ date, label }: { date?: string; label?: string }) {
  const { t, lang } = useText();
  return (
    <Button asChild primary>
      <a className="cta" href={date ? "/book?date=" + date : "/book"}>
        {label ??
          (date
            ? t("See times for ", "اوقات دیکھیں ") + dayLabel(date, lang)
            : t("Check available slots", "دستیاب اوقات دیکھیں"))}{" "}
        <span aria-hidden="true" className="forward">
          →
        </span>
      </a>
    </Button>
  );
}
