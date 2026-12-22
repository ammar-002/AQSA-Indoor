"use client";
import { useState, useEffect } from "react";
import { useText, wa } from "./ui";
import { type VisitorProps, BookLink, Help } from "./visitor";
import { HomeTimes } from "./home-times";
import "./visitor.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./home.css";
const indoorHero = "/indoor-sports.webp";
export function Home({ p, date, initial }: VisitorProps) {
  const { t, lang } = useText();
  const [selected, pick] = useState(date);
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
    <BookLink
      date={selected === date ? undefined : selected}
      label={t("Check available slots", "دستیاب اوقات دیکھیں")}
    />
  ) : p?.contact ? (
    <Help contact={p.contact} />
  ) : null;
  return (
    <div className="landing">
      <section className="hero" id={p?.enabled ? undefined : "slots"}>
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
          {p?.address && (
            <a href="#visit" className="hero-location">
              <svg
                aria-hidden
                width="18"
                height="18"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="1.8"
                fill="none"
              >
                <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1116 0Z" />
                <circle cx="12" cy="10" r="2.7" />
              </svg>
              <span>{p.address[lang]}</span>
            </a>
          )}
          {!p?.enabled && (
            <p>
              {t(
                "Online booking is currently closed.",
                "آن لائن بکنگ فی الحال بند ہے۔",
              )}
            </p>
          )}
          <div className="hero-actions">{action}</div>
        </div>
      </section>
      <div className="home-content">
        {p?.enabled && (
          <HomeTimes
            p={p}
            date={date}
            initial={initial}
            selected={selected}
            pick={pick}
          />
        )}
        <div className="home-info">
          <section className="guide" id="guide">
            <h2>{t("How to book", "بکنگ کا طریقہ")}</h2>
            <ol>
              {steps.map(([title, description], i) => (
                <li key={title}>
                  <span aria-hidden>{i + 1}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          {p && (
            <section className="venue-info" id="visit">
              <div>
                <h2>{t("Visit us", "رابطہ")}</h2>
                {p.address && <address>{p.address[lang]}</address>}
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
            </section>
          )}
        </div>
        {p && p.gallery.length > 1 && (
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
      </div>
      <footer
        id={p ? undefined : "visit"}
        className={pastHero && p?.enabled ? "stickybar row" : "row"}
      >
        <small>
          © {date.slice(0, 4)} {t("Aqsa Indoor Games", "اقصیٰ انڈور گیمز")}
        </small>
        <a href="/admin">{t("Staff", "عملہ")}</a>
        {pastHero && p?.enabled && action}
      </footer>
    </div>
  );
}
