"use client";
import type { dashboard } from "@/lib/dashboard";
import type { Slot } from "@/lib/calendar";
import { GuestFields, useText } from "../ui";
export function BookingFields({
  advance,
  owner,
  requireReason = false,
}: {
  advance: number;
  owner: boolean;
  requireReason?: boolean;
}) {
  return (
    <>
      <GuestFields />
      <Money key={advance} value={advance} />
      <Methods />
      {owner && <Reason optional={!requireReason} />}
    </>
  );
}
type Result = Awaited<ReturnType<typeof dashboard>>;
export type Daily = Extract<Result, { bookings: unknown }>;
export type Visit = Daily["bookings"][number];
export type Setup = Extract<Result, { staff: unknown }>;
export type Report = Extract<Result, { totals: unknown }>;
export type Reply = {
  link?: string;
  slots?: Slot[];
  conflicts?: string[];
  dates?: { date: string; total: number | null }[];
  total?: number;
};
export type Run = (
  action: string,
  body: object,
  done?: (data: Reply) => void,
) => void;
export function Money({
  name = "amount",
  label,
  value = 0,
}: {
  name?: string;
  label?: string;
  value?: number;
}) {
  const { t } = useText();
  return (
    <label>
      {label || t("Amount received (Rs)", "وصول شدہ رقم (روپے)")}
      <input
        name={name}
        type="number"
        min="0"
        step=".01"
        max="10000000"
        required
        defaultValue={value / 100}
      />
    </label>
  );
}
export function Methods({
  cash = true,
  filter = false,
}: {
  cash?: boolean;
  filter?: boolean;
}) {
  const { t } = useText();
  return (
    <label>
      {t("Payment method", "ادائیگی کا طریقہ")}
      <select name="method">
        {filter && <option value="">{t("All", "تمام")}</option>}
        {cash && <option value="Cash">{t("Cash", "نقد")}</option>}
        <option value="Bank">{t("Bank transfer", "بینک ٹرانسفر")}</option>
        <option>JazzCash</option>
        <option>Easypaisa</option>
      </select>
    </label>
  );
}
export function fields(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form)) as Record<string, string>;
}
export const paisa = (s: string) => Math.round(Number(s) * 100);
export function Reason({ optional = false }: { optional?: boolean }) {
  const { t } = useText();
  return (
    <label>
      {optional
        ? t(
            "Why is the advance lower? (if applicable)",
            "کم پیشگی رقم لینے کی وجہ لکھیں",
          )
        : t("Reason", "وجہ")}
      <input name="reason" required={!optional} maxLength={180} />
    </label>
  );
}
