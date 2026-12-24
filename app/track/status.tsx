"use client";
import { useEffect, useState } from "react";
import type { track } from "@/lib/reserve";
import { dateOf } from "@/lib/calendar";
import {
  ErrorText,
  Label,
  Button,
  useText,
  useLive,
  api,
  cash,
  clock,
} from "../ui";
import { PlayTime, Progress, Help, BookLink, BookingCosts } from "../visitor";
import "../visitor.css";

function Copy({
  value,
  privateLink = false,
}: {
  value: string;
  privateLink?: boolean;
}) {
  const { t } = useText();
  const [copied, setCopied] = useState("");
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(value);
        } catch {
          window.prompt(t("Copy", "کاپی کریں"), value);
        }
      }}
    >
      {copied === value
        ? t("Copied ✓", "کاپی ہو گیا ✓")
        : privateLink
          ? t("Copy booking link", "بکنگ لنک کاپی کریں")
          : t("Copy", "کاپی کریں")}
    </button>
  );
}

export function Tracking({ secret }: { secret: string }) {
  const { t } = useText();
  const {
    data: b,
    error,
    reload,
  } = useLive<Awaited<ReturnType<typeof track>>>(
    "track/" + encodeURIComponent(secret),
  );
  const [now, tick] = useState(0),
    [busy, set] = useState(false),
    [failure, fail] = useState("");
  const [sent, setSent] = useState(false);
  const [receipt, chooseReceipt] = useState<File>();
  function validReceipt(file: File) {
    return (
      file.size > 0 &&
      file.size <= 5242880 &&
      ["image/png", "image/jpeg", "image/webp"].includes(file.type)
    );
  }
  useEffect(() => {
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (b?.status !== "held" && b?.status !== "correction") setSent(false);
  }, [b?.status]);
  if (!b)
    return error ? (
      <article>
        <ErrorText error={error} />
        <div className="row">
          <button onClick={reload}>{t("Try again", "دوبارہ کوشش کریں")}</button>
          <a href="/">{t("Home", "ہوم")}</a>
        </div>
      </article>
    ) : (
      <p role="status">{t("Checking booking…", "بکنگ چیک ہو رہی ہے")}</p>
    );
  const seconds = Math.ceil((b.deadline - now) / 1000);
  const waiting = b.status === "held" || b.status === "correction";
  const status =
    waiting && sent ? "review" : waiting && seconds <= 0 ? "expired" : b.status;
  const paying = status === "held" || status === "correction";
  const ended = [
    "rejected",
    "expired",
    "cancelled",
    "completed",
    "no-show",
  ].includes(status);
  const directions: Record<string, string> = {
    held: t(
      "Your time is held. Send the advance to one account below, then upload your receipt.",
      "وقت عارضی طور پر روک لیا گیا ہے۔ نیچے کسی ایک اکاؤنٹ میں پیشگی رقم بھیجیں، پھر رسید اپ لوڈ کریں۔",
    ),
    correction: t(
      "Upload a clearer receipt. If you already paid, do not pay again.",
      "صاف رسید دوبارہ اپ لوڈ کریں۔ اگر ادائیگی ہو چکی ہے تو دوبارہ رقم نہ بھیجیں۔",
    ),
    review: t(
      "Receipt received. Staff will verify it. Check this page for confirmation and do not pay again.",
      "رسید موصول ہو گئی۔ عملہ تصدیق کرے گا۔ اسی صفحے پر نتیجہ دیکھیں، دوبارہ رقم نہ بھیجیں۔",
    ),
    confirmed: t(
      "Show your booking ID when you arrive and pay any amount left.",
      "پہنچنے پر بکنگ نمبر دکھائیں اور باقی رقم ادا کریں۔",
    ),
    expired: t(
      "Your time is no longer reserved. If you paid, contact staff before booking again.",
      "وقت کی بکنگ ختم ہو گئی۔ رقم بھیج چکے ہیں تو دوبارہ بکنگ سے پہلے عملے سے رابطہ کریں۔",
    ),
    rejected: t(
      "Contact staff if you have already paid.",
      "رقم بھیج چکے ہیں تو عملے سے رابطہ کریں۔",
    ),
    cancelled: t(
      "This booking is cancelled. Contact staff about any payment.",
      "یہ بکنگ منسوخ ہے۔ ادائیگی کے لیے عملے سے رابطہ کریں۔",
    ),
    completed: t(
      "Thanks for playing. You can book your next game below.",
      "کھیلنے کا شکریہ۔ اگلی بکنگ نیچے سے کریں۔",
    ),
    "no-show": t(
      "Contact staff if this attendance record is incorrect.",
      "اگر حاضری غلط ہے تو عملے سے رابطہ کریں۔",
    ),
  };
  return (
    <div className="journey">
      <Progress current={paying ? 2 : 3} />
      <div className="row step-heading">
        <h1 aria-live="polite">
          {status === "held" ? (
            t("Pay your advance", "پیشگی رقم ادا کریں")
          ) : (
            <Label code={status} />
          )}
        </h1>
        <button onClick={reload}>{t("Refresh", "تازہ کریں")}</button>
      </div>
      <p>{directions[status]}</p>
      {b.reason && <p className="warn">{b.reason}</p>}
      <div className="private-link">
        <div>
          <strong>{t("Keep your booking link", "اپنا بکنگ لنک رکھیں")}</strong>
          <small>
            {t(
              "Use this link to check your booking. Keep it private.",
              "بکنگ چیک کرنے کے لیے یہ لنک استعمال کریں۔ اسے کسی سے شیئر نہ کریں۔",
            )}
          </small>
        </div>
        <Copy privateLink value={location.origin + location.pathname} />
      </div>
      <div className="checkout">
        <div>
          {paying && (
            <article className="transfer">
              <div className="row">
                <h2>
                  {t("Amount to send", "بھیجنے کی رقم")} {cash(b.advance)}
                </h2>
                <bdi className="timer" role="timer">
                  {Math.floor(seconds / 60)}:
                  {String(seconds % 60).padStart(2, "0")}
                </bdi>
              </div>
              <p>
                {t("Send receipt by", "رسید بھیجنے کا آخری وقت")}{" "}
                <bdi>
                  {dateOf(b.deadline)} · {clock(b.deadline)}
                </bdi>{" "}
                {t("Pakistan time", "پاکستانی وقت")}
              </p>
              {!b.accounts?.length && (
                <p role="alert">
                  {t(
                    "No payment account available. Contact the venue before paying.",
                    "اکاؤنٹ دستیاب نہیں۔ ادائیگی سے پہلے انتظامیہ سے رابطہ کریں۔",
                  )}
                </p>
              )}
              {b.accounts?.map((a, i) => (
                <div className="account-row" key={i}>
                  <div>
                    <small>
                      {a.method} · {a.title}
                    </small>
                    <strong>
                      <bdi>{a.number}</bdi>
                    </strong>
                  </div>
                  <Copy value={a.number} />
                </div>
              ))}
              <p className="warn">
                {t(
                  "Already paid? Only upload your receipt.",
                  "رقم بھیج چکے ہیں؟ صرف رسید اپ لوڈ کریں۔",
                )}
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const file = new FormData(e.currentTarget).get(
                    "proof",
                  ) as File;
                  if (!validReceipt(file)) return fail("image");
                  set(true);
                  fail("");
                  try {
                    await api("holds/" + b.id + "/proof", null, {
                      method: "POST",
                      headers: { Authorization: "Bearer " + secret },
                      body: file,
                    });
                    setSent(true);
                    reload();
                    window.scrollTo(0, 0);
                  } catch (e) {
                    fail(e instanceof Error ? e.message : "server");
                  } finally {
                    set(false);
                  }
                }}
              >
                <h3>{t("Upload your receipt", "رسید اپ لوڈ کریں")}</h3>
                <label>
                  {t(
                    "Payment screenshot · 5 MB max",
                    "ادائیگی کی تصویر · پانچ ایم بی تک",
                  )}
                  <input
                    name="proof"
                    disabled={busy}
                    onChange={(event) => {
                      const next = event.target.files?.[0];
                      chooseReceipt(next);
                      fail(next && !validReceipt(next) ? "image" : "");
                    }}
                    type="file"
                    required
                    accept="image/jpeg,image/png,image/webp"
                  />
                </label>
                <ErrorText error={failure} />
                {receipt && !failure && !busy && (
                  <small role="status" className="accent">
                    {t("Ready to send", "بھیجنے کے لیے تیار")} ·{" "}
                    {Math.ceil(receipt.size / 1024)} KB
                  </small>
                )}
                <Button
                  primary
                  disabled={busy || !receipt || !validReceipt(receipt)}
                >
                  {busy
                    ? t("Uploading…", "اپ لوڈ جاری ہے…")
                    : t("Send receipt", "رسید بھیجیں")}
                </Button>
              </form>
            </article>
          )}

          {!paying && (
            <article>
              <h2>{t("Booking status", "بکنگ کی حالت")}</h2>
              <strong className="accent">{b.ref}</strong>
              <PlayTime start={b.start} end={b.end} />
              {ended && <BookLink />}
            </article>
          )}
        </div>
        <div>
          <article>
            {paying && (
              <>
                <strong>{b.ref}</strong>
                <PlayTime start={b.start} end={b.end} />
              </>
            )}
            <BookingCosts
              mode={status === "confirmed" ? "confirmed" : "pending"}
              total={b.total}
              amount={b.paid}
            />
          </article>
          <Help contact={b.contact} reference={b.ref} />
        </div>
      </div>
    </div>
  );
}
