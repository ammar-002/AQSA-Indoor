"use client";
import { useText, Button } from "./ui";
export default function PageError({ reset }: { reset: () => void }) {
  const { t } = useText();
  return (
    <article role="alert">
      <h2>{t("Unable to load this page", "صفحہ نہیں کھل سکا")}</h2>
      <p>
        {t(
          "Check your connection and try again. If you already paid, keep your receipt and avoid a second transfer.",
          "انٹرنیٹ چیک کرکے دوبارہ کوشش کریں۔ ادائیگی ہو گئی ہو تو رسید رکھیں اور دوبارہ رقم نہ بھیجیں۔",
        )}
      </p>
      <Button onClick={reset}>{t("Try again", "دوبارہ کوشش کریں")}</Button>
    </article>
  );
}
