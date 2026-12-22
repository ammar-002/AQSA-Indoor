"use client";
import { useState, useEffect } from "react";
import { ErrorText, useText, useLive, cash, clock, wa } from "./ui";
import { type VisitorProps, BookLink, Help } from "./visitor";
import { dateOf } from "@/lib/calendar";
import "./visitor.css";
import { CustomRequest } from "./custom-request";
const indoorHero = "/indoor-sports.webp";
export function Home({ p, date, initial }: VisitorProps) {
  const { t, lang } = useText();
  const { data, error, reload } = useLive(
    "availability?next=1&date=" + date,
    initial,
  );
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

  const steps = [
    [
      t("Pick a time", "وقت چنیں"),
      t(
        "Choose a date and one or more consecutive slots.",
        "تاریخ اور ایک یا زیادہ مسلسل سلاٹ چنیں۔",
      ),
    ],
    [
      t("Reserve your slot", "سلاٹ روکیں"),
      t(
        "Enter your name and WhatsApp number to hold the time.",
        "وقت روکنے کے لیے نام اور واٹس ایپ نمبر لکھیں۔",
      ),
    ],
    [
      t("Pay the advance", "پیشگی رقم ادا کریں"),
      t(
        "Transfer the advance and upload your receipt.",
        "پیشگی رقم بھیج کر رسید اپ لوڈ کریں۔",
      ),
    ],
    [
      t("Check confirmation", "تصدیق دیکھیں"),
      t(
        "Keep your private link to see when staff confirm.",
        "تصدیق دیکھنے کے لیے اپنا نجی لنک محفوظ کریں۔",
      ),
    ],
  ];
  const action = p?.enabled ? (
    <BookLink />
  ) : p?.contact ? (
    <Help contact={p.contact} />
  ) : null;
  return (
    <div className="landing">
      <section className="hero">
        <img
          alt=""
          fetchPriority="high"
          src={p?.gallery[0] || indoorHero}
          onError={(event) => {
            const image = event.currentTarget;
            if (image.getAttribute("src") !== indoorHero)
              image.src = indoorHero;
          }}
        />

        <div className="hero-copy">
          <span className="sport-tag">
            {t("Cricket · Football · Futsal", "کرکٹ · فٹ بال · فٹسال")}
          </span>
          <h1>
            {p?.enabled
              ? t("Book an indoor slot", "انڈور سلاٹ بک کریں")
              : t("Aqsa Indoor Games", "اقصیٰ انڈور گیمز")}
          </h1>
          {p?.enabled ? (
            <dl className="venue-terms">
              <div>
                <dt>{t("Slot duration", "دورانیہ")}</dt>
                <dd>
                  {p.length} {t("minutes", "منٹ")}
                </dd>
              </div>
              <div>
                <dt>{t("Advance", "پیشگی")}</dt>
                <dd>{p.percent ? p.advance + "%" : cash(p.advance)}</dd>
              </div>
            </dl>
          ) : (
            <p>
              {t(
                "Online booking is currently closed.",
                "آن لائن بکنگ فی الحال بند ہے۔",
              )}
            </p>
          )}
          <div className="hero-actions">
            {action}
            {p?.enabled && (
              <CustomRequest venue={p} today={date} selected={date} />
            )}
          </div>
        </div>
      </section>
      {p?.enabled ? (
        <section className="upcoming">
          <div className="row">
            <h2>{t("Play today", "آج کھیلیں")}</h2>
            <a className="accent" href="/book">
              {t("All dates", "تمام تاریخیں")}{" "}
              <span className="forward">→</span>
            </a>
          </div>
          {error ? (
            <div className="row">
              <ErrorText error={error} />
              <button onClick={reload}>
                {t("Try again", "دوبارہ کوشش کریں")}
              </button>
            </div>
          ) : next?.length ? (
            <div className="time-links">
              {next.map((s) => (
                <a key={s.start} href={"/book?start=" + s.start}>
                  <strong dir="ltr">{clock(s.start)}</strong>
                  <span>{cash(s.price)}</span>
                  <span className="forward" aria-hidden="true">
                    →
                  </span>
                </a>
              ))}
            </div>
          ) : (
            <div className="panel closed-note">
              <strong>
                {t("No more slots today", "آج کوئی وقت دستیاب نہیں")}
              </strong>
              {data?.next ? (
                <BookLink date={data.next} />
              ) : (
                <Help contact={p.contact} />
              )}
            </div>
          )}
        </section>
      ) : null}
      <section className="guide">
        <h2>{t("How to book", "بکنگ کا طریقہ")}</h2>
        <ol>
          {steps.map(([title, description], i) => (
            <li key={title}>
              <span>0{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      {p && (
        <>
          {p.gallery.length > 1 && (
            <div className="strip gallery">
              {p.gallery.slice(1).map((url, i) => (
                <img
                  key={i}
                  loading="lazy"
                  src={url}
                  alt={t("Indoor venue", "انڈور کی تصویر")}
                />
              ))}
            </div>
          )}
          <article className="venue-info">
            <div>
              <h2>{t("Visit us", "رابطہ")}</h2>
              {p.address && <p>{p.address[lang]}</p>}
              {p.hours && <p>{p.hours[lang]}</p>}
              {p.facilities && <p>{p.facilities[lang]}</p>}
            </div>
            <div className="row">
              {p.map && (
                <a
                  className="cta"
                  href={p.map}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("Directions", "راستہ")}
                </a>
              )}
              <a
                className="cta"
                target="_blank"
                rel="noopener noreferrer"
                href={wa(p.contact, "")}
              >
                WhatsApp ↗
              </a>
            </div>
          </article>
        </>
      )}
      <footer className={pastHero && p?.enabled ? "stickybar row" : "row"}>
        <a href="/admin">{t("Staff", "عملہ")}</a>
        {pastHero && p?.enabled && action}
      </footer>
    </div>
  );
}
