import { useEffect, useRef, useState } from "react";
import { LocationPin, VenueBrand } from "./site-nav";
import { useText, wa } from "./ui";
import type { VisitorProps } from "./visitor";

const pin = [24.9780309, 67.0820572] as const;
const venueLink = "https://maps.app.goo.gl/yV2YVwqzmmWzPj9NA";

// The verified pin lies near the seam of two adjacent Web Mercator tiles.
const zoom = 16;
const x = ((pin[1] + 180) / 360) * 2 ** zoom;
const y =
  (1 - Math.asinh(Math.tan((pin[0] * Math.PI) / 180)) / Math.PI) *
  2 ** (zoom - 1);

function VenueMap({
  location,
  verified,
}: {
  location: string;
  verified: boolean;
}) {
  const { t, lang } = useText();
  const box = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || !verified) return;
    // Chromium can paint cross-origin frames at the wrong scale in mobile emulation.
    const observer = new ResizeObserver(([entry]) => {
      const pixels = entry.devicePixelContentBoxSize?.[0]?.inlineSize;
      if (pixels)
        setPreview(
          Math.abs(entry.contentRect.width * window.devicePixelRatio - pixels) >
            2,
        );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [verified]);
  const label = t("Directions on Google Maps", "گوگل میپس پر راستہ دیکھیں");
  return (
    <div className="venue-map" ref={box}>
      {preview && verified ? (
        <>
          <a
            className="map-directions"
            href={venueLink}
            aria-label={label}
            target="_blank"
            rel="noopener noreferrer"
          >
            {failed ? (
              label
            ) : (
              <>
                <span
                  className="map-tiles"
                  dir="ltr"
                  style={{
                    transform: `translate(${-(x % 1) * 50}%, ${-(y % 1) * 100}%)`,
                  }}
                >
                  {[0, 1].map((offset) => (
                    <img
                      key={offset}
                      width="256"
                      height="256"
                      loading="lazy"
                      referrerPolicy="origin"
                      alt=""
                      onError={() => setFailed(true)}
                      src={`https://tile.openstreetmap.org/${zoom}/${Math.floor(x) + offset}/${Math.floor(y)}.png`}
                    />
                  ))}
                </span>
                <span className="map-marker">
                  <LocationPin size={25} />
                </span>
              </>
            )}
          </a>
          {!failed && (
            <a
              className="map-credit"
              dir="ltr"
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
            >
              © OpenStreetMap contributors
            </a>
          )}
        </>
      ) : (
        <iframe
          title={t("Venue location on Google Maps", "گوگل میپس پر مقام")}
          src={`https://www.google.com/maps?output=embed&z=16&hl=${lang}&q=${encodeURIComponent(location)}`}
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      )}
    </div>
  );
}

export function VenueFooter({ p, date }: Pick<VisitorProps, "p" | "date">) {
  const { ur, t, lang } = useText();
  // Short links can't be embedded. Use the verified pin only for this exact link.
  const location = p?.map === venueLink ? pin.join(",") : p?.address?.en.trim();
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
          <VenueMap location={location} verified={p?.map === venueLink} />
        )}
      </div>
      <div className="venue-base">
        <small>
          © {date.slice(0, 4)} {t("Aqsa Indoor Games", "اقصیٰ انڈور گیمز")}
        </small>
        <a href="/admin">{t("Admin", "ایڈمن")}</a>
      </div>
    </footer>
  );
}
