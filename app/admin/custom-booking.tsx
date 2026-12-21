import { useState } from "react";
import { advanceFor, midnight, minute } from "@/lib/calendar";
import { Button, ErrorText, cash, range, useLive, useText } from "../ui";
import {
  at,
  mins,
  BookingFields,
  fields,
  paisa,
  type Daily,
  type Run,
} from "./shared";

type Props = { plan: NonNullable<Daily["plan"]>; run: Run; done: () => void };

export function CustomBooking({ date, ...props }: Props & { date: string }) {
  const { t } = useText();
  const [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const start = midnight(date) + mins(from) * minute;
  const overnight = mins(to) < mins(from);
  const end = midnight(date) + (mins(to) + (overnight ? 1440 : 0)) * minute;
  return (
    <section>
      <p>
        {t("Karachi time", "کراچی کا وقت")} · <bdi>{date}</bdi>
      </p>
      <div className="custom-hours">
        <label>
          {t("Start time", "آغاز")}
          <input
            type="time"
            value={from}
            onChange={(e) => {
              const value = e.target.value;
              setFrom(value);
              setTo(value ? at(mins(value) + props.plan.length) : "");
            }}
          />
        </label>
        <label>
          {t("End time", "اختتام")}
          <input
            type="time"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
      </div>
      {from &&
        to &&
        (start === end ? (
          <p role="alert">
            {t("Choose a different end time.", "اختتامی وقت تبدیل کریں۔")}
          </p>
        ) : (
          <>
            <p>
              <bdi>{range(start, end)}</bdi> · {(end - start) / minute}{" "}
              {t("min", "منٹ")}
            </p>
            {overnight && (
              <strong>{t("Ends the next day", "اگلے دن ختم ہو گی")}</strong>
            )}
            <ExactQuote
              key={start + "-" + end}
              {...props}
              start={start}
              end={end}
            />
          </>
        ))}
    </section>
  );
}
function ExactQuote({
  start,
  end,
  plan,
  run,
  done,
}: Props & { start: number; end: number }) {
  const { t, lang } = useText();
  const { data, error, reload } = useLive<{ price: number }>(
    "admin/custom?start=" + start + "&end=" + end,
  );
  const [manual, setManual] = useState(false),
    [price, setPrice] = useState("");
  if (error)
    return (
      <>
        <ErrorText error={error} />
        <button onClick={reload}>{t("Check again", "دوبارہ چیک کریں")}</button>
      </>
    );
  if (!data)
    return (
      <p role="status">
        {t("Checking availability…", "دستیابی چیک ہو رہی ہے")}
      </p>
    );
  const total = manual ? paisa(price) : data.price;
  const advance = advanceFor(total, plan);
  return (
    <form
      className="custom-booking"
      onSubmit={(e) => {
        e.preventDefault();
        const f = fields(e.currentTarget);
        if (!confirm(range(start, end) + " · " + cash(total))) return;
        run(
          "custom",
          {
            start,
            end,
            lang,
            name: f.name,
            phone: f.phone,
            method: f.method,
            amount: paisa(f.amount),
            expected: data.price,
            override: manual ? total : undefined,
            reason: f.reason || undefined,
          },
          done,
        );
      }}
    >
      <div className="custom-quote" role="status">
        {t("Available", "دستیاب")} · {t("Calculated price", "حساب شدہ قیمت")}{" "}
        {cash(data.price)}
      </div>
      <label className="row">
        <input
          type="checkbox"
          checked={manual}
          onChange={(e) => {
            setManual(e.target.checked);
            setPrice(String(data.price / 100));
          }}
        />
        {t("Change price", "قیمت تبدیل کریں")}
      </label>
      {manual && (
        <label>
          {t("Final price (PKR)", "حتمی قیمت (روپے)")}
          <input
            type="number"
            required
            step=".01"
            min=".01"
            max="10000000"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
      )}
      <h3>
        {t("Total", "کل")} {cash(total)} · {t("Advance", "پیشگی")}{" "}
        {cash(advance)}
      </h3>
      <BookingFields advance={advance} owner requireReason={manual} />
      <Button primary>{t("Save booking", "بکنگ محفوظ کریں")}</Button>
    </form>
  );
}
