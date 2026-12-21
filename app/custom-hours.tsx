import { useState } from "react";
import { midnight, minute, validDate } from "@/lib/calendar";
import { range, useText } from "./ui";
export const at = (n: number) =>
  String(Math.floor(n / 60) % 24).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export function mins(s: string) {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}

export function useCustomHours(date: string, length: number) {
  const { t } = useText();
  const [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const start = midnight(date) + mins(from) * minute;
  const overnight = mins(to) < mins(from);
  const end = midnight(date) + (mins(to) + (overnight ? 1440 : 0)) * minute;

  const complete = !!(from && to && validDate(date));
  const controls = (
    <>
      <div className="custom-hours">
        <label>
          {t("Start time", "آغاز")}
          <input
            type="time"
            value={from}
            onChange={(e) => {
              const value = e.target.value;
              setFrom(value);
              setTo(value ? at(mins(value) + length) : "");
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
      {complete &&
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
          </>
        ))}
    </>
  );
  return {
    controls,
    period: complete && start !== end ? { start, end } : null,
  };
}
