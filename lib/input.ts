import { z } from "zod";
import { validDate } from "./calendar";
const integer = z.number().int().nonnegative();
export const money = integer.max(1000000000);
export const dayInput = z.string().refine(validDate);
const text = z
  .string()
  .trim()
  .min(1)
  .max(180)
  .regex(/^[^\p{Cc}\p{Cf}]+$/u);
export const phone = z
  .string()
  .max(25)
  .transform((s) => s.replace(/[ -]/g, "").replace(/^0/, "+92"))
  .pipe(z.string().regex(/^\+923\d{9}$/));
const url = z.string().url().max(500).startsWith("https://");
const localized = z.object({ en: text, ur: text }).strict();
export const method = z.enum(["JazzCash", "Easypaisa", "Bank", "Cash"]);
export const config = z
  .object({
    rules: z
      .array(
        z
          .object({
            on: z.union([dayInput, z.string().regex(/^(\*|weekend|[0-6])$/)]),
            kind: z.enum(["open", "break", "rate"]),
            start: integer.max(1439),
            end: integer.max(2880),
            price: money.optional(),
          })
          .strict()
          .refine(
            (r) =>
              r.end > r.start &&
              r.end - r.start <= 1440 &&
              (r.kind !== "rate" || r.price !== undefined),
          ),
      )
      .max(300),
    closed: z.array(dayInput).max(365),
    length: integer.min(15).max(240),
    window: integer.min(1).max(365),
    hold: integer.min(1).max(1440),
    base: money,
    advance: money.positive(),
    percent: z.boolean(),
    accounts: z
      .array(
        z.object({
          method: method.exclude(["Cash"]),
          title: text,
          number: text,
        }),
      )
      .max(10),
    contact: phone,
    terms: localized,
    address: localized.optional(),
    facilities: localized.optional(),
    hours: localized.optional(),
    map: url.optional(),
    gallery: z.array(url).max(12),
  })
  .strict()
  .refine((c) => !c.percent || c.advance <= 100);
export type Settings = z.infer<typeof config>;
const common = { key: z.uuid() },
  guest = { name: text, phone, lang: z.enum(["en", "ur"]) };
const selection = {
  starts: z.array(integer.max(4102444800000)).min(1).max(96),
  expected: money.positive(),
};
export const hold = z.object({ ...common, ...guest, ...selection }).strict();
export const login = z
  .string()
  .regex(/^[a-zA-Z0-9_.-]{3,50}$/)
  .toLowerCase();
export const password = z
  .string()
  .min(12)
  .max(72)
  .refine((s) => Buffer.byteLength(s) <= 72);
const payment = { amount: money, method };
const target = { ...common, id: z.cuid() };
const instant = integer
  .min(Date.UTC(2000, 0, 1))
  .max(4102444800000)
  .multipleOf(60000);
export const customTime = z.object({ start: instant, end: instant });
export const command = z.discriminatedUnion("action", [
  z
    .object({
      ...common,
      ...guest,
      ...payment,
      ...customTime.shape,
      action: z.literal("custom"),
      expected: money.positive(),
      override: money.positive().optional(),
      reason: text.optional(),
    })
    .strict(),
  z.object({
    ...common,
    action: z.enum(["settings", "preview"]),
    settings: config,
    date: dayInput,
  }),
  z.object({
    ...common,
    action: z.literal("staff"),
    login,
    password,
    owner: z.boolean(),
  }),
  z.object({
    ...target,
    action: z.literal("toggle"),
    version: integer.min(1).max(2147483647),
    active: z.boolean(),
  }),
  z.object({
    ...common,
    ...guest,
    ...selection,
    ...payment,
    action: z.literal("walk"),
    reason: text.optional(),
  }),
  z.object({
    ...common,
    ...selection,
    action: z.literal("block"),
    reason: text,
  }),
  z.object({ ...target, ...selection, action: z.literal("move") }),
  z.object({
    ...target,
    action: z.enum(["cancel", "reverse"]),
    reason: text,
  }),
  z.object({
    ...target,
    action: z.enum(["reject", "correction"]),
    proofId: z.uuid(),
    reason: text,
  }),
  z.object({
    ...target,
    action: z.enum(["completed", "no-show", "replace", "unblock"]),
  }),
  z.object({
    ...target,
    ...payment,
    action: z.enum(["collect", "monthly", "refund"]),
  }),
  z.object({
    ...target,
    ...payment,
    action: z.literal("approve"),
    proofId: z.uuid(),
  }),
  z.object({
    ...common,
    ...guest,
    action: z.enum(["series", "previewSeries"]),
    from: dayInput,
    to: dayInput,
    weekdays: z.array(integer.max(6)).min(1).max(7),
    time: integer.max(1439),
    count: integer.min(1).max(24),
    exclude: z.array(dayInput).max(366),
    monthly: z.boolean(),
    expected: integer,
    series: z.cuid().optional(),
  }),
]);
export type Command = z.infer<typeof command>;
