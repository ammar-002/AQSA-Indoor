import { VenueBrand } from "./site-nav";
import { useText, wa } from "./ui";
import type { VisitorProps } from "./visitor";

export function VenueFooter({ p, date }: Pick<VisitorProps, "p" | "date">) {
  const { ur, t, lang } = useText();
  // Short links can't be embedded. Use the verified pin only for this exact link.
  const location =
    p?.map === "https://maps.app.goo.gl/yV2YVwqzmmWzPj9NA"
      ? "24.9780309,67.0820572"
      : p?.address?.en.trim();
  return (
    <footer
      className="venue-footer"
      id="visit"
      role="contentinfo"
      aria-labelledby="venue-title"
    >
      <div className="venue-info">
        <div className="venue-intro">
          <VenueBrand ur={ur} home />
          {p?.facilities && <p>{p.facilities[lang]}</p>}
        </div>
        <div>
          <h2 id="venue-title">{t("Visit us", "رابطہ")}</h2>
          {p?.address && <address>{p.address[lang]}</address>}
          {p?.map && (
            <a
              className="venue-link"
              href={p.map}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("Directions", "راستہ")} <span aria-hidden>↗</span>
            </a>
          )}
          {p && !p.address && !p.map && (
            <a
              className="venue-link"
              href={wa(
                p.contact,
                t(
                  "Please share the venue location.",
                  "براہ کرم مقام بھیج دیں۔",
                ),
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("Ask for directions on WhatsApp", "واٹس ایپ پر راستہ پوچھیں")}
            </a>
          )}
          {!p && (
            <p>
              {t(
                "Online booking is currently closed.",
                "آن لائن بکنگ فی الحال بند ہے۔",
              )}
            </p>
          )}
        </div>
        {p && (
          <div>
            <h2>{t("Hours & contact", "اوقات اور رابطہ")}</h2>
            {p.hours && <p>{p.hours[lang]}</p>}
            <a
              className="venue-link"
              target="_blank"
              rel="noopener noreferrer"
              href={wa(p.contact, "")}
            >
              WhatsApp <bdi dir="ltr">{p.contact}</bdi>
              <span aria-hidden>↗</span>
            </a>
          </div>
        )}
        {location && (
          <iframe
            className="venue-map"
            title={t("Venue location on Google Maps", "گوگل میپس پر مقام")}
            src={`https://www.google.com/maps?output=embed&z=16&hl=${lang}&q=${encodeURIComponent(location)}`}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        )}
      </div>
      <div className="venue-base">
        <small>
          © {date.slice(0, 4)} {t("Aqsa Indoor Games", "اقصیٰ انڈور گیمز")}
        </small>
        <a href="/admin">{t("Staff sign in", "عملے کا لاگ ان")}</a>
        <a href="#top">
          {t("Back to top", "اوپر جائیں")}
          <svg
            width="16"
            height="16"
            viewBox="0 0 20 20"
            stroke="currentColor"
            strokeWidth="1.7"
            fill="none"
            aria-hidden="true"
          >
            <path d="M10 17V3m-6 6 6-6 6 6" />
          </svg>
        </a>
      </div>
    </footer>
  );
}
