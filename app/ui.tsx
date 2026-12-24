"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  type ReactNode,
  type ButtonHTMLAttributes,
} from "react";
import { Slot as RadixSlot } from "@radix-ui/react-slot";
import { HomeNavigation, VenueBrand } from "./site-nav";
import { usePathname } from "next/navigation";
import { cva } from "class-variance-authority";
import { dateOf, day, type Slot } from "@/lib/calendar";
const Context = createContext({ ur: false, online: true });
export function useText() {
  const { ur, online } = useContext(Context);
  return {
    ur,
    online,
    t: (en: string, u: string) => (ur ? u : en),
    lang: ur ? ("ur" as const) : ("en" as const),
  };
}
const button = cva("transition-colors", {
  variants: { primary: { true: "primary" } },
});
export function Button({
  asChild,
  primary,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
  primary?: boolean;
}) {
  const Component = asChild ? RadixSlot : "button";
  return <Component className={button({ primary, className })} {...props} />;
}
function remember(key: "language" | "theme", value: string) {
  document.cookie =
    key +
    "=" +
    encodeURIComponent(value) +
    "; Max-Age=31536000; Path=/; SameSite=Lax" +
    (location.protocol === "https:" ? "; Secure" : "");
}
function ThemeSwitch({ initial }: { initial: "dark" | "light" }) {
  const { t } = useText();
  const [theme, setTheme] = useState(initial);
  const light = theme === "light";
  const label = light
    ? t("Use dark mode", "ڈارک موڈ")
    : t("Use light mode", "لائٹ موڈ");
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={() => {
        const next = light ? "dark" : "light";
        document.documentElement.dataset.theme = next;
        remember("theme", next);
        setTheme(next);
      }}
    >
      <svg
        aria-hidden="true"
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        {light ? (
          <path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
          </>
        )}
      </svg>
    </button>
  );
}
export function Shell({
  theme,
  children,
  initial,
  demo,
}: {
  demo: boolean;
  theme: "dark" | "light";
  children: ReactNode;
  initial: string;
}) {
  const home = usePathname() === "/";
  const [ur, set] = useState(initial === "ur"),
    [online, connect] = useState(true);
  useEffect(() => {
    const change = () => connect(navigator.onLine);
    change();
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    return () => {
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
    };
  }, []);
  return (
    <Context.Provider value={{ ur, online }}>
      <header className={home ? "site-header" : undefined}>
        <VenueBrand home={home} ur={ur} />
        {home && <HomeNavigation ur={ur} />}
        <ThemeSwitch initial={theme} />
        <button
          onClick={() => {
            const l = ur ? "en" : "ur";
            remember("language", l);
            document.documentElement.lang = l;
            document.documentElement.dir = ur ? "ltr" : "rtl";
            set(!ur);
          }}
        >
          {ur ? "English" : "اردو"}
        </button>
      </header>
      {!online && (
        <p role="alert">
          {ur ? "انٹرنیٹ دوبارہ جوڑیں" : "Reconnect to continue"}
        </p>
      )}
      {demo && (
        <aside className="demo-note">
          {ur
            ? "آزمائشی ورژن · رقم یا ذاتی معلومات نہ بھیجیں۔"
            : "Demo · Use fictional details. Do not send money."}{" "}
          <a href="/admin">{ur ? "عملہ" : "Staff"} ↗</a>
        </aside>
      )}
      <main
        onClickCapture={(e) => {
          if (
            demo &&
            e.target instanceof Element &&
            e.target.closest('a[href^="https://wa.me/"]')
          ) {
            e.preventDefault();
            window.alert(
              ur
                ? "آزمائشی ورژن میں واٹس ایپ بند ہے۔"
                : "WhatsApp is disabled in this demo.",
            );
          }
        }}
      >
        <fieldset disabled={!online} className="min-w-0">
          {children}
        </fieldset>
      </main>
    </Context.Provider>
  );
}
export const cash = (n: number) =>
  "Rs " + (n / 100).toLocaleString("en-PK", { maximumFractionDigits: 2 });
export const clock = (n: number) =>
  new Date(n).toLocaleTimeString("en-US", {
    timeZone: "Asia/Karachi",
    hour: "numeric",
    minute: "2-digit",
  });
export const range = (s: number, e: number) =>
  dateOf(s) +
  " · " +
  clock(s) +
  " – " +
  (dateOf(e) !== dateOf(s) ? dateOf(e) + " " : "") +
  clock(e);
export const wa = (phone: string, message: string) =>
  "https://wa.me/" +
  phone.replace("+", "") +
  "?text=" +
  encodeURIComponent(message);
const words: Record<string, [string, string]> = {
  available: ["Available", "دستیاب"],
  selected: ["Selected", "منتخب"],
  held: ["Waiting for receipt", "رسید کا انتظار ہے"],
  block: ["Blocked", "بند"],
  booked: ["Booked", "بک ہے"],
  closed: ["Closed", "بند"],
  review: ["Payment under review", "ادائیگی کی جانچ جاری ہے"],
  confirmed: ["Confirmed", "تصدیق ہو گئی"],
  expired: ["Time ran out", "وقت ختم ہو گیا"],
  rejected: ["Receipt rejected", "رسید مسترد ہو گئی"],
  correction: ["Send a new receipt", "نئی رسید بھیجیں"],
  cancelled: ["Cancelled", "منسوخ"],
  completed: ["Completed", "مکمل"],
  "no-show": ["Did not arrive", "نہیں آئے"],
  wrongPassword: ["Current password is incorrect.", "موجودہ پاس ورڈ غلط ہے۔"],
  samePassword: ["Choose a different password.", "دوسرا پاس ورڈ منتخب کریں۔"],
  passwordLength: [
    "Use at least 12 characters excluding outer spaces and at most 72 bytes.",
    "کم از کم ۱۲ حروف اور زیادہ سے زیادہ ۷۲ بائٹس استعمال کریں۔",
  ],
  mismatch: ["New passwords do not match.", "نئے پاس ورڈ ایک جیسے نہیں ہیں۔"],
  unavailableTime: [
    "Time unavailable. Check opening hours, breaks and existing bookings.",
    "وقت دستیاب نہیں۔ اوقات، وقفے اور بکنگ دیکھیں۔",
  ],
  priceReason: [
    "Enter a reason for changing the price.",
    "قیمت بدلنے کی وجہ لکھیں۔",
  ],
  staleStaff: [
    "Staff access has changed. Refresh and check the account again.",
    "عملے کی رسائی بدل گئی ہے۔ صفحہ تازہ کر کے اکاؤنٹ دوبارہ دیکھیں۔",
  ],
  staleProof: [
    "A new receipt was sent. Refresh to check it.",
    "نئی رسید موصول ہوئی ہے۔ صفحہ تازہ کر کے چیک کریں۔",
  ],
  conflict: [
    "Availability or price changed. Refresh and check again.",
    "وقت یا قیمت بدل گئی ہے۔ دوبارہ دیکھیں۔",
  ],
  invalid: ["Check the entered details.", "درج کردہ معلومات چیک کریں۔"],
  login: ["Sign in again.", "دوبارہ لاگ ان کریں۔"],
  missing: [
    "Link unavailable. Contact the venue.",
    "لنک دستیاب نہیں۔ انتظامیہ سے رابطہ کریں۔",
  ],
  denied: ["Owner access required.", "مالک کی اجازت ضروری ہے۔"],
  setup: [
    "Online booking is not open yet.",
    "آن لائن بکنگ ابھی شروع نہیں ہوئی۔",
  ],
  advance: [
    "Check the required advance and payment method.",
    "پیشگی رقم اور طریقہ چیک کریں۔",
  ],
  amount: ["Check how much is left to pay.", "باقی رقم چیک کریں۔"],
  image: [
    "Use a valid JPEG, PNG or WebP up to 5 MB.",
    "پانچ ایم بی تک درست تصویر منتخب کریں۔",
  ],
  slow: ["Too many attempts. Try in ten minutes.", "دس منٹ بعد کوشش کریں۔"],
  settle: [
    "Check payments for existing bookings first.",
    "پہلے موجودہ بکنگ کی ادائیگیاں چیک کریں۔",
  ],
  server: [
    "Request failed. Please retry.",
    "درخواست ناکام ہوئی۔ دوبارہ کوشش کریں۔",
  ],
};
export function statusText(code: string, ur: boolean) {
  return (words[code] || words.server)[ur ? 1 : 0];
}
export function Label({ code }: { code: string }) {
  const { ur } = useText();
  return statusText(code, ur);
}
export function ErrorText({ error }: { error: string }) {
  return error ? (
    <p role="alert">
      <Label code={error} />
    </p>
  ) : null;
}
export async function api<T>(
  path: string,
  body?: unknown,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch("/api/" + path, {
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
    ...init,
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "server");
  return data;
}
export function useLive<T>(path: string, initial?: T, retainDraft = false) {
  const [source, sourceIs] = useState(path),
    [data, set] = useState(initial),
    [error, fail] = useState(""),
    [rev, refresh] = useState(0);
  useEffect(() => {
    let active = true,
      seq = 0;
    function load() {
      const id = ++seq;
      api<T>(path)
        .then((v) => {
          if (active && id === seq) {
            sourceIs(path);
            set(v);
            fail("");
          }
        })
        .catch((e) => {
          if (active && id === seq) {
            fail(e.message);
            if (!retainDraft || ["login", "denied"].includes(e.message))
              set(undefined);
          }
        });
    }
    load();
    const timer = setInterval(load, 30000);
    window.addEventListener("focus", load);
    window.addEventListener("online", load);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", load);
      window.removeEventListener("online", load);
    };
  }, [path, rev, retainDraft]);
  return {
    data: source === path ? data : undefined,
    error,
    reload: () => refresh((v) => v + 1),
  };
}
export function useSubmit() {
  const key = useRef({ input: "", key: "" }),
    [busy, set] = useState(false),
    [error, fail] = useState("");
  async function send<T>(
    path: string,
    body: object,
    success: (value: T) => void,
  ) {
    if (busy) return;
    const input = JSON.stringify(body);
    if (key.current.input !== input)
      key.current = { input, key: crypto.randomUUID() };
    set(true);
    fail("");
    try {
      const data = await api<T>(path, { ...body, key: key.current.key });
      key.current.input = "";
      success(data);
    } catch (e) {
      fail(e instanceof Error ? e.message : "server");
    } finally {
      set(false);
    }
  }
  return { send, busy, error, clearError: () => fail("") };
}
export function GuestFields() {
  const { t } = useText();
  return (
    <>
      <label>
        {t("Name", "نام")}
        <input
          name="name"
          autoComplete="name"
          required
          maxLength={180}
          pattern=".*\S.*"
        />
      </label>
      <label>
        {t("WhatsApp number", "واٹس ایپ نمبر")}
        <input
          dir="ltr"
          name="phone"
          placeholder="03XX XXXXXXX"
          type="tel"
          autoComplete="tel"
          required
          maxLength={25}
          pattern="(0|\+92)[ ]*3([ ]*[0-9]){9}[ ]*"
          title={t(
            "Use a number like 03001234567 or +923001234567",
            "مثال 03001234567 یا +923001234567",
          )}
        />
      </label>
    </>
  );
}
export function fitsSelection(
  chosen: number[],
  lastEnd: number | undefined,
  slot: Slot,
) {
  return (
    chosen.length < 96 &&
    lastEnd !== undefined &&
    Math.max(lastEnd, slot.end) - Math.min(chosen[0], slot.start) <= day
  );
}
export function Slots({
  slots,
  chosen,
  choose,
  inspect,
  visible = slots,
  renderTime,
}: {
  visible?: Slot[];
  renderTime?: (slot: Slot) => React.ReactNode;
  slots: Slot[];
  chosen: number[];
  choose: (a: number[]) => void;
  inspect?: (s: Slot) => void;
}) {
  const { t } = useText();
  const first = chosen[0],
    last = chosen.at(-1);
  const lastEnd = slots.find((s) => s.start === last)?.end;
  return (
    <>
      {inspect && chosen.length > 0 && (
        <p>
          {t(
            "Choose times next to each other. Tap the first or last to remove it.",
            "ایک ساتھ لگے اوقات چنیں۔ پہلا یا آخری وقت ہٹانے کے لیے اسے دبائیں۔",
          )}
        </p>
      )}
      {visible.map((s) => {
        const on = chosen.includes(s.start);
        const adjacent = on
          ? s.start === first || s.start === last
          : !chosen.length || s.end === first || lastEnd === s.start;
        const valid =
          adjacent &&
          (on || !chosen.length || fitsSelection(chosen, lastEnd, s));
        const replace = !inspect && !on && !adjacent;
        return (
          <button
            key={s.start}
            type="button"
            className="slot"
            aria-pressed={on}
            disabled={s.state === "available" ? !valid && !replace : !inspect}
            onClick={() =>
              s.state !== "available"
                ? inspect?.(s)
                : choose(
                    on
                      ? chosen.filter((v) => v !== s.start)
                      : replace
                        ? [s.start]
                        : [...chosen, s.start].sort((a, b) => a - b),
                  )
            }
          >
            {renderTime ? (
              <>
                {renderTime(s)}
                <span className="sr-only">
                  {dateOf(s.start)} –{" "}
                  {dateOf(s.end) !== dateOf(s.start) && dateOf(s.end) + " "}
                  {clock(s.end)} <Label code={on ? "selected" : s.state} />
                </span>
              </>
            ) : (
              <>
                <span dir="ltr">
                  {dateOf(s.start) !== dateOf(slots[0].start) &&
                    dateOf(s.start) + " "}
                  {clock(s.start)} –{" "}
                  {dateOf(s.end) !== dateOf(s.start) && dateOf(s.end) + " "}
                  {clock(s.end)}
                </span>
                <b className={!on && s.state === "available" ? "accent" : ""}>
                  <Label code={on ? "selected" : s.state} />
                </b>
                <span dir="ltr">{s.price ? cash(s.price) : "—"}</span>
              </>
            )}
          </button>
        );
      })}
    </>
  );
}
