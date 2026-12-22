import { useState } from "react";
import { advanceFor } from "@/lib/calendar";
import { useCustomHours } from "../custom-hours";
import { Button, ErrorText, cash, range, useLive, useText } from "../ui";
import { BookingFields, fields, paisa, type Daily, type Run } from "./shared";

type Props = { plan: NonNullable<Daily["plan"]>; run: Run; done: () => void };

export function CustomBooking({ date, ...props }: Props & { date: string }) {
  const { t } = useText();
  const { controls, period } = useCustomHours(date, props.plan.length);
  return (
    <section>
      <p>
        {t("Karachi time", "کراچی کا وقت")} · <bdi>{date}</bdi>
      </p>
      {controls}
      {period && (
        <ExactQuote
          key={period.start + "-" + period.end}
          {...props}
          {...period}
        />
      )}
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
        {t("Available", "دستیاب")} ·{" "}
        {t("Price for this time", "اس وقت کی قیمت")} {cash(data.price)}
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
          {t("Final price (Rs)", "حتمی قیمت (روپے)")}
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
