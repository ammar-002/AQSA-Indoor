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
  primary = false,
}: {
  value: string;
  privateLink?: boolean;
  primary?: boolean;
}) {
  const { t } = useText();
  const [copied, setCopied] = useState("");
  return (
    <Button
      primary={primary}
      aria-live="polite"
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
    </Button>
  );
}

type Booking = Awaited<ReturnType<typeof track>>;

function PaymentAccount({ accounts = [] }: { accounts?: Booking["accounts"] }) {
  const { t } = useText();
  const [selected, select] = useState(0);
  const index = accounts[selected] ? selected : 0;
  const account = accounts[index];
  if (!account)
    return (
      <p role="alert">
        {t(
          "No account available. Contact staff before paying.",
          "اکاؤنٹ دستیاب نہیں۔ ادائیگی سے پہلے رابطہ کریں۔",
        )}
      </p>
    );
  return (
    <>
      {accounts.length > 1 && (
        <select
          aria-label={t("Payment account", "ادائیگی کا اکاؤنٹ")}
          value={index}
          onChange={(e) => select(Number(e.currentTarget.value))}
        >
          {accounts.map((a, i) => (
            <option key={i} value={i}>
              {a.method} · {a.title} · {a.number.slice(-4)}
            </option>
          ))}
        </select>
      )}
      <div className="account-row">
        <div>
          {accounts.length === 1 && (
            <small>
              {account.method} · {account.title}
            </small>
          )}
          <strong>
            <bdi>{account.number}</bdi>
          </strong>
        </div>
        <Copy value={account.number} />
      </div>
    </>
  );
}

function ReceiptForm({
  id,
  secret,
  onSent,
}: {
  id: string;
  secret: string;
  onSent: () => void;
}) {
  const { t } = useText();
  const [busy, set] = useState(false),
    [failure, fail] = useState("");
  const [receipt, chooseReceipt] = useState<File>();
  function validReceipt(file: File) {
    return (
      file.size > 0 &&
      file.size <= 5242880 &&
      ["image/png", "image/jpeg", "image/webp"].includes(file.type)
    );
  }

  const ready = receipt && validReceipt(receipt);
  const picker = ready
    ? t("Change screenshot", "تصویر بدلیں")
    : t("Choose screenshot", "اسکرین شاٹ چنیں");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !ready) return;
        set(true);
        fail("");
        try {
          await api("holds/" + id + "/proof", null, {
            method: "POST",
            headers: { Authorization: "Bearer " + secret },
            body: receipt,
          });
          onSent();
        } catch (e) {
          fail(e instanceof Error ? e.message : "server");
        } finally {
          set(false);
        }
      }}
    >
      <label className={ready ? "receipt-picker" : "receipt-picker primary"}>
        {!ready && (
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5" />
          </svg>
        )}
        {picker}
        <input
          type="file"
          name="proof"
          disabled={busy}
          required
          accept="image/jpeg,image/png,image/webp"
          aria-describedby="receipt-hint"
          onChange={(event) => {
            const next = event.target.files?.[0];
            chooseReceipt(next);
            fail(next && !validReceipt(next) ? "image" : "");
          }}
        />
      </label>
      <small id="receipt-hint" role="status">
        {ready ? (
          <>
            <bdi>{receipt.name}</bdi> · {Math.ceil(receipt.size / 1024)} KB
            {!failure && !busy && (
              <span className="accent">
                {" "}
                · {t("Ready to send", "بھیجنے کے لیے تیار")}
              </span>
            )}
          </>
        ) : (
          t("JPG, PNG, WebP · Max 5 MB", "JPG، PNG، WebP · زیادہ سے زیادہ 5 MB")
        )}
      </small>
      <ErrorText error={failure} />
      <Button
        primary
        className="send-receipt"
        hidden={!ready}
        disabled={busy || !ready}
      >
        {busy
          ? t("Uploading…", "اپ لوڈ جاری ہے…")
          : t("Send receipt", "رسید بھیجیں")}
      </Button>
    </form>
  );
}

export function Tracking({ secret }: { secret: string }) {
  const { t } = useText();
  const {
    data: b,
    error,
    reload,
  } = useLive<Booking>("track/" + encodeURIComponent(secret));
  const [now, tick] = useState(0);
  const [sent, setSent] = useState(false);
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
    correction: t(
      "Already paid? Don’t pay again.",
      "رقم بھیج چکے ہیں تو دوبارہ نہ دیں۔",
    ),
    review: t(
      "Receipt received. Check here for confirmation. Don’t pay again.",
      "رسید مل گئی۔ تصدیق یہیں دیکھیں۔ دوبارہ رقم نہ بھیجیں۔",
    ),
    confirmed: t("Show this ID on arrival.", "آمد پر یہ نمبر دکھائیں۔"),
    expired: t(
      "Slot released. Paid already? Contact staff before rebooking.",
      "وقت ختم ہو گیا۔ ادائیگی کی ہے تو نئی بکنگ سے پہلے رابطہ کریں۔",
    ),
    rejected: t(
      "Already paid? Contact staff.",
      "ادائیگی کر چکے ہیں تو رابطہ کریں۔",
    ),
    cancelled: t("Contact staff about payments.", "ادائیگی کے لیے رابطہ کریں۔"),
    completed: t("Thanks for playing!", "کھیلنے کا شکریہ۔"),
    "no-show": t(
      "Incorrect attendance? Contact staff.",
      "حاضری غلط ہے؟ رابطہ کریں۔",
    ),
  };
  const summary = (
    <BookingCosts
      mode={status === "confirmed" ? "confirmed" : "pending"}
      total={b.total}
      amount={b.paid}
    />
  );
  return (
    <div className="journey tracking">
      <Progress current={paying ? 2 : 3} />
      <div className="row step-heading">
        <h1 aria-live="polite">
          {status === "held" ? (
            t("Pay advance", "پیشگی ادائیگی")
          ) : (
            <Label code={status} />
          )}
        </h1>
        <button onClick={reload}>{t("Refresh", "تازہ کریں")}</button>
      </div>
      {directions[status] && (
        <p className="status-note">{directions[status]}</p>
      )}
      {b.reason && <p className="warn">{b.reason}</p>}
      <div className="checkout tracking-content">
        {paying && (
          <article className="transfer">
            <div className="row payment-head">
              <h2>
                {status === "held"
                  ? cash(b.advance)
                  : t("New receipt", "نئی رسید")}
              </h2>
              <bdi
                className="timer"
                role="timer"
                aria-label={t("Time left", "باقی وقت")}
              >
                {Math.floor(seconds / 60)}:
                {String(seconds % 60).padStart(2, "0")}
              </bdi>
            </div>
            <small>
              {t("Send receipt by", "رسید کی آخری مہلت")}{" "}
              <bdi>
                {dateOf(b.deadline) !== dateOf(now) && dateOf(b.deadline) + " "}
                {clock(b.deadline)} PKT
              </bdi>
            </small>
            {status === "held" && (
              <>
                <PaymentAccount accounts={b.accounts} />
                <p>
                  {t(
                    "Already paid? Just send the screenshot.",
                    "ادائیگی ہو گئی؟ صرف اسکرین شاٹ بھیجیں۔",
                  )}
                </p>
              </>
            )}
            <ReceiptForm
              key={status}
              id={b.id}
              secret={secret}
              onSent={() => {
                setSent(true);
                reload();
                window.scrollTo(0, 0);
              }}
            />
          </article>
        )}
        <div className="booking-record">
          <article>
            <div className="row booking-id">
              <span>{t("Booking ID", "بکنگ نمبر")}</span>
              <bdi>{b.ref}</bdi>
            </div>
            <PlayTime start={b.start} end={b.end} />
            {status === "confirmed" ? (
              summary
            ) : (
              <details className="cost-details">
                <summary>
                  {t("Payment details", "ادائیگی کی تفصیل")}{" "}
                  <span aria-hidden="true">⌄</span>
                </summary>
                {summary}
              </details>
            )}
          </article>
          <div className="private-link">
            <Copy
              key={status}
              privateLink
              primary={!paying && !ended}
              value={location.origin + location.pathname}
            />
            <small>
              {t("Private link · Don’t share", "ذاتی لنک · شیئر نہ کریں")}
            </small>
          </div>
          <div className="row booking-help">
            <Help contact={b.contact} reference={b.ref} />
            {ended && <BookLink />}
          </div>
        </div>
      </div>
    </div>
  );
}
