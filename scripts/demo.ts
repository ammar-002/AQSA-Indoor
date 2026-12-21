import { randomBytes, randomUUID } from "node:crypto";
import { writeFile, mkdir, readFile } from "node:fs/promises";
import bcrypt from "bcryptjs";
import assert from "node:assert/strict";
import { db, token } from "../lib/db";
import { execute } from "../lib/admin";
import { dateOf, shift } from "../lib/calendar";
import { schedule } from "../lib/public";
import { reserve } from "../lib/reserve";
import { attach } from "../lib/proofs";

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(
    process.env.INDOOR_DEMO === "1" &&
      url.hostname === "127.0.0.1" &&
      url.pathname === "/indoor_demo" &&
      process.env.AUTH_URL === "http://127.0.0.1:3100",
    "Use a local indoor_demo database only",
  );
  assert.equal(
    (await db.staff.count()) +
      (await db.booking.count()) +
      (await db.audit.count()),
    0,
    "Demo requires a fresh schema",
  );
  const passwords = {
    owner: randomBytes(18).toString("base64url"),
    manager: randomBytes(18).toString("base64url"),
  };
  await mkdir(".private", { recursive: true });
  await writeFile(
    ".private/demo-logins.json",
    JSON.stringify(passwords, null, 2),
    { mode: 0o600, flag: "wx" },
  );
  const owner = await db.staff.create({
    data: {
      login: "owner",
      owner: true,
      password: await bcrypt.hash(passwords.owner, 12),
    },
  });
  const actor = { id: owner.id, version: owner.version };
  const act = (action: string, values: object) =>
    execute(actor, { action, key: randomUUID(), ...values });
  await act("staff", {
    login: "manager",
    owner: false,
    password: passwords.manager,
  });
  const date = dateOf(Date.now());
  await act("settings", {
    date,
    settings: {
      base: 150000,
      advance: 30,
      percent: true,
      hold: 15,
      window: 14,
      length: 60,
      closed: [shift(date, 5)],
      rules: [
        { kind: "open", on: "*", start: 600, end: 1560 },
        { kind: "rate", on: "*", start: 1080, end: 1560, price: 200000 },
        { kind: "rate", on: "weekend", start: 600, end: 1080, price: 175000 },
      ],
      accounts: [
        { method: "Bank", title: "DEMO ONLY", number: "NO TRANSFERS" },
      ],
      contact: "03000000000",
      gallery: [],
      terms: {
        en: "Demo only. No money will be collected. Ask staff to cancel a booking.",
        ur: "صرف آزمائش کے لیے۔ ادائیگی نہ کریں۔ منسوخی کے لیے عملے سے رابطہ کریں۔",
      },
      hours: {
        en: "Daily · 10 AM – 2 AM next day",
        ur: "روزانہ صبح ۱۰ سے اگلے دن رات ۲ بجے تک",
      },
      facilities: {
        en: "Indoor court · Seating · Changing area",
        ur: "انڈور کورٹ، نشستیں اور کپڑے تبدیل کرنے کی جگہ",
      },
    },
  });
  const today = (await schedule(date)).slots.filter(
    (s) => s.state === "available" && dateOf(s.start) === date,
  );
  const day = today.length >= 7 ? date : shift(date, 1);
  const lines = (await schedule(day)).slots.filter(
    (s) => s.state === "available" && dateOf(s.start) === day,
  );
  const choice = (i: number) => ({
    starts: [lines[i].start],
    expected: lines[i].price,
  });
  const guest = { phone: "03000000000", lang: "en" };
  await act("walk", {
    ...guest,
    ...choice(1),
    name: "Azhar · Demo",
    amount: 50000 + Math.round(lines[1].price * 0.3),
    method: "Cash",
  });
  await act("block", { ...choice(3), reason: "Maintenance · Demo" });
  const key = randomUUID();
  const b = await reserve({ ...guest, key, ...choice(5), name: "Sana · Demo" });
  await attach(
    b.id,
    token(key),
    new Request("http://127.0.0.1:3100", {
      method: "POST",
      body: new Uint8Array(await readFile("public/aqsa-192.png")),
    }),
  );
  const from = shift(date, 2);
  await act("series", {
    ...guest,
    name: "Weekly group · Demo",
    from,
    to: shift(from, 21),
    weekdays: [new Date(from).getUTCDay()],
    time: 1140,
    count: 1,
    monthly: true,
    exclude: [],
    expected: 800000,
  });
  console.log("Demo ready", day);
}
main()
  .catch((e) => {
    console.error("Demo setup failed", e.name, e.code);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
