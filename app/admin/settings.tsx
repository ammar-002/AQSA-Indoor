"use client";
import { useEffect, useRef, useState } from "react";
import {
  type Setup,
  type Daily,
  type Run,
  type Reply,
  Money,
  fields,
  paisa,
} from "./shared";
import {
  ErrorText,
  Button,
  GuestFields,
  cash,
  clock,
  useText,
  Label,
} from "../ui";
import { shift, dateOf } from "@/lib/calendar";
import { config, type Settings } from "@/lib/input";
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
  edits,
  setEdits,
  action,
  busy,
  error,
  clearError,
}: {
  data: Setup;
  run: Run;
  date: string;
  edits: string[];
  setEdits: (value: string[]) => void;
  action: string;
  busy: boolean;
  error: string;
  clearError: () => void;
}) {
  const { t } = useText(),
    p = data.settings;
  const sections = [
    ["hours", t("Pricing & schedule", "قیمت اور شیڈول")],
    ["venue", t("Venue details", "گراؤنڈ کی تفصیل")],
    ["payments", t("Payments", "ادائیگیاں")],
    ["staff", t("Manage staff", "عملے کی ترتیب")],
  ] as const;
  const [active, select] = useState("hours"),
    [preview, set] = useState<Reply>(),
    [date, selectDate] = useState(today),
    [draft, record] = useState<Settings>(),
    [savedAt, saved] = useState<number>(),
    [staffResult, staffSaved] = useState(""),
    [invalid, flag] = useState(false);
  const review = useRef<HTMLElement>(null);
  const staff = active === "staff";
  const changed = sections.filter(
    ([id]) => id !== "staff" && edits.includes(id),
  );
  const staffAction = action === "toggle" || action === "staff";
  const failed = error && staff === staffAction;
  function switchTo(id: string) {
    select(id);
    window.scrollTo(0, 0);
  }
  function invalidate() {
    if (!edits.includes(active)) setEdits([...edits, active]);
    if (staff === staffAction) clearError();
    if (staff) {
      staffSaved("");
      return;
    }
    flag(false);
    set(undefined);
  }
  function showProblem(input: HTMLInputElement | HTMLTextAreaElement) {
    const section = input.closest("[data-editor]");
    if (section) select(section.id);
    flag(true);
    requestAnimationFrame(() => {
      input.focus();
      input.scrollIntoView({ block: "center" });
      input.reportValidity();
    });
  }
  useEffect(() => {
    if (preview) review.current?.focus();
  }, [preview]);
  function statusText() {
    if (busy)
      return action === "preview"
        ? t("Checking slots…", "اوقات دیکھ رہے ہیں…")
        : t("Saving…", "محفوظ ہو رہا ہے…");
    if (failed)
      return action === "preview"
        ? t("Preview failed", "جائزہ نہیں بن سکا")
        : t("Save not confirmed", "محفوظ ہونے کی تصدیق نہیں ہوئی");
    if (staff)
      return edits.includes("staff")
        ? t("Staff form not saved", "عملے کا فارم محفوظ نہیں ہوا")
        : staffResult || t("Staff access", "عملے کی رسائی");
    if (invalid)
      return t("Check the highlighted field", "نمایاں خانہ چیک کریں");
    if (changed.length)
      return t("Unsaved changes", "تبدیلیاں محفوظ نہیں ہوئیں");
    if (savedAt) return t("Saved", "محفوظ ہو گیا") + " · " + clock(savedAt);
    return p
      ? t("No changes", "کوئی تبدیلی نہیں")
      : t("Setup incomplete", "ترتیبات نامکمل ہیں");
  }
  return (
    <>
      <div
        className="section-picker"
        role="group"
        aria-label={t("Settings sections", "ترتیبات کے حصے")}
      >
        {sections.map(([id, title], index) => (
          <button
            key={id}
            type="button"
            aria-controls={id}
            aria-pressed={active === id}
            onClick={() => switchTo(id)}
          >
            <span aria-hidden="true">{index + 1}</span>
            {title}
            {edits.includes(id) && <i aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div className="edit-status" role="status" aria-live="polite">
        <div className="row">
          <strong>{sections.find(([id]) => id === active)?.[1]}</strong>
          <b
            className={
              failed ||
              (invalid && !staff) ||
              edits.includes(active) ||
              (!staff && changed.length)
                ? "warn"
                : "accent"
            }
          >
            {statusText()}
          </b>
        </div>
        {changed.length > 0 && (
          <small>
            {t("Pending", "باقی")} ·{" "}
            {changed.map(([, title]) => title).join(" / ")}
          </small>
        )}
        {failed && <ErrorText error={error} />}
      </div>
      <form
        className="venue-settings"
        hidden={staff}
        noValidate
        onChange={(e) => {
          if (
            !(e.target instanceof HTMLInputElement) ||
            e.target.name !== "previewDate"
          )
            invalidate();
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const problem = form.querySelector<
            HTMLInputElement | HTMLTextAreaElement
          >("input:invalid,textarea:invalid");
          if (problem) {
            showProblem(problem);
            return;
          }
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

          const checked = config.safeParse(settings);
          if (!checked.success) {
            const [key, index, field] = checked.error.issues[0].path;
            const name =
              key === "accounts"
                ? String(field || "title") + String(index ?? 0)
                : key === "rules"
                  ? "start" + String(index ?? 0)
                  : ["address", "terms", "facilities", "hours"].includes(
                        String(key),
                      )
                    ? String(key) + String(index ?? "en")
                    : String(key ?? "advance");
            const input = form.elements.namedItem(name);
            if (
              input instanceof HTMLInputElement ||
              input instanceof HTMLTextAreaElement
            ) {
              input.setCustomValidity(
                key === "contact"
                  ? t(
                      "Enter a Pakistani mobile number, for example 03001234567.",
                      "پاکستانی موبائل نمبر لکھیں، مثال 03001234567۔",
                    )
                  : key === undefined
                    ? t(
                        "Percentage cannot exceed 100.",
                        "فیصد 100 سے زیادہ نہیں ہو سکتا۔",
                      )
                    : key === "gallery" || key === "map"
                      ? t(
                          "Use a full link starting with https://",
                          "مکمل https:// لنک درج کریں۔",
                        )
                      : t(
                          "Check this value. Enter valid details before previewing.",
                          "درست معلومات درج کریں۔",
                        ),
              );
              form.addEventListener(
                "input",
                () => input.setCustomValidity(""),
                { once: true },
              );
              showProblem(input);
            }
            return;
          }
          flag(false);
          record(checked.data);
          run("preview", { settings: checked.data, date }, set);
        }}
      >
        <section
          className="panel"
          data-editor
          id="hours"
          hidden={active !== "hours"}
        >
          <h2>{t("Hours & rates", "اوقات اور نرخ")}</h2>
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
        </section>
        <section
          className="panel"
          data-editor
          id="venue"
          hidden={active !== "venue"}
        >
          <h2>{t("Venue & policy", "مقام اور شرائط")}</h2>
          <p>
            {t(
              "Enter WhatsApp and your cancellation policy in both languages. Other details are optional. Fill both languages for each detail you add.",
              "واٹس ایپ نمبر اور دونوں زبانوں میں منسوخی کی شرائط لکھیں۔ باقی تفصیل اختیاری ہے، ہر تفصیل دونوں زبانوں میں لکھیں۔",
            )}
          </p>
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
        </section>
        <section
          className="panel"
          data-editor
          id="payments"
          hidden={active !== "payments"}
        >
          <h2>{t("Payment accounts", "ادائیگی کے اکاؤنٹس")}</h2>
          <p>
            {t(
              "Customers need a payment account to book online. Removing all accounts closes online booking.",
              "آن لائن بکنگ کے لیے ادائیگی کا اکاؤنٹ ضروری ہے۔ تمام اکاؤنٹ ہٹانے سے آن لائن بکنگ بند ہو جائے گی۔",
            )}
          </p>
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
        </section>

        <div className="row editor-next">
          {active !== "hours" && (
            <button
              type="button"
              onClick={() => switchTo(active === "venue" ? "hours" : "venue")}
            >
              {t("Back", "واپس")}
            </button>
          )}
          {active !== "payments" && (
            <button
              type="button"
              onClick={() =>
                switchTo(active === "hours" ? "venue" : "payments")
              }
            >
              {t("Next", "اگلا")} · {sections[active === "hours" ? 1 : 2][1]}
            </button>
          )}
        </div>
        <p>
          {t(
            "Preview the selected day, then save all venue changes together. Staff access is managed separately.",
            "منتخب دن کا جائزہ لیں، پھر گراؤنڈ کی تمام تبدیلیاں اکٹھی محفوظ کریں۔ عملے کی رسائی الگ ہے۔",
          )}
        </p>
        <div className="setting-actions">
          <label>
            {t("Preview date", "جائزے کی تاریخ")}
            <input
              name="previewDate"
              type="date"
              required
              value={date}
              onChange={(e) => {
                selectDate(e.target.value);
                set(undefined);
                flag(false);
              }}
            />
          </label>
          <Button primary>{t("Preview", "جائزہ")}</Button>
        </div>
        {preview && (
          <article ref={review} tabIndex={-1} className="review-settings">
            <strong>
              {t("Preview only", "صرف جائزہ")} · <bdi>{date}</bdi>
            </strong>
            <p>
              {t(
                "Saving updates the venue schedule across all dates.",
                "محفوظ کرنے سے تمام تاریخوں پر تبدیلی لاگو ہوگی۔",
              )}
            </p>
            {draft && (
              <p>
                {cash(draft.base)} / {draft.length} {t("min", "منٹ")} ·{" "}
                {draft.accounts.length}{" "}
                {t("payment accounts", "ادائیگی اکاؤنٹس")}
              </p>
            )}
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
              disabled={!changed.length && !!p}
              primary
              type="button"
              onClick={() =>
                run("settings", { settings: draft, date }, () => {
                  set(undefined);
                  setEdits(edits.filter((id) => id === "staff"));
                  saved(Date.now());
                  window.scrollTo(0, 0);
                })
              }
            >
              {t("Save settings", "محفوظ کریں")}
            </Button>
          </article>
        )}
      </form>
      <section id="staff" className="panel" hidden={!staff}>
        <h2>{t("Staff", "عملہ")}</h2>
        {data.staff.map((s) => (
          <div key={s.id} className="row my-2">
            {s.login} {s.owner ? "★" : ""}
            {s.id !== data.actor.id && (
              <button
                onClick={() =>
                  run("toggle", { id: s.id }, () =>
                    staffSaved(
                      t("Staff access updated", "عملے کی رسائی تبدیل ہو گئی"),
                    ),
                  )
                }
              >
                {s.active ? t("Disable", "بند کریں") : t("Enable", "فعال کریں")}
              </button>
            )}
          </div>
        ))}
        <form
          onChange={invalidate}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = fields(form);
            run("staff", { ...f, owner: !!f.owner }, () => {
              form.reset();
              setEdits(edits.filter((id) => id !== "staff"));
              staffSaved(t("Staff member added", "عملہ شامل ہو گیا"));
            });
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
      </section>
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
