"use client";
import { useState, useEffect } from "react";
import { useText } from "./ui";
import { VenueFooter } from "./venue-footer";
import { LocationPin } from "./site-nav";
import { type VisitorProps, BookLink, Help, dayLabel } from "./visitor";
import { BookingGuide } from "./booking-guide";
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
  const bookingDate = selected === date ? undefined : selected;
  const action = p?.enabled ? (
    <BookLink date={bookingDate} calendarDay={selected} />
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
              <LocationPin />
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
          <BookingGuide />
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
        {p?.enabled && (
          <div className={pastHero ? "booking-dock stickybar" : "booking-dock"}>
            <strong>{dayLabel(selected, lang)}</strong>
            <BookLink
              date={bookingDate}
              label={t("See available times", "دستیاب اوقات دیکھیں")}
            />
          </div>
        )}
      </div>
      <VenueFooter p={p} date={date} />
      {pastHero && (
        <a
          className="scroll-top"
          href="#top"
          aria-label={t("Back to top", "اوپر جائیں")}
          title={t("Back to top", "اوپر جائیں")}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            stroke="currentColor"
            strokeWidth="1.7"
            fill="none"
            aria-hidden="true"
          >
            <path d="M10 17V3m-6 6 6-6 6 6" />
          </svg>
        </a>
      )}
    </div>
  );
}
