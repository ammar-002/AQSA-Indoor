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
import { Icon } from "./overview";
import { at, mins } from "../custom-hours";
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
  hint,
  invalidate,
  title,
  render,
}: {
  items: T[];
  blank: T;
  hint?: (items: T[]) => React.ReactNode;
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
      {hint?.(rows.map((row) => row.v))}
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
  index: string;
}) {
  const { t } = useText(),
    days = useDays();
  const kind = r.kind;
  const [specific, setSpecific] = useState(r.on.length === 10);
  const [allDay, setAllDay] = useState(r.start === 0 && r.end === 1440);
  const [start, setStart] = useState(r.end ? at(r.start) : "");
  const [end, setEnd] = useState(r.end ? at(r.end) : "");
  return (
    <>
      <input type="hidden" name={"kind" + i} value={kind} />
      <strong className="rule-label">
        {kind === "rate"
          ? t("Special price", "خاص قیمت")
          : kind === "open"
            ? t("Open", "کھلا")
            : t("Break", "وقفہ")}
      </strong>
      <label>
        {t("Day", "دن")}
        <select
          name={"on" + i}
          defaultValue={specific ? "date" : r.on}
          onChange={(e) => setSpecific(e.target.value === "date")}
        >
          <option value="*">{t("Every day", "ہر دن")}</option>
          <option value="weekend">
            {t("Saturday & Sunday", "ہفتہ اور اتوار")}
          </option>
          {days.map((d, i) => (
            <option key={d} value={i}>
              {d}
            </option>
          ))}
          <option value="date">{t("One date only", "صرف ایک تاریخ")}</option>
        </select>
      </label>

      {specific && (
        <label>
          {t("Specific date", "خصوصی تاریخ")}
          <input
            type="date"
            required
            name={"date" + i}
            defaultValue={r.on.length === 10 ? r.on : ""}
          />
        </label>
      )}
      <label className="row">
        <input
          type="checkbox"
          checked={allDay}
          onChange={(e) => setAllDay(e.target.checked)}
        />
        {t("24 hours", "۲۴ گھنٹے")}
      </label>
      {allDay ? (
        <>
          <input type="hidden" name={"start" + i} value="00:00" />
          <input type="hidden" name={"end" + i} value="00:00" />
        </>
      ) : (
        <>
          <label>
            {kind === "open"
              ? t("Opens at", "کھلنے کا وقت")
              : t("Start time", "شروع کا وقت")}
            <input
              required
              type="time"
              name={"start" + i}
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            {kind === "open"
              ? t("Closes at", "بند ہونے کا وقت")
              : t("End time", "ختم ہونے کا وقت")}
            <input
              required
              type="time"
              name={"end" + i}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          {start && end && end <= start && (
            <small className="warn">
              {end === start
                ? t("Full 24 hours", "پورے ۲۴ گھنٹے")
                : t("Ends next day", "اگلے دن تک")}
            </small>
          )}
        </>
      )}
      {kind === "rate" && (
        <Money
          name={"rate" + i}
          value={r.price}
          label={t("Price per slot (Rs)", "فی سلاٹ قیمت (روپے)")}
        />
      )}
    </>
  );
}
export function Configuration({
  data,
  run,
  date: today,
  initialSection,
  edits,
  setEdits,
  action,
  busy,
  error,
  clearError,
}: {
  data: Setup;
  initialSection: string;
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
    ["hours", t("Opening hours", "اوقات"), t("Opening hours", "اوقات کار")],
    [
      "pricing",
      t("Prices", "قیمتیں"),
      t("Prices & advance", "قیمتیں اور پیشگی رقم"),
    ],
    [
      "venue",
      t("Indoor details", "انڈور کی تفصیل"),
      t("Indoor details & rules", "انڈور کی تفصیل اور اصول"),
    ],
    [
      "payments",
      t("Payment accounts", "ادائیگی کے اکاؤنٹس"),
      t("Payment accounts", "ادائیگی کے اکاؤنٹس"),
    ],
    ["staff", t("Manage staff", "عملے کی ترتیب"), t("Staff", "عملہ")],
  ] as const;
  const [active, select] = useState(initialSection),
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
  function showProblem(
    input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  ) {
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
        : t("Couldn’t confirm save", "محفوظ ہونے کی تصدیق نہیں ہوئی");
    if (staff)
      return edits.includes("staff")
        ? t("Staff form not saved", "عملے کا فارم محفوظ نہیں ہوا")
        : staffResult || t("Staff accounts", "عملے کے اکاؤنٹ");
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
        {sections.map(([id, title]) => (
          <button
            key={id}
            type="button"
            aria-controls={id}
            aria-pressed={active === id}
            onClick={() => switchTo(id)}
          >
            <Icon name={id} />
            {title}
            {edits.includes(id) && <i aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div className="edit-status" role="status" aria-live="polite">
        <div className="row">
          <div>
            <h2>{sections.find(([id]) => id === active)?.[2]}</h2>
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
          {!staff && (
            <Button
              primary
              type="submit"
              form="venue-editor"
              name="intent"
              value="save"
              disabled={busy || !changed.length}
              className="save-settings"
            >
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="m4 12 5 5L20 6" />
              </svg>
              {busy && action === "settings"
                ? t("Saving…", "محفوظ ہو رہا ہے…")
                : t("Save settings", "محفوظ کریں")}
            </Button>
          )}
        </div>
        {changed.some(([id]) => id !== active) && (
          <div className="pending-settings">
            <span>
              {staff
                ? t("Unsaved settings", "غیر محفوظ ترتیبات")
                : t("Save includes", "ساتھ محفوظ ہوں گے")}
            </span>
            {changed
              .filter(([id]) => id !== active)
              .map(([id, title]) => (
                <button
                  type="button"
                  key={id}
                  aria-controls={id}
                  aria-label={
                    t("Review changes in ", "تبدیلیاں دیکھیں، ") + title
                  }
                  onClick={() => switchTo(id)}
                >
                  {title}
                </button>
              ))}
          </div>
        )}
        {failed && <ErrorText error={error} />}
      </div>
      <form
        id="venue-editor"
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
          const submitter = (e.nativeEvent as SubmitEvent).submitter;
          const saving =
            submitter instanceof HTMLButtonElement &&
            submitter.value === "save";
          if (saving && !changed.length) return;
          const problem = form.querySelector<
            HTMLInputElement | HTMLTextAreaElement
          >("input:invalid,textarea:invalid,select:invalid");
          if (problem) {
            showProblem(problem);
            return;
          }
          const f = fields(e.currentTarget);
          const rules = [],
            accounts = [];
          const ruleIds = Object.keys(f)
            .filter((k) => /^kindr?\d+$/.test(k))
            .map((k) => k.slice(4));
          for (const i of ruleIds) {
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
                  ? "on" + ruleIds[Number(index ?? 0)]
                  : ["address", "terms", "facilities", "hours"].includes(
                        String(key),
                      )
                    ? String(key) + String(index ?? "en")
                    : String(key ?? "advance");
            const input = form.elements.namedItem(name);
            if (
              input instanceof HTMLSelectElement ||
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
          if (saving) {
            const next = checked.data;
            const warnings = [];
            if (!next.rules.some((rule) => rule.kind === "open"))
              warnings.push(
                t(
                  "No opening hours. Customers will see no slots.",
                  "اوقات نہیں ہیں، سلاٹ دستیاب نہیں ہوں گے۔",
                ),
              );
            if (!next.accounts.length)
              warnings.push(
                t(
                  "Online booking will be closed without a payment account.",
                  "ادائیگی کا اکاؤنٹ نہ ہونے سے آن لائن بکنگ بند ہوگی۔",
                ),
              );
            if (next.closed.some((day) => !p?.closed.includes(day)))
              warnings.push(
                t(
                  "Existing bookings on closed dates will remain. Preview to check conflicts.",
                  "بند تاریخوں پر موجودہ بکنگ برقرار رہیں گی۔ جائزہ لیں۔",
                ),
              );
            if (
              warnings.length &&
              !window.confirm(
                [...warnings, t("Save anyway?", "پھر بھی محفوظ کریں؟")].join(
                  "\n",
                ),
              )
            )
              return;
            run("settings", { settings: next, date: today }, () => {
              set(undefined);
              setEdits(edits.filter((id) => id === "staff"));
              saved(Date.now());
            });
            return;
          }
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
          <Rows<Settings["rules"][number]>
            invalidate={invalidate}
            title={t("Add opening hours", "اوقات شامل کریں")}
            options={[
              {
                label: t("Break", "وقفہ"),
                value: { on: "*", kind: "break", start: 0, end: 0 },
              },
            ]}
            items={p?.rules.filter((r) => r.kind !== "rate") || []}
            blank={{ on: "*", kind: "open", start: 0, end: 0 }}
            hint={(rules) =>
              rules.some((r) => r.kind === "open") ? (
                <p>
                  {t(
                    "Use a separate row for each time range.",
                    "ہر وقت کے لیے الگ قطار استعمال کریں۔",
                  )}
                </p>
              ) : (
                <div className="setup-note">
                  <strong>{t("No opening hours", "اوقات درج نہیں ہیں")}</strong>
                  <p>
                    {t(
                      "Customers need opening hours to see slots. Add your times or choose 24 hours, then save.",
                      "سلاٹ دکھانے کے لیے اوقات درج کریں یا ۲۴ گھنٹے منتخب کریں، پھر محفوظ کریں۔",
                    )}
                  </p>
                </div>
              )
            }
            render={(r, i) => <ScheduleRule rule={r} index={String(i)} />}
          />
          <label>
            {t("Dates to close", "ان تاریخوں پر بند رکھیں")}
            <textarea
              placeholder={
                t("One date per line, e.g. ", "ہر سطر میں ایک تاریخ، مثلاً ") +
                date
              }
              name="closed"
              defaultValue={p?.closed.join("\n")}
            />
          </label>
        </section>
        <section
          className="panel"
          data-editor
          id="pricing"
          hidden={active !== "pricing"}
        >
          <p>
            {t(
              "Special prices replace the usual price on the days or times you choose.",
              "منتخب دنوں یا اوقات میں عام قیمت کی جگہ خاص قیمت لگے گی۔",
            )}
          </p>
          <div className="setting-grid">
            <Money
              name="base"
              value={p?.base}
              label={t("Usual price per slot (Rs)", "فی سلاٹ عام قیمت (روپے)")}
            />
            {(
              [
                [
                  "length",
                  t("Slot length (minutes)", "سلاٹ کا دورانیہ (منٹ)"),
                  60,
                  15,
                  240,
                ],
                [
                  "window",
                  t("Days customers can book ahead", "بکنگ کے دن"),
                  undefined,
                  1,
                  365,
                ],
                [
                  "hold",
                  t(
                    "Time to send receipt (minutes)",
                    "رسید بھیجنے کا وقت (منٹ)",
                  ),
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
              {t("How to set the advance", "پیشگی رقم کیسے طے کریں؟")}
              <select
                name="advanceType"
                defaultValue={p?.percent ? "percent" : "fixed"}
              >
                <option value="fixed">
                  {t("Fixed amount (Rs)", "مقررہ رقم (روپے)")}
                </option>
                <option value="percent">
                  {t("Percentage (%)", "فیصد (%)")}
                </option>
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
          <h3>{t("Special prices", "خاص قیمتیں")}</h3>
          <Rows<Settings["rules"][number]>
            invalidate={invalidate}
            title={t("Special price", "خاص قیمت")}
            items={p?.rules.filter((r) => r.kind === "rate") || []}
            blank={{ on: "*", kind: "rate", start: 0, end: 1440 }}
            render={(r, i) => <ScheduleRule rule={r} index={"r" + i} />}
          />
        </section>{" "}
        <section
          className="panel"
          data-editor
          id="venue"
          hidden={active !== "venue"}
        >
          <p>
            {t(
              "Add your WhatsApp number. Write the cancellation policy and any other details in English and Urdu.",
              "واٹس ایپ نمبر لکھیں۔ منسوخی کے اصول اور دیگر تفصیل انگریزی اور اردو دونوں میں لکھیں۔",
            )}
          </p>
          <label>
            {t("WhatsApp number", "واٹس ایپ نمبر")}
            <input name="contact" required defaultValue={p?.contact} />
          </label>
          {(["terms", "address", "hours", "facilities"] as const).map(
            (k, i) => (
              <div key={k} className="language-pair">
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
            {t("Google Maps link", "گوگل میپس کا لنک")}
            <input type="url" name="map" defaultValue={p?.map} />
          </label>
          <label>
            {t(
              "Photo links (first photo shows on homepage)",
              "تصاویر کے لنک (پہلی تصویر ہوم پیج پر دکھے گی)",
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
                  {t("Payment method", "ادائیگی کا طریقہ")}
                  <select name={"method" + i} defaultValue={a.method}>
                    <option value="Bank">
                      {t("Bank transfer", "بینک ٹرانسفر")}
                    </option>
                    <option>JazzCash</option>
                    <option>Easypaisa</option>
                  </select>
                </label>
                <label>
                  {t("Account holder’s name", "اکاؤنٹ ہولڈر کا نام")}
                  <input name={"title" + i} required defaultValue={a.title} />
                </label>
                <label>
                  {t("Account number", "اکاؤنٹ نمبر")}
                  <input name={"number" + i} required defaultValue={a.number} />
                </label>
              </>
            )}
          />
        </section>
        <div className="editor-footer">
          <small>
            {t(
              "Save settings updates all sections you changed.",
              "محفوظ کرنے سے تمام تبدیل شدہ حصے اپ ڈیٹ ہوں گے۔",
            )}
          </small>
          <div className="setting-actions">
            <label>
              {t("Preview date", "جائزے کی تاریخ")}
              <input
                name="previewDate"
                type="date"
                value={date}
                onChange={(e) => {
                  selectDate(e.target.value);
                  set(undefined);
                  flag(false);
                }}
              />
            </label>
            <Button
              type="submit"
              name="intent"
              value="preview"
              disabled={!date}
            >
              {t("Preview", "جائزہ")}
            </Button>
          </div>
        </div>
        {preview && (
          <article ref={review} tabIndex={-1} className="review-settings">
            <strong>
              {t("Preview only", "صرف جائزہ، تبدیلی محفوظ نہیں ہوئی")} ·{" "}
              <bdi>{date}</bdi>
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
                {t("Booking on a closed date", "بند تاریخ پر بکنگ موجود ہے")}{" "}
                {ref}
              </p>
            ))}
            {preview.slots?.map((s) => (
              <p key={s.start}>
                {clock(s.start)} · {cash(s.price)} · <Label code={s.state} />
              </p>
            ))}
          </article>
        )}
      </form>
      <section id="staff" className="panel" hidden={!staff}>
        {data.staff.map((s) => (
          <div key={s.id} className="row my-2">
            {s.login} {s.owner ? "★" : ""}
            {s.id !== data.actor.id && (
              <button
                onClick={() =>
                  run(
                    "toggle",
                    { id: s.id, version: s.version, active: !s.active },
                    () =>
                      staffSaved(
                        t("Staff access updated", "عملے کی رسائی تبدیل ہو گئی"),
                      ),
                  )
                }
              >
                {s.active
                  ? t("Block sign-in", "لاگ ان روکیں")
                  : t("Allow sign-in", "لاگ ان کی اجازت دیں")}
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
            {t("Username", "صارف کا نام")}
            <input name="login" required />
          </label>
          <label>
            {t(
              "Password (at least 12 characters)",
              "پاس ورڈ (کم از کم ۱۲ حروف)",
            )}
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
            {t("Give full owner access", "مالک کے تمام اختیارات دیں")}
          </label>
          <button>{t("Add staff member", "عملے کا نیا رکن شامل کریں")}</button>
        </form>
      </section>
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
  slotMinutes,
  run,
  date,
  group,
}: {
  run: Run;
  date: string;
  slotMinutes: number;
  group?: Daily["groups"][number];
}) {
  const { lang, t } = useText(),
    days = useDays(),
    [preview, set] = useState<Reply>(),
    [draft, save] = useState<object>();
  const v = group?.schedule as Schedule | undefined;
  const durationCount = Math.min(24, Math.floor(1440 / slotMinutes));
  return (
    <details>
      <summary>
        {group
          ? t(
              "Change or extend regular bookings",
              "آئندہ بکنگ بدلیں یا بڑھائیں",
            )
          : t("Regular bookings", "باقاعدہ بکنگ")}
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
            monthly: v?.monthly ?? f.monthly === "monthly",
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
              {t("WhatsApp number", "واٹس ایپ نمبر")}
              <input name="phone" defaultValue={v.phone} required />
            </label>
            <p>
              {t(
                "This replaces bookings from the start date. To add more dates only, start after",
                "پہلی تاریخ سے بکنگ بدل جائے گی۔ صرف نئی تاریخیں شامل کرنے کے لیے اس تاریخ کے بعد شروع کریں",
              )}{" "}
              {v.to}
            </p>
          </>
        ) : (
          <GuestFields />
        )}
        <label>
          {t("Start date", "پہلی تاریخ")}
          <input type="date" name="from" defaultValue={date} required />
        </label>
        <label>
          {t("End date", "آخری تاریخ")}
          <input type="date" name="to" required defaultValue={v?.to} />
        </label>
        <fieldset>
          <legend>
            {t("Repeat every week on", "ہر ہفتے ان دنوں میں بکنگ کریں")}
          </legend>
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
        </fieldset>
        <label>
          {t("Start time", "شروع کا وقت")}
          <input
            type="time"
            name="time"
            defaultValue={v && at(v.time)}
            required
          />
        </label>
        <label>
          {t("How long each time?", "ہر بار کتنی دیر؟")}
          <select
            name="count"
            defaultValue={
              v?.count && v.count > durationCount ? "" : (v?.count ?? 1)
            }
            required
          >
            {v && v.count > durationCount && (
              <option value="" disabled>
                {t("Choose a shorter time", "کم دورانیہ چنیں")}
              </option>
            )}
            {Array.from({ length: durationCount }, (_, i) => {
              const minutes = (i + 1) * slotMinutes;
              return (
                <option key={i} value={i + 1}>
                  {minutes % 60 === 0
                    ? t(
                        minutes === 60 ? "1 hour" : minutes / 60 + " hours",
                        minutes / 60 + (minutes === 60 ? " گھنٹہ" : " گھنٹے"),
                      )
                    : t(minutes + " minutes", minutes + " منٹ")}
                </option>
              );
            })}
          </select>
        </label>
        <label>
          {t("Payment schedule", "ادائیگی کب ہوگی؟")}
          <select
            name="monthly"
            disabled={!!v}
            defaultValue={v?.monthly ? "monthly" : "visit"}
          >
            <option value="visit">
              {t("Each time they play", "ہر بار کھیلنے پر")}
            </option>
            <option value="monthly">{t("Monthly", "ہر مہینے")}</option>
          </select>
        </label>
        <label>
          {t("Dates to skip (optional)", "یہ تاریخیں چھوڑ دیں (اختیاری)")}
          <textarea
            name="exclude"
            placeholder={
              t("One date per line, e.g. ", "ہر سطر میں ایک تاریخ، مثلاً ") +
              date
            }
          />
        </label>
        <button>
          {t("Check dates & prices", "تاریخیں اور قیمتیں دیکھیں")}
        </button>
        {preview?.dates && (
          <article>
            {preview.dates.length === 0 && (
              <p role="status">
                {t(
                  "No dates match. Check the days and dates you picked.",
                  "کوئی تاریخ نہیں ملی۔ منتخب دن اور تاریخیں چیک کریں۔",
                )}
              </p>
            )}
            {preview.dates.some((r) => r.total === null) && (
              <p role="alert">
                {t(
                  "Choose a different time or add the unavailable dates to Dates to skip.",
                  "دوسرا وقت چنیں یا غیر دستیاب تاریخیں چھوڑ دیں۔",
                )}
              </p>
            )}
            {preview.dates.map((r) => (
              <p key={r.date}>
                {r.date} ·{" "}
                {r.total === null
                  ? t("Time unavailable", "وقت دستیاب نہیں")
                  : cash(r.total)}
              </p>
            ))}
            <Button
              primary
              type="button"
              disabled={!preview.total || preview.dates.some((r) => !r.total)}
              onClick={() => {
                if (
                  confirm(
                    t("Book these dates?", "ان تاریخوں کی بکنگ کریں؟") +
                      " " +
                      preview.dates!.length +
                      " · " +
                      cash(preview.total!),
                  )
                )
                  run("series", { ...draft, expected: preview.total }, () =>
                    set(undefined),
                  );
              }}
            >
              {t("Book these dates", "ان تاریخوں کی بکنگ کریں")} ·{" "}
              {cash(preview.total!)}
            </Button>
          </article>
        )}
      </form>
    </details>
  );
}
