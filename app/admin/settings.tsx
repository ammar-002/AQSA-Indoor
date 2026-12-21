"use client";
import { useState } from "react";
import {
  type Setup,
  type Daily,
  type Run,
  type Reply,
  Money,
  fields,
  paisa,
} from "./shared";
import { Button, GuestFields, cash, clock, useText, Label } from "../ui";
import { shift, dateOf } from "@/lib/calendar";
import type { Settings } from "@/lib/input";
const at = (n: number) =>
  String(Math.floor(n / 60) % 24).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
function mins(s: string) {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}
function useDays() {
  const { ur } = useText();
  return ur
    ? ["اتوار", "پیر", "منگل", "بدھ", "جمعرات", "جمعہ", "ہفتہ"]
    : [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ];
}
function Rows<T>({
  items,
  blank,
  options = [],
  invalidate,
  title,
  render,
}: {
  items: T[];
  blank: T;
  options?: { label: string; value: T }[];
  invalidate: () => void;
  title: string;
  render: (v: T, i: number) => React.ReactNode;
}) {
  const [rows, set] = useState(() =>
    items.map((v, i) => ({ v, id: String(i) })),
  );
  const { t } = useText();
  return (
    <>
      <h3>{title}</h3>
      {rows.map(({ v, id }, i) => (
        <article className="settings-row" key={id}>
          {render(v, i)}
          <button
            type="button"
            onClick={() => {
              invalidate();
              set(rows.filter((r) => r.id !== id));
            }}
          >
            {t("Remove", "ہٹائیں")}
          </button>
        </article>
      ))}
      <div className="setting-actions">
        {[{ label: title, value: blank }, ...options].map(
          ({ label, value }) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                invalidate();
                set([...rows, { v: value, id: crypto.randomUUID() }]);
              }}
            >
              + {label}
            </button>
          ),
        )}
      </div>
    </>
  );
}
function ScheduleRule({
  rule: r,
  index: i,
}: {
  rule: Settings["rules"][number];
  index: number;
}) {
  const { t } = useText(),
    days = useDays();
  const [kind, setKind] = useState<string>(r.kind);
  return (
    <>
      <label>
        {t("Rule", "اصول")}
        <select
          aria-label={t("Rule", "اصول")}
          name={"kind" + i}
          value={kind}
          onChange={(event) => setKind(event.target.value)}
        >
          <option value="open">{t("Open", "کھلا")}</option>
          <option value="break">{t("Break", "وقفہ")}</option>
          <option value="rate">{t("Rate", "قیمت")}</option>
        </select>
      </label>
      <label>
        {t("Day", "دن")}
        <select name={"on" + i} defaultValue={r.on}>
          <option value="*">{t("Every day", "ہر دن")}</option>
          <option value="weekend">
            {t("Saturday & Sunday", "ہفتہ اور اتوار")}
          </option>
          {days.map((d, i) => (
            <option key={d} value={i}>
              {d}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Specific date", "خصوصی تاریخ")}
        <input
          type="date"
          name={"date" + i}
          defaultValue={r.on.length === 10 ? r.on : ""}
        />
      </label>
      <label>
        {t("Start", "آغاز")}
        <input
          required
          type="time"
          name={"start" + i}
          defaultValue={at(r.start)}
        />
      </label>
      <label>
        {t("End", "اختتام")}
        <input required type="time" name={"end" + i} defaultValue={at(r.end)} />
      </label>
      {kind === "rate" && (
        <Money
          name={"rate" + i}
          value={r.price}
          label={t("Price per slot (PKR)", "فی سلاٹ قیمت")}
        />
      )}
    </>
  );
}
export function Configuration({
  data,
  run,
  date: today,
}: {
  data: Setup;
  run: Run;
  date: string;
}) {
  const { t } = useText(),
    p = data.settings;
  const [preview, set] = useState<Reply>(),
    [date, selectDate] = useState(today),
    [draft, record] = useState<object>();
  const invalidate = () => set(undefined);
  return (
    <>
      <form
        className="venue-settings"
        onChange={invalidate}
        onSubmit={(e) => {
          e.preventDefault();
          const f = fields(e.currentTarget);
          const rules = [],
            accounts = [];
          for (let i = 0; f["kind" + i]; i++) {
            const start = mins(f["start" + i]),
              end = mins(f["end" + i]),
              kind = f["kind" + i];
            rules.push({
              kind,
              start,
              end: end <= start ? end + 1440 : end,
              on: f["date" + i] || f["on" + i],
              price: kind === "rate" ? paisa(f["rate" + i]) : undefined,
            });
          }
          for (let i = 0; f["method" + i]; i++)
            accounts.push({
              method: f["method" + i],
              number: f["number" + i],
              title: f["title" + i],
            });
          const local = (k: string) =>
            f[k + "en"] || f[k + "ur"]
              ? { en: f[k + "en"], ur: f[k + "ur"] }
              : undefined;
          const percent = f.advanceType === "percent";
          const settings = {
            rules,
            accounts,
            base: paisa(f.base),
            length: +f.length,
            window: +f.window,
            hold: +f.hold,
            advance: percent ? +f.advance : paisa(f.advance),
            percent,
            contact: f.contact,
            terms: local("terms"),
            address: local("address"),
            hours: local("hours"),
            facilities: local("facilities"),
            gallery: f.gallery.split(/\s+/).filter(Boolean),
            map: f.map || undefined,
            closed: f.closed.split(/[\s,]+/).filter(Boolean),
          };
          record(settings);
          run("preview", { settings, date }, set);
        }}
      >
        <div className="setting-actions">
          {[
            ["hours", t("Pricing & schedule", "قیمت اور شیڈول")],
            ["venue", t("Venue details", "گراؤنڈ کی تفصیل")],
            ["payments", t("Payments", "ادائیگیاں")],
            ["staff", t("Manage staff", "عملے کی ترتیب")],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                const panel = document.getElementById(id);
                if (panel instanceof HTMLDetailsElement) {
                  panel.open = true;
                  panel.querySelector("summary")?.focus();
                  panel.scrollIntoView({ block: "start" });
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <details id="hours" open={!p}>
          <summary>{t("Hours & rates", "اوقات اور نرخ")}</summary>
          <p>
            {t(
              "Set a standard price for each slot. Add a special rate for days or hours that cost more or less.",
              "ایک سلاٹ کی عام قیمت لکھیں۔ مختلف دنوں یا اوقات کے لیے خصوصی نرخ شامل کریں۔",
            )}
          </p>
          <div className="setting-grid">
            <Money
              name="base"
              value={p?.base}
              label={t("Base price per slot (PKR)", "فی وقت قیمت")}
            />
            {(
              [
                ["length", t("Minutes per slot", "سلاٹ کے منٹ"), 60, 15, 240],
                [
                  "window",
                  t("Days customers can book ahead", "بکنگ کے دن"),
                  undefined,
                  1,
                  365,
                ],
                [
                  "hold",
                  t("Minutes to submit payment proof", "ثبوت بھیجنے کے منٹ"),
                  undefined,
                  1,
                  1440,
                ],
              ] as const
            ).map(([k, title, v, min, max]) => (
              <label key={k}>
                {title}
                <input
                  type="number"
                  min={min}
                  max={max}
                  required
                  name={k}
                  defaultValue={p?.[k] ?? v}
                />
              </label>
            ))}
            <label>
              {t("Advance type", "پیشگی رقم کی قسم")}
              <select
                name="advanceType"
                defaultValue={p?.percent ? "percent" : "fixed"}
              >
                <option value="fixed">PKR</option>
                <option value="percent">%</option>
              </select>
            </label>
            <label>
              {t("Advance amount", "پیشگی رقم")}
              <input
                type="number"
                name="advance"
                required
                min=".01"
                step=".01"
                defaultValue={
                  p ? (p.percent ? p.advance : p.advance / 100) : undefined
                }
              />
            </label>
          </div>
          <p>
            {t(
              "Add a schedule rule for opening hours. Equal times mean 24 hours. An end at or before the start means next day. A date overrides the weekday. Use one rule for each interval.",
              "پہلے یا برابر اختتامی وقت کا مطلب اگلا دن ہے۔ تاریخ کو ترجیح حاصل ہے۔",
            )}
          </p>
          <Rows<Settings["rules"][number]>
            invalidate={invalidate}
            options={[
              {
                label: t("Special rate", "خصوصی نرخ"),
                value: { on: "*", kind: "rate", start: 0, end: 1440 },
              },
              {
                label: t("Break", "وقفہ"),
                value: { on: "*", kind: "break", start: 0, end: 0 },
              },
            ]}
            title={t("Schedule rule", "اوقات کا اصول")}
            items={p?.rules || []}
            blank={{ on: "*", kind: "open", start: 0, end: 0 }}
            render={(r, i) => <ScheduleRule rule={r} index={i} />}
          />
          <label>
            {t("Closed dates", "بند تاریخیں")} (YYYY-MM-DD)
            <textarea name="closed" defaultValue={p?.closed.join("\n")} />
          </label>
        </details>
        <details id="venue" open={!p}>
          <summary>{t("Venue & policy", "مقام اور شرائط")}</summary>
          <label>
            WhatsApp
            <input name="contact" required defaultValue={p?.contact} />
          </label>
          {(["terms", "address", "hours", "facilities"] as const).map(
            (k, i) => (
              <div key={k}>
                <h3>
                  {
                    [
                      t("Cancellation policy", "منسوخی کی شرائط"),
                      t("Address", "پتہ"),
                      t("Opening hours", "اوقات"),
                      t("Facilities", "سہولیات"),
                    ][i]
                  }
                </h3>
                {(["en", "ur"] as const).map((l) => (
                  <label key={l}>
                    {l === "en" ? "English" : "اردو"}
                    <textarea
                      name={k + l}
                      dir={l === "en" ? "ltr" : "rtl"}
                      required={k === "terms"}
                      maxLength={180}
                      defaultValue={p?.[k]?.[l]}
                    />
                  </label>
                ))}
              </div>
            ),
          )}
          <label>
            {t("Map URL", "نقشے کا لنک")}
            <input type="url" name="map" defaultValue={p?.map} />
          </label>
          <label>
            {t(
              "Photo URLs, first photo on home",
              "تصاویر کے لنک، پہلی تصویر ہوم پر",
            )}
            <textarea name="gallery" defaultValue={p?.gallery.join("\n")} />
          </label>
        </details>
        <details id="payments" open={!p}>
          <summary>{t("Payment accounts", "ادائیگی کے اکاؤنٹس")}</summary>
          <Rows<Settings["accounts"][number]>
            invalidate={invalidate}
            title={t("Payment account", "ادائیگی اکاؤنٹ")}
            items={p?.accounts || []}
            blank={{ method: "Bank", title: "", number: "" }}
            render={(a, i) => (
              <>
                <label>
                  {t("Method", "طریقہ")}
                  <select name={"method" + i} defaultValue={a.method}>
                    <option>Bank</option>
                    <option>JazzCash</option>
                    <option>Easypaisa</option>
                  </select>
                </label>
                <label>
                  {t("Account title", "اکاؤنٹ کا نام")}
                  <input name={"title" + i} required defaultValue={a.title} />
                </label>
                <label>
                  {t("Number", "نمبر")}
                  <input name={"number" + i} required defaultValue={a.number} />
                </label>
              </>
            )}
          />
        </details>
        <div className="setting-actions">
          <label>
            {t("Preview date", "جائزے کی تاریخ")}
            <input
              type="date"
              required
              value={date}
              onChange={(e) => selectDate(e.target.value)}
            />
          </label>
          <Button primary>{t("Preview", "جائزہ")}</Button>
        </div>
        {preview && (
          <article>
            <h3>
              {t(
                "Check slots before saving",
                "محفوظ کرنے سے پہلے اوقات دیکھیں",
              )}
            </h3>
            {!preview.slots?.length && (
              <p className="warn">
                {t(
                  "No slots on this date. Check opening hours and breaks.",
                  "اس تاریخ پر سلاٹ نہیں ہیں۔ اوقات اور وقفے دیکھیں۔",
                )}
              </p>
            )}
            {preview.conflicts?.map((ref) => (
              <p key={ref} className="warn">
                {t("Closure conflict", "بندش کا ٹکراؤ")} {ref}
              </p>
            ))}
            {preview.slots?.map((s) => (
              <p key={s.start}>
                {clock(s.start)} · {cash(s.price)} · <Label code={s.state} />
              </p>
            ))}
            <Button
              primary
              type="button"
              onClick={() =>
                run("settings", { settings: draft, date }, () => set(undefined))
              }
            >
              {t("Save settings", "محفوظ کریں")}
            </Button>
          </article>
        )}
      </form>
      <details id="staff">
        <summary>{t("Staff", "عملہ")}</summary>
        {data.staff.map((s) => (
          <div key={s.id} className="row my-2">
            {s.login} {s.owner ? "★" : ""}
            {s.id !== data.actor.id && (
              <button onClick={() => run("toggle", { id: s.id })}>
                {s.active ? t("Disable", "بند کریں") : t("Enable", "فعال کریں")}
              </button>
            )}
          </div>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = fields(form);
            run("staff", { ...f, owner: !!f.owner }, () => form.reset());
          }}
        >
          <label>
            {t("Login", "نام")}
            <input name="login" required />
          </label>
          <label>
            {t("Password · 12+ characters", "پاس ورڈ · کم از کم ۱۲ حروف")}
            <input
              type="password"
              name="password"
              required
              minLength={12}
              autoComplete="new-password"
            />
          </label>
          <label className="row">
            <input name="owner" type="checkbox" />
            {t("Owner", "مالک")}
          </label>
          <button>{t("Add staff", "عملہ شامل کریں")}</button>
        </form>
      </details>
      <p>
        {t(
          "Install from your browser menu or Share → Add to Home Screen.",
          "براؤزر مینو یا شیئر سے ہوم اسکرین پر شامل کریں۔",
        )}
      </p>
    </>
  );
}
type Schedule = {
  name: string;
  phone: string;
  time: number;
  count: number;
  to: string;
  weekdays: number[];
  monthly: boolean;
};
export function Recurring({
  run,
  date,
  group,
}: {
  run: Run;
  date: string;
  group?: Daily["groups"][number];
}) {
  const { lang, t } = useText(),
    days = useDays(),
    [preview, set] = useState<Reply>(),
    [draft, save] = useState<object>();
  const v = group?.schedule as Schedule | undefined;
  return (
    <details>
      <summary>
        {group
          ? t("Edit future visits or extend", "آئندہ اوقات بدلیں یا بڑھائیں")
          : t("Weekly group", "ہفتہ وار گروپ")}
      </summary>
      <form
        onChange={() => set(undefined)}
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget),
            f = fields(e.currentTarget);
          const body = {
            name: f.name,
            phone: f.phone,
            lang,
            from: f.from,
            to: f.to,
            time: mins(f.time),
            monthly: !!f.monthly,
            weekdays: form.getAll("days").map(Number),
            count: +f.count,
            exclude: f.exclude.split(/[\s,]+/).filter(Boolean),
            series: group?.id,
          };
          save(body);
          run("previewSeries", { ...body, expected: 0 }, set);
        }}
      >
        {v ? (
          <>
            <label>
              {t("Name", "نام")}
              <input name="name" defaultValue={v.name} required />
            </label>
            <label>
              WhatsApp
              <input name="phone" defaultValue={v.phone} required />
            </label>
            <p>
              {t(
                "All confirmed visits from the start date will be replaced. To extend only, start after the previous end.",
                "آغاز سے تمام آئندہ بکنگ بدلیں گی۔ توسیع کے لیے آخری تاریخ کے بعد شروع کریں۔",
              )}{" "}
              {v.to}
            </p>
          </>
        ) : (
          <GuestFields />
        )}
        <label>
          {t("Start date", "شروع")}
          <input type="date" name="from" defaultValue={date} required />
        </label>
        <label>
          {t("Through", "تک")}
          <input type="date" name="to" required defaultValue={v?.to} />
        </label>
        {days.map((d, i) => (
          <label className="row" key={i}>
            {d}
            <input
              name="days"
              type="checkbox"
              value={i}
              defaultChecked={v?.weekdays.includes(i)}
            />
          </label>
        ))}
        <label>
          {t("Start time", "وقت")}
          <input
            type="time"
            name="time"
            defaultValue={v && at(v.time)}
            required
          />
        </label>
        <label>
          {t("Slots per visit", "فی دورہ اوقات")}
          <input
            type="number"
            min="1"
            max="24"
            required
            name="count"
            defaultValue={v?.count || 1}
          />
        </label>
        <label className="row">
          {t("Monthly billing", "ماہانہ حساب")}
          <input type="checkbox" name="monthly" defaultChecked={v?.monthly} />
        </label>
        <label>
          {t("Exclude dates", "خارج تاریخیں")} (YYYY-MM-DD)
          <textarea name="exclude" />
        </label>
        <button>{t("Preview visits", "دورے دیکھیں")}</button>
        {preview?.dates && (
          <article>
            {preview.dates.map((r) => (
              <p key={r.date}>
                {r.date} ·{" "}
                {r.total === null ? t("Conflict", "ٹکراؤ") : cash(r.total)}
              </p>
            ))}
            <Button
              primary
              type="button"
              disabled={!preview.total || preview.dates.some((r) => !r.total)}
              onClick={() => {
                if (
                  confirm(preview.dates!.length + " · " + cash(preview.total!))
                )
                  run("series", { ...draft, expected: preview.total }, () =>
                    set(undefined),
                  );
              }}
            >
              {t("Confirm", "تصدیق")} · {cash(preview.total!)}
            </Button>
          </article>
        )}
      </form>
    </details>
  );
}
