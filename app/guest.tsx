"use client";
import { useState, useEffect } from "react";
import type { Settings } from "@/lib/input";
import type { schedule } from "@/lib/public";
import type { track } from "@/lib/reserve";
import { quote, shift, dateOf } from "@/lib/calendar";
import {
  GuestFields,
  Slots,
  ErrorText,
  Label,
  Button,
  useText,
  useLive,
  useSubmit,
  cash,
  range,
  clock,
  wa,
  api,
} from "./ui";
type Availability = Awaited<ReturnType<typeof schedule>>;
type Props = {
  p?: Pick<
    Settings,
    | "address"
    | "contact"
    | "gallery"
    | "facilities"
    | "hours"
    | "map"
    | "window"
    | "advance"
    | "percent"
    | "terms"
  > & { enabled: boolean };
  initial: Availability;
  date: string;
};
export function Home({ p, date, initial }: Props) {
  const { t, lang } = useText();
  const { data } = useLive("availability?date=" + date, initial);
  const [pastHero, setPastHero] = useState(false);
  useEffect(() => {
    const hero = document.querySelector(".hero");
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) =>
      setPastHero(entry.boundingClientRect.bottom <= 0),
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);
  const next = data?.slots
    .filter((s) => s.state === "available" && dateOf(s.start) === date)
    .slice(0, 4);
  const link = (
    <Button asChild primary>
      <a className="cta" href="/book">
        {t("Check available slots", "دستیاب اوقات دیکھیں")} ↗
      </a>
    </Button>
  );
  return (
    <>
      <section className="hero">
        <img
          alt=""
          fetchPriority="high"
          src={p?.gallery[0] || "/cricket.webp"}
          onError={(event) => {
            const image = event.currentTarget;
            if (image.getAttribute("src") !== "/cricket.webp")
              image.src = "/cricket.webp";
          }}
        />
        <span className="accent font-bold uppercase tracking-widest">
          {t("Indoor cricket", "انڈور کرکٹ")}
        </span>
        <h1>{t("Aqsa Indoor Games", "اقصیٰ انڈور گیمز")}</h1>
        {link}
      </section>
      <h2>{t("Next available today", "آج کے دستیاب اوقات")}</h2>
      {next?.length ? (
        <div className="strip">
          {next.map((s) => (
            <a className="panel" key={s.start} href={"/book?start=" + s.start}>
              <strong dir="ltr">{clock(s.start)}</strong>
              <p>{cash(s.price)}</p>
            </a>
          ))}
        </div>
      ) : (
        <p>
          {p?.enabled ? (
            t("No more slots today", "آج کوئی وقت دستیاب نہیں")
          ) : (
            <Label code="setup" />
          )}
        </p>
      )}
      {p && (
        <>
          {p.facilities && (
            <>
              <h2>{t("Facilities", "سہولیات")}</h2>
              <p>{p.facilities[lang]}</p>
            </>
          )}
          {p.gallery.length > 1 && (
            <div className="strip gallery">
              {p.gallery.slice(1).map((url, i) => (
                <img
                  key={i}
                  loading="lazy"
                  src={url}
                  alt={t("Ground view", "گراؤنڈ کی تصویر")}
                />
              ))}
            </div>
          )}
          <article>
            <h2>{t("Visit us", "رابطہ")}</h2>
            <p>{p.hours?.[lang]}</p>
            <p>{p.address?.[lang]}</p>
            <div className="row">
              {p.map && (
                <a className="cta" href={p.map}>
                  {t("Directions", "راستہ")}
                </a>
              )}
              <a className="cta" href={wa(p.contact, "")}>
                WhatsApp ↗
              </a>
            </div>
          </article>
        </>
      )}
      <div className={pastHero ? "stickybar row" : "row mt-6"}>
        {pastHero && link}
        <a href="/admin">{t("Staff", "عملہ")}</a>
      </div>
    </>
  );
}
export function Book({ date, initial, p }: Props) {
  const { lang, t } = useText(),
    [d, setDate] = useState(date),
    [chosen, choose] = useState<number[]>([]);
  const { data, error, reload } = useLive<Availability>(
    "availability?next=1&date=" + d,
    d === date ? initial : undefined,
  );
  const submit = useSubmit();
  useEffect(() => {
    const start = Number(new URLSearchParams(location.search).get("start"));
    if (initial.slots.some((s) => s.start === start && s.state === "available"))
      choose([start]);
  }, []);
  if (!p?.enabled)
    return (
      <article>
        <Label code="setup" />
      </article>
    );
  const slots =
    data?.slots.filter((s) => [d, shift(d, 1)].includes(dateOf(s.start))) || [];
  const lines = slots.filter((s) => chosen.includes(s.start)),
    q = lines.length === chosen.length ? quote(lines, p) : null;
  function change(day: string) {
    if (day) {
      setDate(day);
      choose([]);
    }
  }
  return (
    <>
      <h1>{t("Book the ground", "گراؤنڈ بک کریں")}</h1>
      <div className="row">
        <label>
          {t("Play date · Pakistan time", "تاریخ · پاکستانی وقت")}
          <input
            type="date"
            min={date}
            max={shift(date, p.window - 1)}
            value={d}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <button onClick={reload}>{t("Refresh", "تازہ کریں")}</button>
      </div>
      <div className="strip">
        {Array.from({ length: Math.min(14, p.window) }, (_, i) => {
          const v = shift(date, i);
          return (
            <button key={v} aria-pressed={d === v} onClick={() => change(v)}>
              {i
                ? new Date(v).toLocaleDateString(
                    lang === "ur" ? "ur-PK" : "en-GB",
                    { weekday: "short", day: "numeric", timeZone: "UTC" },
                  )
                : t("Today", "آج")}
            </button>
          );
        })}
      </div>
      <ErrorText error={error} />
      <div className="split">
        <section>
          <Slots slots={slots} chosen={chosen} choose={choose} />
          {data && !slots.some((s) => s.state === "available") && (
            <article>
              {t("No times available.", "کوئی وقت دستیاب نہیں۔")}{" "}
              {data.next && (
                <button onClick={() => change(data.next!)}>
                  {t("Next date", "اگلی تاریخ")} {data.next}
                </button>
              )}
            </article>
          )}
        </section>
        <section className="aside" id="details">
          {q ? (
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                submit.send<{ link: string }>(
                  "holds",
                  {
                    ...Object.fromEntries(form),
                    lang,
                    starts: chosen,
                    expected: q.total,
                  },
                  (v) => location.assign(v.link),
                );
              }}
            >
              <h2>{t("Your booking", "آپ کی بکنگ")}</h2>
              <bdi>{range(q.start, q.end)}</bdi>
              <p>
                {t("Total", "کل")} {cash(q.total)}
              </p>
              <strong className="accent">
                {t("Advance", "پیشگی")} {cash(q.advance)}
              </strong>
              <p>
                {t("Balance after verification", "تصدیق کے بعد بقایا")}{" "}
                {cash(q.total - q.advance)}
              </p>
              <GuestFields />
              <h3>{t("Cancellation terms", "منسوخی کی شرائط")}</h3>
              <p>{p.terms[lang]}</p>
              <ErrorText error={submit.error} />
              <Button primary disabled={submit.busy}>
                {t("Reserve and pay", "بک کریں اور ادا کریں")}
              </Button>
            </form>
          ) : (
            <p>
              {chosen.length
                ? t(
                    "Selection changed. Clear and select again.",
                    "دوبارہ منتخب کریں۔",
                  )
                : t(
                    "Select a time to continue.",
                    "آگے بڑھنے کے لیے وقت منتخب کریں۔",
                  )}
            </p>
          )}
        </section>
      </div>
      {!!chosen.length && (
        <div className="stickybar row">
          {q && (
            <a href="#details">
              <strong>
                {clock(q.start)} – {clock(q.end)} · {cash(q.total)}
              </strong>
              <div className="accent">
                {t("Advance", "پیشگی")} {cash(q.advance)} ·{" "}
                {t("Balance", "بقایا")} {cash(q.total - q.advance)} ↓
              </div>
            </a>
          )}
          <button onClick={() => choose([])}>{t("Clear", "صاف کریں")}</button>
        </div>
      )}
    </>
  );
}
function Copy({ value }: { value: string }) {
  const { t } = useText(),
    [copied, set] = useState(false);
  return (
    <div className="row">
      <bdi className="break-all">{value}</bdi>
      <button
        onClick={() =>
          navigator.clipboard
            .writeText(value)
            .then(() => set(true))
            .catch(() => window.prompt(t("Copy", "کاپی کریں"), value))
        }
      >
        {copied ? "✓" : t("Copy", "کاپی کریں")}
      </button>
    </div>
  );
}
export function Tracking({ secret }: { secret: string }) {
  const { t } = useText(),
    {
      data: b,
      error,
      reload,
    } = useLive<Awaited<ReturnType<typeof track>>>(
      "track/" + encodeURIComponent(secret),
    );
  const [now, tick] = useState(0),
    [busy, set] = useState(false),
    [failure, fail] = useState("");
  useEffect(() => {
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!b)
    return error ? (
      <ErrorText error={error} />
    ) : (
      <p>{t("Checking booking…", "بکنگ چیک ہو رہی ہے")}</p>
    );
  const timer = ["held", "correction"].includes(b.status),
    seconds = Math.ceil((b.deadline - now) / 1000);
  const status = timer && seconds <= 0 ? "expired" : b.status;
  return (
    <>
      <h2 className="accent">
        <Label code={status} />
      </h2>
      <article>
        <strong>{b.ref}</strong>
        <p dir="ltr">{range(b.start, b.end)}</p>
        <p>
          {t("Total", "کل")} {cash(b.total)} · {t("Verified", "تصدیق شدہ")}{" "}
          {cash(b.paid)}
        </p>
        {!["expired", "rejected", "cancelled"].includes(status) && (
          <strong>
            {t("Due", "واجب الادا")} {cash(Math.max(0, b.total - b.paid))}
          </strong>
        )}
        {b.reason && <p>{b.reason}</p>}
      </article>
      <article>
        <h3>
          {t(
            "Save this private link. Anyone with it can view your booking.",
            "یہ نجی لنک محفوظ کریں۔ اسے کسی اور سے شیئر نہ کریں۔",
          )}
        </h3>
        <Copy value={location.href} />
      </article>
      {timer && seconds > 0 && (
        <article>
          <h2>
            {t("Transfer", "منتقل کریں")} {cash(b.advance)}
          </h2>
          <p className="warn">
            {t("Upload by", "ثبوت بھیجنے کا وقت")}{" "}
            <bdi>
              {dateOf(b.deadline)} {clock(b.deadline)} ·{" "}
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </bdi>
          </p>
          {b.accounts?.map((a, i) => (
            <article key={i}>
              <strong>
                {a.method} · {a.title}
              </strong>
              <Copy value={a.number} />
            </article>
          ))}
          <p>
            {t(
              "Already paid? Do not pay again.",
              "اگر ادا کر دیا ہے تو دوبارہ ادائیگی نہ کریں۔",
            )}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const file = new FormData(e.currentTarget).get("proof") as File;
              if (!file.size || file.size > 5242880) return fail("image");
              set(true);
              fail("");
              try {
                await api("holds/" + b.id + "/proof", null, {
                  method: "POST",
                  headers: { Authorization: "Bearer " + secret },
                  body: file,
                });
                reload();
              } catch (e) {
                fail(e instanceof Error ? e.message : "server");
              } finally {
                set(false);
              }
            }}
          >
            <label>
              {t(
                "Payment screenshot · 5 MB max",
                "ادائیگی کی تصویر · پانچ ایم بی تک",
              )}
              <input
                name="proof"
                type="file"
                required
                accept="image/jpeg,image/png,image/webp"
              />
            </label>
            <ErrorText error={failure} />
            <Button primary disabled={busy}>
              {t("Submit proof", "ثبوت جمع کریں")}
            </Button>
          </form>
        </article>
      )}
      {status === "review" && (
        <p>
          {t(
            "Wait for verification. Do not send another payment.",
            "تصدیق کا انتظار کریں۔ دوبارہ رقم نہ بھیجیں۔",
          )}
        </p>
      )}
      {status === "expired" && (
        <p>
          {t(
            "If you paid, contact staff. Do not pay again.",
            "ادائیگی کی صورت میں رابطہ کریں۔ دوبارہ رقم نہ بھیجیں۔",
          )}
        </p>
      )}
      {b.contact && (
        <a
          className="cta"
          href={wa(
            b.contact,
            b.ref +
              " " +
              t(
                "Please help me change or cancel my booking.",
                "میری بکنگ بدلنے یا منسوخ کرنے میں مدد کریں۔",
              ),
          )}
        >
          WhatsApp ↗
        </a>
      )}
    </>
  );
}
