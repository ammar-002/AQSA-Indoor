import { useRef, useState } from "react";
import { api, ErrorText, useText } from "../ui";
import { fields } from "./shared";

export function AccountSecurity({
  canLeave,
  onChanged,
}: {
  canLeave: () => boolean;
  onChanged: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { t } = useText();
  const [busy, setBusy] = useState(false),
    [error, fail] = useState("");
  const inputs = [
    ["currentPassword", t("Current password", "موجودہ پاس ورڈ")],
    ["newPassword", t("New password", "نیا پاس ورڈ")],
    ["confirmPassword", t("Repeat new password", "نیا پاس ورڈ دوبارہ لکھیں")],
  ];
  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (canLeave()) dialog.current?.showModal();
        }}
      >
        {t("Change password", "پاس ورڈ بدلیں")}
      </button>
      <dialog
        ref={dialog}
        className="account-dialog"
        aria-labelledby="password-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={(e) => {
          e.currentTarget.querySelector("form")?.reset();
          fail("");
        }}
      >
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const form = e.currentTarget;
            const { currentPassword, newPassword, confirmPassword } =
              fields(form);
            if (newPassword !== confirmPassword) return fail("mismatch");
            if (
              newPassword.trim().length < 12 ||
              new TextEncoder().encode(newPassword).length > 72
            )
              return fail("passwordLength");
            setBusy(true);
            fail("");
            try {
              await api("admin/password", { currentPassword, newPassword });
              form.reset();
              onChanged();
            } catch (e) {
              fail(
                e instanceof Error &&
                  [
                    "wrongPassword",
                    "samePassword",
                    "login",
                    "slow",
                    "invalid",
                    "passwordLength",
                  ].includes(e.message)
                  ? e.message
                  : "server",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <h2 id="password-title">
            {t("Change password", "پاس ورڈ تبدیل کریں")}
          </h2>
          <p>
            {t(
              "Use at least 12 characters. Saving signs you out on every device.",
              "کم از کم ۱۲ حروف رکھیں۔ محفوظ کرنے پر تمام آلات سے لاگ آؤٹ ہو جائے گا۔",
            )}
          </p>
          {inputs.map(([name, label]) => (
            <label key={name}>
              {label}
              <input
                type="password"
                required
                minLength={12}
                maxLength={72}
                name={name}
                autoComplete={
                  name === "currentPassword"
                    ? "current-password"
                    : "new-password"
                }
                disabled={busy}
              />
            </label>
          ))}
          <ErrorText error={error} />
          <button className="primary" disabled={busy}>
            {busy
              ? t("Saving…", "محفوظ ہو رہا ہے")
              : t("Save password", "پاس ورڈ محفوظ کریں")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            {t("Cancel", "منسوخ کریں")}
          </button>
        </form>
      </dialog>
    </>
  );
}
