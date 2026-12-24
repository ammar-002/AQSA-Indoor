"use client";
import { useState, useEffect } from "react";
import "./dashboard.css";
import { AccountSecurity } from "./security";
import { Overview, Icon } from "./overview";
import { signIn, signOut } from "next-auth/react";
import { advanceFor, dateOf, shift, type Slot } from "@/lib/calendar";
import { CustomBooking } from "./custom-booking";
import {
  Button,
  ErrorText,
  Label,
  statusText,
  Slots,
  cash,
  clock,
  range,
  useLive,
  useSubmit,
  useText,
  wa,
} from "../ui";
import {
  BookingFields,
  type Run,
  type Daily,
  type Setup,
  type Report,
  type Visit,
  Money,
  Methods,
  fields,
  paisa,
  Reason,
} from "./shared";
import { Configuration, Recurring } from "./settings";
function Login({ changed = false }: { changed?: boolean }) {
  const { t } = useText(),
    [error, fail] = useState(false);
  return (
    <form
      className="panel max-w-md mx-auto"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          const result = await signIn("credentials", {
            ...fields(e.currentTarget),
            redirect: false,
          });
          if (result?.ok && !result.error) location.reload();
          else fail(true);
        } catch {
          fail(true);
        }
      }}
    >
      <h2>{t("Staff sign in", "عملے کا لاگ ان")}</h2>
      {changed && (
        <span role="status">
          {t(
            "Password changed. You’ve been signed out on all devices. Sign in again.",
            "پاس ورڈ بدل گیا ہے۔ تمام ڈیوائسز سے لاگ آؤٹ ہو گیا ہے۔ دوبارہ لاگ ان کریں۔",
          )}
        </span>
      )}
      <label>
        {t("Username", "صارف کا نام")}
        <input name="login" required autoComplete="username" />
      </label>
      <label>
        {t("Password", "پاس ورڈ")}
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
        />
      </label>
      {error && (
        <p role="alert">
          {t(
            "Check your details or try later.",
            "تفصیلات چیک کریں یا بعد میں کوشش کریں۔",
          )}
        </p>
      )}
      <Button primary>{t("Sign in", "لاگ ان")}</Button>
    </form>
  );
}
export function Admin({ signed, today }: { signed: boolean; today: string }) {
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js", { scope: "/admin" })
        .catch(() => console.warn("Installation unavailable"));
  }, []);
  return signed ? <Console today={today} /> : <Login />;
}
function Console({ today }: { today: string }) {
  const { t } = useText(),
    [view, viewAs] = useState("today"),
    [date, pick] = useState(today),
    [filter, setFilter] = useState(""),
    [page, setPage] = useState(0);
  const [moving, move] = useState<Visit>(),
    [notice, tell] = useState("");
  const [edits, setEdits] = useState<string[]>([]);
  const [initialSection, openSection] = useState("hours");
  const [action, setAction] = useState("");
  const [changed, setChanged] = useState(false);
  const dirty = edits.length > 0;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const { data, error, reload } = useLive<Daily | Setup | Report>(
    "admin?view=" +
      view +
      "&date=" +
      date +
      "&page=" +
      page +
      filter +
      (moving ? "&moving=" + moving.id : ""),
    undefined,
    view === "settings",
  );
  const submit = useSubmit();
  const outcomes: Record<string, string> = {
    approve: t(
      "Payment verified and booking confirmed",
      "ادائیگی اور بکنگ کی تصدیق ہو گئی",
    ),
    reject: t(
      "Payment rejected and time released",
      "ادائیگی مسترد اور وقت خالی کر دیا گیا",
    ),
    correction: t("New receipt requested", "نئی رسید طلب کر لی گئی"),
    collect: t("Payment recorded", "وصولی درج ہو گئی"),
    monthly: t("Monthly payment recorded", "ماہانہ وصولی درج ہو گئی"),
    refund: t("Refund recorded", "واپسی درج ہو گئی"),
    reverse: t("Entry reversed", "اندراج واپس لے لیا گیا"),
    replace: t("New booking link created", "نیا بکنگ لنک بن گیا"),
    move: t("Booking moved to the new time", "بکنگ کا وقت بدل گیا"),
    block: t("Time blocked", "وقت بند کر دیا گیا"),
    unblock: t("Time reopened", "وقت دوبارہ کھول دیا گیا"),
    series: t("Regular bookings saved", "مستقل بکنگز محفوظ ہو گئیں"),
    walk: t("Booking created", "بکنگ بن گئی"),
    cancel: t("Booking cancelled", "بکنگ منسوخ ہو گئی"),
    completed: t("Marked as played", "کھیل مکمل درج ہو گیا"),
    "no-show": t("Marked as absent", "غیر حاضری درج ہو گئی"),
  };
  const run: Run = (action, body, done) => {
    setAction(action);
    tell("");
    submit.send("admin", { ...body, action }, (result) => {
      if (!action.startsWith("preview")) {
        if (view !== "settings")
          tell(
            outcomes[action] ?? t("Changes saved", "تبدیلیاں محفوظ ہو گئیں"),
          );
        reload();
      }
      done?.(result as Parameters<NonNullable<typeof done>>[0]);
    });
  };
  const tabs = [
    ["today", t("Today", "آج")],
    ["calendar", t("Calendar", "کیلنڈر")],
    ["bookings", t("Bookings", "بکنگ")],
    ["reports", t("Reports", "رپورٹس")],
    ["settings", t("Settings", "ترتیبات")],
  ];
  function canLeave() {
    return (
      !submit.busy &&
      (!dirty ||
        window.confirm(
          t(
            "Leave Settings and discard your unsaved changes?",
            "ترتیبات سے نکل کر غیر محفوظ تبدیلیاں ختم کر دیں؟",
          ),
        ))
    );
  }
  const go = (v: string, section = "hours") => {
    if (view !== v && !canLeave()) return;
    if (view !== v) {
      setEdits([]);
      submit.clearError();
      setAction("");
    }
    window.scrollTo(0, 0);
    openSection(section);
    viewAs(v);
    pick(today);
    setPage(0);
    setFilter("");
    move(undefined);
    tell("");
  };
  function changeDate(next: string) {
    if (!next || !/^20\d\d-/.test(next)) return;
    pick(next);
    setPage(0);
    tell("");
  }
  if (changed || error === "login") return <Login changed={changed} />;
  return (
    <div className="console">
      <nav aria-label={t("Admin panel", "انتظامی پینل")}>
        <strong className="rail-label">
          {t("Admin panel", "انتظامی پینل")}
        </strong>
        {tabs.map(([v, title]) => (
          <button
            key={v}
            aria-pressed={view === v}
            aria-current={view === v ? "page" : undefined}
            disabled={submit.busy}
            onClick={() => go(v)}
          >
            <Icon name={v} />
            {title}
          </button>
        ))}
        {data && (
          <div className="rail-user">
            <span aria-hidden="true">
              {data.actor.login.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <strong>{data.actor.login}</strong>
              <small>
                {data.actor.owner ? t("Owner", "مالک") : t("Staff", "عملہ")}
              </small>
            </div>
          </div>
        )}
      </nav>
      <section className="workspace">
        <div className="console-title">
          <div>
            <h1>{tabs.find((a) => a[0] === view)?.[1]}</h1>
            {view === "today" && (
              <small>
                <bdi>{date}</bdi> · {t("Karachi", "کراچی")}
              </small>
            )}
          </div>
          {view !== "settings" && (
            <button aria-label={t("Refresh", "تازہ کریں")} onClick={reload}>
              <Icon name="refresh" />
            </button>
          )}
          <AccountSecurity
            canLeave={canLeave}
            onChanged={() => {
              setEdits([]);
              setChanged(true);
            }}
          />
          <button
            disabled={submit.busy}
            onClick={() => {
              if (canLeave()) void signOut();
            }}
          >
            {t("Sign out", "لاگ آؤٹ")}
          </button>
        </div>
        {view !== "today" && view !== "settings" && (
          <div className="date-tools">
            <button
              type="button"
              aria-label={t("Previous day", "پچھلا دن")}
              disabled={date === "2000-01-01"}
              onClick={() => changeDate(shift(date, -1))}
            >
              <Icon name="previous" />
            </button>
            <label className="work-date">
              <span className="sr-only">{t("Date", "تاریخ")}</span>
              <input
                type="date"
                min="2000-01-01"
                max="2099-12-31"
                value={date}
                onChange={(e) => changeDate(e.target.value)}
              />
            </label>
            <button
              type="button"
              aria-label={t("Next day", "اگلا دن")}
              disabled={date === "2099-12-31"}
              onClick={() => changeDate(shift(date, 1))}
            >
              <Icon name="next" />
            </button>
            {date !== today && (
              <button type="button" onClick={() => changeDate(today)}>
                {t("Go to today", "آج")}
              </button>
            )}
          </div>
        )}
        {["bookings", "reports"].includes(view) && (
          <form
            key={view}
            className="panel filter-bar"
            onReset={() => {
              setFilter("");
              setPage(0);
            }}
            onSubmit={(e) => {
              e.preventDefault();
              const f = fields(e.currentTarget);
              const query = new URLSearchParams();
              for (const [k, v] of Object.entries(f))
                if (v) query.set(k === "method" ? "payment" : k, v);
              setFilter("&" + query);
              setPage(0);
            }}
          >
            {view === "bookings" ? (
              <>
                <label>
                  {t("Name, phone or booking ID", "نام، فون یا بکنگ نمبر")}
                  <input name="search" />
                </label>
                <select aria-label={t("Status", "حالت")} name="status">
                  <option value="">{t("All statuses", "تمام حالات")}</option>
                  {[
                    "held",
                    "expired",
                    "review",
                    "confirmed",
                    "correction",
                    "cancelled",
                    "completed",
                    "rejected",
                    "no-show",
                    "block",
                  ].map((code) => (
                    <option value={code} key={code}>
                      <Label code={code} />
                    </option>
                  ))}
                </select>
                <label className="row">
                  <input type="checkbox" name="all" value="yes" />
                  {t("All dates", "تمام تاریخیں")}
                </label>
              </>
            ) : (
              <>
                <Methods filter />
                <label className="row">
                  <input name="monthly" type="checkbox" value="yes" />
                  {t("Full month", "پورا مہینہ")}
                </label>
              </>
            )}
            <Button primary>{t("Show results", "نتائج دکھائیں")}</Button>
            {filter && (
              <button type="reset">{t("Clear filters", "فلٹر ہٹائیں")}</button>
            )}
          </form>
        )}
        <ErrorText error={error} />
        {!data && !error && (
          <p role="status">{t("Loading…", "لوڈ ہو رہا ہے…")}</p>
        )}
        <fieldset className="min-w-0" disabled={submit.busy}>
          {data && "settings" in data && view === "settings" && (
            <Configuration
              data={data}
              run={run}
              date={date}
              initialSection={initialSection}
              edits={edits}
              setEdits={setEdits}
              action={action}
              busy={submit.busy}
              error={submit.error}
              clearError={submit.clearError}
            />
          )}
          {data && "totals" in data && view === "reports" && (
            <Reports data={data} run={run} />
          )}
          {data &&
            "bookings" in data &&
            ["today", "calendar", "bookings"].includes(view) && (
              <>
                {data.missing && (
                  <SetupAlert
                    data={data}
                    open={(section) => go("settings", section)}
                  />
                )}
                {view === "today" && (
                  <Overview
                    data={data}
                    date={date}
                    filter={filter}
                    select={(f) => {
                      setPage(0);
                      setFilter(f);
                    }}
                    open={() => go("calendar")}
                  />
                )}
                {view !== "bookings" &&
                  data.plan &&
                  data.missing !== "hours" && (
                    <>
                      <Editor
                        date={date}
                        key={view + date + (moving?.id || "")}
                        calendar={view === "calendar"}
                        data={data}
                        moving={moving}
                        run={run}
                        stop={() => move(undefined)}
                      />
                      {view === "calendar" && (
                        <Recurring
                          run={run}
                          date={date}
                          slotMinutes={data.plan.length}
                        />
                      )}
                    </>
                  )}
                {view === "today" && (
                  <div className="queue-heading">
                    <h2>
                      {filter === "&focus=review"
                        ? t("Payments to check", "ادائیگیاں چیک کریں")
                        : filter === "&focus=due"
                          ? t("Payments due", "باقی ادائیگیاں")
                          : filter
                            ? t("Confirmed bookings", "آج کی پکی بکنگ")
                            : t("Bookings", "بکنگ")}
                    </h2>
                    {filter && (
                      <button onClick={() => go("today")}>
                        {t("Show all", "تمام دکھائیں")}
                      </button>
                    )}
                  </div>
                )}
                <div className="booking-list">
                  <div className="booking-grid booking-head" aria-hidden="true">
                    <span>{t("Customer", "کسٹمر")}</span>
                    <span>{t("Date & time", "تاریخ اور وقت")}</span>
                    <span>{t("Status", "حالت")}</span>
                    <span>{t("Due", "بقایا")}</span>
                  </div>
                  {!data.bookings.length && (
                    <p className="empty-list">
                      {filter
                        ? t(
                            "No bookings match your search",
                            "اس تلاش میں کوئی بکنگ نہیں ملی",
                          )
                        : t("No bookings to show", "کوئی بکنگ نہیں ہے")}
                    </p>
                  )}
                  {[...data.bookings]
                    .sort(
                      (a, b) =>
                        Number(b.status === "review") -
                        Number(a.status === "review"),
                    )
                    .map((b) => (
                      <BookingRow
                        key={b.id + b.updated}
                        b={b}
                        data={data}
                        run={run}
                        move={() => {
                          go("calendar");
                          pick(dateOf(b.start));
                          move(b);
                          window.scrollTo(0, 0);
                        }}
                      />
                    ))}
                </div>
                <div className="row">
                  {page > 0 && (
                    <button onClick={() => setPage(page - 1)}>←</button>
                  )}
                  {data.more && (
                    <button onClick={() => setPage(page + 1)}>→</button>
                  )}
                </div>
              </>
            )}
        </fieldset>
        {view !== "settings" && (submit.error || notice || submit.busy) && (
          <div className="stickybar" role="status">
            <ErrorText error={submit.error} />
            {submit.busy
              ? action.startsWith("preview")
                ? t("Checking availability…", "دستیابی دیکھی جا رہی ہے…")
                : t("Saving…", "محفوظ ہو رہا ہے…")
              : notice && (
                  <div className="row action-result">
                    <strong className="accent">
                      <span>{t("Saved", "محفوظ ہو گیا")}</span> · {notice}
                    </strong>
                    <button type="button" onClick={() => tell("")}>
                      {t("Dismiss", "بند کریں")}
                    </button>
                  </div>
                )}
          </div>
        )}
      </section>
    </div>
  );
}
function SetupAlert({
  data,
  open,
}: {
  data: Daily;
  open: (id: string) => void;
}) {
  const { t } = useText();
  const missing = data.missing;
  if (!missing) return null;
  const [reason, label] = {
    setup: [
      t(
        "Add your hours, prices and payment account to start taking bookings.",
        "بکنگ کے لیے اوقات، قیمت اور ادائیگی کا اکاؤنٹ درج کریں۔",
      ),
      t("Set up venue", "انڈور کی ترتیبات"),
    ],
    hours: [
      t(
        "No opening hours are saved. Prices alone do not create slots.",
        "اوقات درج نہیں ہیں۔ صرف قیمتیں درج کرنے سے سلاٹ نہیں بنتے۔",
      ),
      t("Set opening hours", "اوقات درج کریں"),
    ],
    pricing: [
      t(
        "All prices are zero. Set a price to make slots bookable.",
        "سلاٹ کھولنے کے لیے قیمت مقرر کریں۔",
      ),
      t("Set prices", "قیمت درج کریں"),
    ],
    payments: [
      t(
        "Customers need a payment account for the advance.",
        "پیشگی رقم کے لیے ادائیگی کا اکاؤنٹ درکار ہے۔",
      ),
      t("Add payment account", "اکاؤنٹ درج کریں"),
    ],
  }[missing];
  return (
    <aside className="setup-note">
      <Icon name="alert" />
      <div>
        <strong>{t("Online booking is closed", "آن لائن بکنگ بند ہے")}</strong>
        <p>{reason}</p>
      </div>
      {data.actor.owner ? (
        <Button
          primary
          onClick={() => open(missing === "setup" ? "hours" : missing)}
        >
          {label}
        </Button>
      ) : (
        <small>
          {t("Ask the owner to finish setup.", "مالک سے ترتیبات مکمل کروائیں۔")}
        </small>
      )}
    </aside>
  );
}
function Editor({
  date,
  calendar,
  data,
  moving,
  run,
  stop,
}: {
  date: string;
  calendar: boolean;
  data: Daily;
  moving?: Visit;
  run: Run;
  stop: () => void;
}) {
  const { t, lang } = useText(),
    [starts, set] = useState<number[]>([]),
    [custom, setCustom] = useState(false),
    [block, toggle] = useState(false);
  const lines = data.slots.filter((s) => starts.includes(s.start)),
    expected = lines.reduce((n, s) => n + s.price, 0);
  const p = data.plan;
  if (!p) return null;
  const allowCustom = data.actor.owner && !moving;
  if (!data.slots.length && !allowCustom)
    return (
      <p className="panel">
        {t(
          "No hours scheduled for this date. Choose another day.",
          "اس تاریخ کے اوقات مقرر نہیں۔ دوسرا دن منتخب کریں۔",
        )}
        {moving && (
          <button onClick={stop}>
            {t("Keep original time", "پہلا وقت رکھیں")}
          </button>
        )}
      </p>
    );
  const advance = advanceFor(expected, p);
  return (
    <details className="slot-editor" open={!!moving || calendar || undefined}>
      <summary className={calendar ? "" : "primary"}>
        <Icon name="calendar" />
        {moving
          ? t("Change booking time", "بکنگ کا وقت بدلیں") + " " + moving.ref
          : t("+ Add booking or block time", "بکنگ یا بند وقت شامل کریں")}
        <Icon name="chevron" />
      </summary>
      {allowCustom && (
        <div className="time-mode">
          <button aria-pressed={!custom} onClick={() => setCustom(false)}>
            {t("Listed times", "موجودہ اوقات")}
          </button>
          <button aria-pressed={custom} onClick={() => setCustom(true)}>
            {t("Set exact time", "اپنا وقت درج کریں")}
          </button>
        </div>
      )}
      {allowCustom && custom ? (
        <CustomBooking
          date={date}
          plan={p}
          run={run}
          done={() => {
            setCustom(false);
            set([]);
            toggle(false);
          }}
        />
      ) : !data.slots.length ? (
        <p>
          {t(
            "No full slots on this date.",
            "اس تاریخ میں پورا سلاٹ خالی نہیں ہے۔",
          )}
        </p>
      ) : (
        <>
          <p>
            {t(
              "Select times next to each other. Tap a booked time for details.",
              "ایک ساتھ لگے اوقات چنیں۔ تفصیل کے لیے بک شدہ وقت دبائیں۔",
            )}
          </p>
          <div className="slot-grid">
            <Slots
              slots={data.slots}
              chosen={starts}
              choose={set}
              inspect={(s) => {
                const b = data.bookings.find(
                  (b) =>
                    b.start < s.end &&
                    b.end > s.start &&
                    [
                      "confirmed",
                      "review",
                      "held",
                      "correction",
                      "block",
                    ].includes(b.status),
                );
                if (b) {
                  const row = document.getElementById(b.id);
                  row
                    ?.querySelector<HTMLButtonElement>(
                      ".booking-grid[aria-expanded=false]",
                    )
                    ?.click();
                  row?.scrollIntoView({ block: "center" });
                }
              }}
            />
          </div>
          {moving && (
            <button onClick={stop}>
              {t("Keep original time", "پہلا وقت رکھیں")}
            </button>
          )}
          {!!lines.length && (
            <form
              key={expected}
              onSubmit={(e) => {
                e.preventDefault();
                const f = fields(e.currentTarget),
                  choice = { starts, expected };
                const done = () => {
                  set([]);
                  stop();
                };
                if (moving) {
                  if (
                    confirm(
                      range(lines[0].start, lines.at(-1)!.end) +
                        " · " +
                        cash(expected - moving.total),
                    )
                  )
                    run("move", { id: moving.id, ...choice }, done);
                } else if (block)
                  run("block", { ...choice, reason: f.reason }, done);
                else
                  run(
                    "walk",
                    {
                      ...choice,
                      lang,
                      ...f,
                      amount: paisa(f.amount),
                      reason: f.reason || undefined,
                    },
                    done,
                  );
              }}
            >
              <h3>
                {cash(expected)} · {t("Advance", "پیشگی")} {cash(advance)}
              </h3>
              {moving ? (
                <p>
                  {t("Price change", "قیمت میں فرق")}{" "}
                  {cash(expected - moving.total)}
                </p>
              ) : (
                <>
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={block}
                      onChange={(e) => toggle(e.target.checked)}
                    />
                    {t("Block time", "وقت بند کریں")}
                  </label>
                  {block ? (
                    <Reason />
                  ) : (
                    <BookingFields advance={advance} owner={data.actor.owner} />
                  )}
                </>
              )}
              <Button primary>
                {moving
                  ? t("Save new time", "نیا وقت محفوظ کریں")
                  : block
                    ? t("Block this time", "یہ وقت بند کریں")
                    : t("Save booking", "بکنگ محفوظ کریں")}
              </Button>
            </form>
          )}
        </>
      )}
    </details>
  );
}
function BookingRow({
  b,
  data,
  run,
  move,
}: {
  b: Visit;
  data: Daily;
  run: Run;
  move: () => void;
}) {
  const { t } = useText(),
    [message, set] = useState(""),
    [expanded, expand] = useState(false);
  const id = b.id,
    due = b.total - b.paid,
    review = b.status === "review",
    active = b.status === "confirmed";
  const group = data.groups.find((g) => g.id === b.series);
  function reason(action: string) {
    const reason = prompt(
      b.ref +
        " · " +
        range(b.start, b.end) +
        " · " +
        (action === "reject"
          ? t(
              "Why reject this receipt and release the time?",
              "رسید مسترد کر کے وقت کیوں خالی کرنا ہے؟",
            )
          : action === "correction"
            ? t("What should the customer fix?", "گاہک کیا درست کرے؟")
            : t("Why cancel this booking?", "بکنگ کیوں منسوخ کرنی ہے؟")),
    );
    if (reason)
      run(action, {
        id,
        reason,
        ...(action === "cancel" ? {} : { proofId: b.proof }),
      });
  }
  function payment(action: string, label: string, value: number) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = fields(e.currentTarget);
          if (confirm(label + " · " + cash(paisa(f.amount)) + " · " + b.ref))
            run(action, {
              id,
              method: f.method,
              amount: paisa(f.amount),
              ...(action === "approve" ? { proofId: b.proof } : {}),
            });
        }}
      >
        <Money
          value={value}
          label={
            action === "refund"
              ? t("Amount refunded (Rs)", "واپس کی گئی رقم (روپے)")
              : undefined
          }
        />
        <Methods cash={!review} />
        <Button primary>{label}</Button>
      </form>
    );
  }
  if (b.status === "block")
    return (
      <article id={b.id}>
        {range(b.start, b.end)} · {b.reason}{" "}
        <button onClick={() => run("unblock", { id })}>
          {t("Reopen time", "وقت دوبارہ کھولیں")}
        </button>
      </article>
    );
  return (
    <article className="booking-row" id={b.id}>
      <button
        type="button"
        className="booking-grid"
        aria-expanded={expanded}
        aria-controls={"actions-" + b.id}
        onClick={() => expand(!expanded)}
      >
        <span>
          <strong>{b.name}</strong>
          <small>
            <bdi>{b.phone}</bdi>
          </small>
        </span>
        <span>
          <bdi>
            {clock(b.start)} – {clock(b.end)}
          </bdi>
          <small>
            <bdi>
              {dateOf(b.start)}
              {dateOf(b.end) !== dateOf(b.start) ? " – " + dateOf(b.end) : ""}
            </bdi>
          </small>
        </span>
        <span className={review ? "warn" : active ? "accent" : ""}>
          <Label code={b.status} />
        </span>
        <bdi>{cash(b.status === "cancelled" ? 0 : Math.max(0, due))}</bdi>
        <Icon name="chevron" />
      </button>
      {review && Date.now() - b.updated > 900000 && (
        <p className="warn">
          {t("Payment check overdue", "ادائیگی چیک کرنے میں دیر ہو گئی")}
        </p>
      )}
      {(review || active) &&
        b.start > Date.now() &&
        b.start - Date.now() < 3600000 && (
          <p className="warn">
            {t("Starts within an hour", "ایک گھنٹے میں شروع")}
          </p>
        )}
      {(due < 0 || (b.status === "cancelled" && b.paid > 0)) && (
        <p className="warn">
          {t("Check excess payment", "اضافی رقم چیک کریں")}
        </p>
      )}
      <div
        hidden={!expanded}
        id={"actions-" + b.id}
        className="booking-actions"
      >
        {expanded && (
          <>
            <strong dir="ltr">{b.ref}</strong>
            <p>
              {cash(b.total)} · {t("Paid", "ادا شدہ")} {cash(b.paid)} ·{" "}
              {t("Due", "بقایا")}{" "}
              {cash(b.status === "cancelled" ? 0 : Math.max(0, due))}
            </p>
            {b.reason && <p>{b.reason}</p>}
            {review && (
              <>
                <div className="review-form">
                  <a
                    href={"/api/admin/proof/" + b.proof}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img
                      className="max-h-80"
                      alt={t("Payment receipt", "ادائیگی کی رسید")}
                      src={"/api/admin/proof/" + b.proof}
                    />
                  </a>
                  <div>
                    <h3>
                      {t("Advance required", "درکار پیشگی رقم")}{" "}
                      {cash(b.advance)}
                    </h3>
                    {payment(
                      "approve",
                      t(
                        "Confirm payment & booking",
                        "ادائیگی اور بکنگ کی تصدیق کریں",
                      ),
                      b.advance,
                    )}
                  </div>
                </div>
                <div className="row my-3">
                  <button onClick={() => reason("correction")}>
                    {t("Ask for a new receipt", "نئی رسید مانگیں")}
                  </button>
                  <button onClick={() => reason("reject")}>
                    {t("Reject & release time", "مسترد کر کے وقت خالی کریں")}
                  </button>
                </div>
              </>
            )}
            {["confirmed", "completed", "no-show"].includes(b.status) &&
              due > 0 && (
                <details>
                  <summary>{t("Record a payment", "وصولی درج کریں")}</summary>
                  {payment(
                    "collect",
                    t("Save payment", "وصولی محفوظ کریں"),
                    due,
                  )}
                </details>
              )}
            {group?.monthly && (
              <details>
                <summary>
                  {t("Record monthly payment", "ماہانہ وصولی درج کریں")}{" "}
                  {b.month}
                </summary>
                {payment(
                  "monthly",
                  t(
                    "Record payment · oldest first",
                    "پہلے پرانی بکنگ کی وصولی درج کریں",
                  ),
                  0,
                )}
              </details>
            )}
            {data.actor.owner && b.paid > 0 && (
              <details>
                <summary>{t("Refund details", "واپسی کی تفصیل")}</summary>
                {payment(
                  "refund",
                  t("Record refund", "واپسی درج کریں"),
                  b.paid,
                )}
              </details>
            )}
            <div className="row">
              {active && b.start > Date.now() && (
                <button onClick={move}>{t("Change time", "وقت بدلیں")}</button>
              )}
              {active &&
                b.end <= Date.now() &&
                ["completed", "no-show"].map((action) => (
                  <button key={action} onClick={() => run(action, { id })}>
                    {action === "completed"
                      ? t("Mark as played", "کھیل مکمل ہوا")
                      : t("Mark as absent", "غیر حاضر درج کریں")}
                  </button>
                ))}
              {["confirmed", "review", "held", "correction"].includes(
                b.status,
              ) && (
                <button onClick={() => reason("cancel")}>
                  {t("Cancel booking", "منسوخ کریں")}
                </button>
              )}
              <button
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Is this the right customer? Creating a new booking link will disable the old one.",
                        "کیا یہ درست گاہک ہے؟ نیا بکنگ لنک بننے سے پرانا لنک بند ہو جائے گا۔",
                      ),
                    )
                  )
                    run("replace", { id }, (r) =>
                      set(
                        wa(
                          b.phone,
                          [
                            b.lang === "ur"
                              ? "اقصیٰ انڈور گیمز، بکنگ کی تازہ معلومات"
                              : "Aqsa Indoor Games booking update",
                            b.ref,
                            range(b.start, b.end),
                            statusText(b.status, b.lang === "ur"),
                            ["correction", "cancelled", "rejected"].includes(
                              b.status,
                            )
                              ? b.reason
                              : "",
                            location.origin + r.link,
                          ].join("\n"),
                        ),
                      ),
                    );
                }}
              >
                {t("New link for WhatsApp", "واٹس ایپ کے لیے نیا لنک")}
              </button>
              {message && (
                <a className="cta primary" href={message}>
                  {t("Open WhatsApp", "واٹس ایپ کھولیں")}
                </a>
              )}
            </div>
            {group && data.plan && (
              <Recurring
                slotMinutes={data.plan.length}
                date={dateOf(b.start)}
                run={run}
                group={group}
              />
            )}
          </>
        )}
      </div>
    </article>
  );
}
function PaymentChart({ rows }: { rows: Report["breakdown"] }) {
  const { t } = useText();
  if (!rows.length) return null;
  const max = Math.max(1, ...rows.flatMap((r) => [r.gross, r.refunds]));
  return (
    <article className="payment-chart">
      <h2>{t("Payments by method", "ادائیگی کے طریقے")}</h2>
      {rows.map((row) => (
        <div key={row.method}>
          <strong>{row.method}</strong>
          {(["gross", "refunds"] as const).map(
            (key) =>
              row[key] > 0 && (
                <div key={key} className="payment-bar">
                  <span>
                    {key === "gross"
                      ? t("Received", "وصولی")
                      : t("Refunds & deductions", "واپسی اور کٹوتیاں")}
                  </span>
                  <bdi>{cash(row[key])}</bdi>
                  <progress
                    aria-hidden="true"
                    className={key}
                    max={max}
                    value={row[key]}
                  />
                </div>
              ),
          )}
        </div>
      ))}
    </article>
  );
}
function Reports({ data, run }: { data: Report; run: Run }) {
  const { t } = useText();
  const totals = [
    ["net", t("Net after deductions", "واپسی اور تصحیح کے بعد رقم")],
    ["gross", t("Total received", "کل وصولی")],
    ["refunds", t("Refunds & deductions", "واپسی اور کٹوتیاں")],
    ["outstanding", t("Still to collect", "وصولی باقی ہے")],
    ["value", t("Booking total", "بکنگ کی کل رقم")],
    ["credit", t("Extra paid", "اضافی وصولی")],
  ] as const;
  return (
    <>
      <div className="report-grid">
        {totals.map(([key, label]) => (
          <article
            key={key}
            className={
              key === "net" ? "accent" : key === "outstanding" ? "warn" : ""
            }
          >
            <small>{label}</small>
            <h3>{cash(data.totals[key])}</h3>
          </article>
        ))}
      </div>
      <PaymentChart rows={data.breakdown} />
      <div className="queue-heading">
        <h2>
          {t("Payments", "ادائیگیاں")} · {data.receipts.length}
        </h2>
      </div>
      {!data.receipts.length && (
        <p>
          {t(
            "No transactions for this period.",
            "اس مدت میں کوئی لین دین نہیں ہوا۔",
          )}
        </p>
      )}
      {data.receipts.map((r) => (
        <article className="receipt-row" key={r.id}>
          <strong>
            {cash(r.amount)} · {r.method}
          </strong>
          <p>
            {new Date(r.received).toLocaleString("en-GB", {
              timeZone: "Asia/Karachi",
            })}
          </p>
          <div>
            {r.allocations.map((a) => (
              <p key={a.booking.ref}>
                {a.booking.ref} · {cash(a.amount)}
              </p>
            ))}
          </div>
          {!r.reversal && (
            <button
              onClick={() => {
                const reason = prompt(
                  t(
                    "Why are you undoing this entry?",
                    "یہ اندراج کیوں واپس لے رہے ہیں؟",
                  ),
                );
                if (reason) run("reverse", { id: r.id, reason });
              }}
            >
              {t("Undo this entry", "یہ اندراج واپس لیں")}
            </button>
          )}
        </article>
      ))}
    </>
  );
}
