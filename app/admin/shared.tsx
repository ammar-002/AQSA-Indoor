"use client";
import type { dashboard } from "@/lib/dashboard";
import type { Slot } from "@/lib/calendar";
import { GuestFields, useText } from "../ui";
export const at = (n: number) =>
  String(Math.floor(n / 60) % 24).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export function mins(s: string) {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}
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
      {label || t("Received (PKR)", "وصول شدہ رقم")}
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
      {t("Method", "طریقہ")}
      <select name="method">
        {filter && <option value="">{t("All", "تمام")}</option>}
        {cash && <option>Cash</option>}
        <option>Bank</option>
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
            "Advance waiver reason, if applicable",
            "رعایت کی وجہ، اگر ضروری ہو",
          )
        : t("Reason", "وجہ")}
      <input name="reason" required={!optional} maxLength={180} />
    </label>
  );
}
