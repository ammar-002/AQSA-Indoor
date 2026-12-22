import { useRef, useState } from "react";
import { dateOf, shift, validDate } from "@/lib/calendar";
import { useCustomHours } from "./custom-hours";
import { range, useText, wa } from "./ui";
import type { VisitorProps } from "./visitor";

type RequestProps = {
  venue: NonNullable<VisitorProps["p"]>;
  today: string;
  selected: string;
};

export function CustomRequest(props: RequestProps) {
  const { t } = useText();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const title = t("Request another time", "اپنی پسند کا وقت مانگیں");
  return (
    <>
      <button
        className="request-trigger"
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <svg
          width="18"
          height="18"
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 6v6l4 2" />
        </svg>
        {title}
      </button>
      <dialog
        ref={dialog}
        className="request-dialog"
        aria-labelledby="request-title"
        onClose={() => setOpen(false)}
      >
        <div className="row">
          <h2 id="request-title">{title}</h2>
          <button
            type="button"
            aria-label={t("Close", "بند کریں")}
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
        </div>
        {open && <RequestDetails {...props} />}
      </dialog>
    </>
  );
}

function RequestDetails({ venue, today, selected }: RequestProps) {
  const { t } = useText();
  const [date, setDate] = useState(selected);
  const { controls, period } = useCustomHours(date, venue.length);
  const [expired, setExpired] = useState<number>();
  const last = shift(today, venue.window - 1);
  const valid = validDate(date) && date >= today && date <= last;
  const past =
    period && (period.start <= Date.now() || period.start === expired);
  const message =
    period && valid && !past
      ? t(
          "Salam, can I book this custom time at Aqsa Indoor Games?",
          "السلام علیکم، کیا اقصیٰ انڈور گیمز میں یہ وقت بک ہو سکتا ہے؟",
        ) +
        "\n" +
        range(period.start, period.end) +
        " " +
        t("(Pakistan time)", "(پاکستانی وقت)") +
        "\n" +
        t(
          "Please confirm availability and price.",
          "براہ کرم دستیابی اور قیمت بتائیں۔",
        )
      : null;
  const action = t("Continue to WhatsApp", "واٹس ایپ پر جائیں");
  return (
    <>
      <p>
        {t(
          "Choose your preferred time. Send the request in WhatsApp and wait for the venue to confirm the price and booking.",
          "اپنا وقت چنیں اور واٹس ایپ پر درخواست بھیجیں۔ قیمت اور بکنگ کی تصدیق کا انتظار کریں۔",
        )}
      </p>
      <label>
        {t("Date · Pakistan time", "تاریخ · پاکستانی وقت")}
        <input
          type="date"
          min={today}
          max={last}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      {controls}
      {!valid ? (
        <p role="alert">
          {t(
            "Choose a date within the available range.",
            "دستیاب تاریخوں میں سے کوئی تاریخ چنیں۔",
          )}
        </p>
      ) : past ? (
        <p role="alert">
          {t("Choose a future start time.", "آنے والا وقت چنیں۔")}
        </p>
      ) : null}
      {message && period ? (
        <a
          className="cta primary"
          href={wa(venue.contact, message)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            if (period.start <= Date.now()) {
              e.preventDefault();
              setExpired(period.start);
            }
          }}
        >
          {action} ↗
        </a>
      ) : (
        <button disabled>{action}</button>
      )}
      <small>
        {t(
          "Your time is only booked once staff confirm.",
          "عملے کی تصدیق کے بعد ہی وقت بک ہوگا۔",
        )}
      </small>
    </>
  );
}
