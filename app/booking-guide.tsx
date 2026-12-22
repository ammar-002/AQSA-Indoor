import { useText } from "./ui";

function Calendar() {
  return (
    <>
      <path d="M10 14h43v38H10z" fill="var(--page)" />
      <path className="guide-accent" d="M10 14h43v10H10z" />
      <path d="M20 9v9m23-9v9M17 31h4m6 0h4m6 0h4m-24 8h4m6 0h4m-14 7h4" />
      <circle cx="50" cy="44" r="14" fill="var(--page)" />
      <path d="M50 36v8l6 3" />
    </>
  );
}
function Reservation() {
  return (
    <g transform="rotate(-8 36 34)">
      <path
        d="M5 16h62v13a6 6 0 0 0 0 12v13H5V41a6 6 0 0 0 0-12z"
        fill="var(--page)"
      />
      <path d="M51 17v36" strokeDasharray="2 4" />
      <circle className="guide-accent" cx="21" cy="30" r="5" />
      <path className="guide-accent" d="M12 44a9 8 0 0 1 18 0z" />
      <path d="M35 30h9m-9 7h5m17-11v18m4-18v18" />
    </g>
  );
}
function Receipt() {
  return (
    <>
      <path
        d="M13 56V9l5 3 5-3 5 3 5-3 5 3 5-3 5 3 5-3v47l-5-3-5 3-5-3-5 3-5-3-5 3-5-3z"
        fill="var(--page)"
      />
      <path d="M21 22h14m7 0h3m-24 8h11m10 0h3m-24 8h19m-19 7h8" />
      <circle cx="52" cy="44" r="14" className="guide-accent" />
      <path className="guide-ink" d="M52 51V37m-6 6 6-6 6 6" />
    </>
  );
}
function Confirmation() {
  return (
    <>
      <rect x="15" y="5" width="32" height="54" rx="4" fill="var(--page)" />
      <path d="M26 10h10m-7 44h4M15 15h32M15 49h32" />
      <path className="guide-accent" d="M29 21h35v21H42l-9 6v-6h-4z" />
      <path className="guide-ink" d="m40 31 5 5 9-10" />
    </>
  );
}

export function BookingGuide() {
  const { t } = useText();
  const steps = [
    {
      Art: Calendar,
      title: t("Pick a time", "وقت چنیں"),
      text: t(
        "Choose a date and time. Add the next slot to play longer.",
        "تاریخ اور وقت چنیں۔ زیادہ دیر کھیلنے کے لیے اگلا سلاٹ بھی چنیں۔",
      ),
    },
    {
      Art: Reservation,
      title: t("Reserve your slot", "سلاٹ روکیں"),
      text: t(
        "Enter your name and WhatsApp number to hold the time.",
        "وقت روکنے کے لیے نام اور واٹس ایپ نمبر لکھیں۔",
      ),
    },
    {
      Art: Receipt,
      title: t("Pay the advance", "پیشگی رقم ادا کریں"),
      text: t(
        "Transfer the advance and upload your receipt.",
        "پیشگی رقم بھیج کر رسید اپ لوڈ کریں۔",
      ),
    },
    {
      Art: Confirmation,
      title: t("Check your booking", "بکنگ چیک کریں"),
      text: t(
        "Use your booking link to check if your time is confirmed.",
        "تصدیق دیکھنے کے لیے اپنا بکنگ لنک کھولیں۔",
      ),
    },
  ];
  return (
    <section className="guide" id="guide">
      <h2>{t("How to book", "بکنگ کا طریقہ")}</h2>
      <ol>
        {steps.map(({ Art, title, text }, i) => (
          <li key={title}>
            <svg
              aria-hidden="true"
              viewBox="0 0 72 64"
              width="72"
              height="64"
              stroke="currentColor"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Art />
            </svg>
            <div>
              <h3>
                <span aria-hidden>0{i + 1}</span>
                {title}
              </h3>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
