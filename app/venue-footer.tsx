import { LocationPin, VenueBrand } from "./site-nav";
import { useText, wa } from "./ui";
import type { VisitorProps } from "./visitor";

export function VenueFooter({ p, date }: Pick<VisitorProps, "p" | "date">) {
  const { ur, t, lang } = useText();
  // Short links can't be embedded. Use the verified pin only for this exact link.
  const location =
    p?.map === "https://maps.app.goo.gl/yV2YVwqzmmWzPj9NA"
      ? "24.9780309,67.0820572"
      : p?.address?.en.trim();
  const directions =
    p?.map ||
    (location
      ? "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(location)
      : p &&
        wa(
          p.contact,
          t("Please share the venue location.", "براہ کرم مقام بھیج دیں۔"),
        ));
  const mapLabel =
    p?.map || location
      ? t("Directions on Google Maps", "گوگل میپس پر راستہ دیکھیں")
      : t("Ask for directions on WhatsApp", "واٹس ایپ پر راستہ پوچھیں");
  return (
    <footer
      className="venue-footer"
      id="visit"
      role="contentinfo"
      aria-label={t("Visit us", "رابطہ")}
    >
      <div className="venue-info">
        <div className="venue-intro">
          <VenueBrand ur={ur} home />
          {p && directions ? (
            <div className="venue-actions">
              <a
                href={wa(p.contact, "")}
                aria-label={t("WhatsApp", "واٹس ایپ")}
                title={t("WhatsApp", "واٹس ایپ")}
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3.8 17.2a9.7 9.7 0 1 1 3.5 3.4L2 22l1.8-4.8Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                  <path
                    fill="currentColor"
                    d="M8.1 6.9c.3-.3.6-.3 1-.3.5 0 .7.1.9.6l1 2.3c.2.5-.1.8-.5 1.3l-.5.6c.8 1.5 1.9 2.5 3.5 3.1l1.1-1.3c.2-.3.5-.3.9-.1l2.3 1.1c.4.2.4.5.3 1-.2 1.4-1.7 2.5-3.4 2.2-3.3-.6-6.8-3.7-7.7-6.7-.5-1.4-.1-2.9 1.1-3.8Z"
                  />
                </svg>
              </a>
              <a
                href={directions}
                aria-label={mapLabel}
                title={mapLabel}
                target="_blank"
                rel="noopener noreferrer"
              >
                <LocationPin size={24} />
              </a>
            </div>
          ) : (
            <p>
              {t(
                "Online booking is currently closed.",
                "آن لائن بکنگ فی الحال بند ہے۔",
              )}
            </p>
          )}
          {p?.facilities && <p>{p.facilities[lang]}</p>}
        </div>
        {p?.hours && (
          <div className="venue-hours">
            <h2>{t("Opening hours", "اوقات کار")}</h2>
            <p>{p.hours[lang]}</p>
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
        <a
          className="venue-top"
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
      </div>
    </footer>
  );
}
