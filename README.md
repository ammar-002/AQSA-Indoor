# Aqsa Indoor Games

Mobile-first Next.js application for one shared indoor sports venue. Customers use a private link. Staff manage bookings at `/admin`. English and Urdu share the same schedule. Operations use Asia/Karachi dates and UTC instants. Amounts are integer paisa.

## Booking and admin controls

- Choose a start time on the homepage or open the full schedule. The booking page suggests the next consecutive slot when it fits. Choosing a separate time starts a new selection. Undo restores the previous selection while those times are still available on the same date.
- The payment screen checks the image type and size before enabling Send receipt. The server checks the file contents. Wait for staff confirmation using the private booking link.
- In Settings, use the links beside Save includes to review other edited sections. Save settings applies all pending venue edits together. Staff accounts have separate controls. Dismissing an action result only hides the message.

## Admin security and payments

Open /admin → Password, enter the current password and repeat the new one. Use a unique password of at least 12 characters and at most 72 UTF-8 bytes. Saving invalidates all sessions for that account. Sign in again and update your password manager. Six change attempts per account are allowed in each ten-minute window. The audit event records session revocation without credentials.

For this single venue, booking and payment writes share a MySQL row lock. Approval, correction and rejection require the exact pending proof ID. Refresh and inspect the latest receipt if another reviewer acted first. Owner reports compare money received by method against refunds and negative corrections using the selected payment period and method.

### Custom booking times

Owners can open Calendar → Add booking or block time → Set exact time. Choose the start and end in Karachi time. An earlier end means the next day. The initial end is one configured slot later. Rates apply per configured slot and are prorated by the minute, rounding the total once to the nearest paisa. Changing the price requires a reason. Confirm the amount received and save. Saving checks the time and quote again under the venue lock.

Staff and visitors keep fixed slots. A 05:40–06:40 booking blocks both overlapping hourly slots. An owner can book another exact time starting at 06:40 if the venue is open. Breaks, closed dates and active holds still apply.

## Interface

Shared colors, typography and controls live in app/style.css. The app serves DM Sans locally. The public journey uses app/visitor.css and the admin workspace uses app/admin/dashboard.css. Both support light and dark themes, Urdu right-to-left layouts and reduced motion.

## Custom time requests

Visitors can select Request another time on the homepage or date picker. The request opens a draft addressed to the venue's configured WhatsApp contact. The visitor sends it manually. It includes the date and both times in Pakistan time, including the next date for overnight requests. No reservation, payment or database record is created. The owner checks availability and books through Calendar → Set exact time.

## Homepage

The homepage preview and booking calendar share date controls, time labels, and period icons in `app/time-picker.tsx`. The calendar groups start times by Pakistan date and six-hour period. A common rate appears once for the day or period. Mixed rates appear beside their times. Selection and checkout still use the complete schedule across period boundaries.

The footer loads a Google Maps preview near the viewport. It uses the coordinates of the original venue link, or the saved English address for other links. When moving the venue, update both the address and Directions link. The link works even when a visitor blocks embedded maps.

The sticky homepage links in `app/site-nav.tsx` use native section anchors and respect reduced motion. The footer in `app/venue-footer.tsx` reads the venue settings. If both address and map are missing, visitors can request directions via WhatsApp.

The homepage uses the same live availability and Pakistan booking window as the calendar. Visitors can pick a date, open any of the first four free slots with the time selected or see the full day. The selected date carries through to custom WhatsApp requests. The homepage layout is in app/home.css and the date controls are in app/home-times.tsx.

The illustrated guide follows the four booking steps. When more than four times are free, the chart groups them by starting hour in Karachi, in six-hour intervals from midnight. Bar lengths compare counts with the busiest group of free slots. Select a group to see its times, or clear it to return to the first four. At checkout the payment bar compares the required advance with the balance. After confirmation it uses the verified amount.

## Visitor booking

The homepage shows upcoming times and a guide. A visitor can pick consecutive slots, review the total and advance, then enter contact details. **Edit time** keeps the contact fields while the page stays open. **Reserve and pay** creates a temporary hold. The customer transfers the advance manually and uploads proof. Staff verify it before a booking is confirmed.

Save the private link on the payment screen to return to the booking. Anyone with that link can view it. Avoid sharing it in logs or messages. The status page updates automatically and includes recovery instructions if a receipt needs correction or the hold expires.

The homepage is in `app/guest.tsx`, selection and checkout in `app/book/booking.tsx`, and payment and status in `app/track/status.tsx`. Shared visitor components and styles live in `app/visitor.tsx` and `app/visitor.css`.

## Appearance and venue setup

On **Today**, choose a payment or booking count to filter the list. Select a booking row to see its reference, payment proof and available actions. Select the row again to collapse it. Overdue reviews, imminent arrivals and settlement warnings stay visible when rows are closed. Navigation is on the left on desktop and at the bottom on mobile.

Use the sun or moon in the header to switch themes. A preference cookie keeps the choice across guest and admin pages for a year. Dark is the default. The homepage uses the first approved venue photo, with a generated indoor cricket, football and futsal scene in WebP format as the fallback.

Owners can follow the setup notice on **Today** or open **Settings**. Choose **Opening hours → + Add opening hours**, pick the days and enter times or select **24 hours**. Use **Break** for downtime. In **Prices**, set the base price and add **Special price** for exceptions. The Saturday and Sunday option excludes Friday. Prices alone do not create slots.

The highlighted section and status bar show what you are editing. **Save settings** stays at the top and activates when you edit. It publishes all pending venue changes together and shows a confirmation time after the server responds. **Preview** is optional and checks a date without publishing. Use it to check for affected bookings before closing dates. If confirmation fails, keep the form open and retry. Staff access changes are separate. Drafts stay in the open page and are lost if you confirm leaving or your session expires.

## Local setup

Use Node.js 24, npm, MySQL 8.4 with InnoDB and a database dedicated to this app. Install Chrome for browser tests. Run `npm ci` from the repository root. On Windows with PowerShell use `npm.cmd` and `npx.cmd` if local script execution is restricted.

Create a private, untracked `.env` file in the repository root. The example below contains no working credentials.

```dotenv
DATABASE_URL=mysql://USER:PASSWORD@127.0.0.1:3306/indoor?connection_limit=6&pool_timeout=10
AUTH_URL=http://localhost:3000
AUTH_SECRET=
PROOF_DIR=
```

- URL-encode the database username and password. Use a separate database user per environment. Size the connection pool across all workers to stay under the database limit.
- Generate a fresh AUTH_SECRET for each environment using `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. Keep it stable between releases.
- Set PROOF_DIR to an absolute, durable private path outside any web root. Restrict permissions to the application account. Use forward slashes for Windows paths.
- Match AUTH_URL to the browser origin exactly. The application checks this on writes.
- Store production values in server environment variables. Keep all credentials and private files out of Git.

```sh
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Supply OWNER_LOGIN and OWNER_PASSWORD through a private process environment and run `npm run owner` once. Remove both variables afterward. The bootstrap script requires an empty staff table. Use 3–50 letters, digits, periods, underscores or hyphens for the login. The password must be at least 12 characters and at most 72 UTF-8 bytes. Use a password manager.

Open [Staff](http://localhost:3000/admin). In Settings enter real opening rules, breaks, rates, booking window, advance policy, hold time, WhatsApp contact and cancellation terms. Use the date picker to preview before saving. Add enabled transfer accounts and approved gallery URLs when ready. A blank venue or no payment accounts keeps online booking closed. A zero rate closes that interval. Opening rules that end at or before their start continue into the next day. Specific dates take priority. Avoid overlapping rules of the same priority.

## Operating the venue

- Today lists payment reviews and arrivals. Add a booking or block a time there. A manager can record a walk-in with the required advance. Only an owner can waive it with a reason.
- Check the actual bank or wallet transaction before approval. An uploaded image alone never creates revenue. A rejected proof releases the time. Correction starts a fresh timer.
- Verify customer identity before replacing a tracking link. The old link becomes invalid. Review the WhatsApp draft and tap Send yourself.
- Open **Calendar → Regular bookings** for a customer who plays on the same days each week. Set the start and end dates, weekdays, start time, duration and payment schedule. Use **Check dates & prices** to review each date. Skip unavailable dates or change the time before choosing **Book these dates**. Monthly billing lets staff record one payment for several visits. It never charges customers automatically. For extensions, start after the last reserved date. Revising future dates replaces unpaid future visits. Resolve affected payments before replacing a paid schedule. Monthly receipts allocate oldest first within the local start month.
- Reports separate receipt dates from play dates. Method filters apply to receipts. Negative entries include refunds and corrections. Reversals create linked entries. Resolve cancellation credits manually.
- Owner controls staff access, reports, refunds, reversals and settings. Disable a login to invalidate its sessions. Use separate individual accounts.
- Install from the browser menu on Android or Share → Add to Home Screen on iOS over HTTPS. The installed start page is Today. Offline writes are disabled. Only icons and the reconnect page are cached by the service worker.

## Verification

Use a disposable, empty database named `indoor_test` on `127.0.0.1` only. Set DATABASE_URL to that database, PROOF_DIR to a separate test directory and AUTH_URL to `http://localhost:3000`. Apply migrations and leave the staff table empty. The tests create and remove records. Never run against a shared database. Run suites sequentially with no other clients writing.

```powershell
$env:RUN_DB_TESTS = "yes"
npm.cmd run check
npm.cmd test
npm.cmd run build
npm.cmd start
```

In a second terminal in the same directory, set the same RUN_DB_TESTS flag and run `npm run mobile`. Stop the server after the test. Unset the flag and restore your normal environment before using the app. Run `npm audit` with registry access. The lockfile pins overrides for two Prisma tooling dependencies. Check migration status, generation, build and tests when updating them.

The automated tests cover calendar rules, two-client MySQL contention, payment and access invariants, and a 360px Chrome journey. Before launch also exercise real Android and iOS installation, assistive technology, Urdu copy, payment reconciliation, simultaneous traffic, restore and redeployment.

## Organization

| Location | Responsibility |
| --- | --- |
| app, app/admin | Server page entry points, client forms, common controls and bilingual labels |
| app/api | Node route handlers, session checks, bounded request parsing and private responses |
| lib/calendar.ts, lib/input.ts | Scheduling, pricing, quotes and input schemas |
| lib/db.ts, lib/reserve.ts, lib/admin.ts | Ground locking, holds, idempotency, workflow transitions and allocations |
| lib/dashboard.ts, lib/public.ts | Staff queries, reporting and public projections |
| lib/proofs.ts, auth.ts | Private image processing and Auth.js credentials |
| prisma | MySQL schema and ordered migrations |
| public, scripts, tests | Install assets, bootstrap and automated checks |

All writers affecting the shared ground acquire the permanent Ground row in a read-committed Prisma transaction. Keep this row in place. Readers compute expiry at request time. A rolling availability view can be stale, so the transaction rechecks prices and every interval. Keep file processing and external services outside this lock.

## Hostinger handover

This repository contains local code and deployment instructions. The subscription and production environment have not been verified.

1. In hPanel confirm Node.js web app support for the pinned runtime, Next.js server deployment, a separate MySQL database, HTTPS, build resources and upload size limits. Use a staging app and a dedicated staging database. Keep unrelated client databases isolated.
2. Confirm durable private storage and tested backups across deploys. All application instances need access to the same files. If the host provides only temporary storage, arrange approved persistent storage before accepting payments. The current adapter requires a filesystem.
3. Set server variables, HTTPS AUTH_URL and an exclusive PROOF_DIR. Configure trusted reverse proxy hosts, request limits, abuse protection and TLS. Disable caching and redact tracking paths, payment data, authorization headers and cookies in proxy logs and analytics. Limit public request rates at the edge, including attempts with rotating phone numbers.
4. Back up database and proofs together. Install with `npm ci`, build with `npm run build`, and run `npx prisma migrate deploy` once from an authorized environment. Use the web app runtime with `npm start` and the provider-assigned PORT. The app needs a Node server. Do not use static export.
5. Bootstrap the first owner privately, load approved venue information, and walk through a reservation and staff verification on real devices. Check expiry, contention, access denial and a failed upload. Redeploy staging and verify the same private proof is still readable only by staff. Test restoring the matching database and proof backup.
6. Keep a known-good compatible build for rollback. Monitor database wait times, pool saturation, error counts, free storage and backup age. Verify expected traffic with load tests before production. The single-ground lock serializes competing writes.
7. Automatic proof deletion is disabled pending owner approval. Agree access, retention, backup expiry and manual deletion procedures before launch.

See [the product requirements](PRD.md) for the full acceptance checklist.
## Isolated local demo

The demo runs on http://127.0.0.1:3100 with a separate database, signing secret and proof directory. Use fictional information only. The review queue contains an app icon as a deliberately simulated receipt. WhatsApp clicks are disabled in this preview. Avoid real payment details and customer numbers.

For a fresh installation, provision an empty local database named indoor_demo, create a private .env.demo using the local setup variables above, set AUTH_URL to http://127.0.0.1:3100 and add INDOOR_DEMO=1. Set DATABASE_URL to the demo database on 127.0.0.1. In a dedicated PowerShell window, load those values into the current process before running Prisma. The file uses unquoted KEY=value entries.

~~~powershell
Get-Content .env.demo | ForEach-Object {
  $key, $value = $_ -split '=', 2
  [Environment]::SetEnvironmentVariable($key, $value, 'Process')
}
# First installation only, after checking that the datasource is indoor_demo
npx.cmd prisma migrate deploy
npx.cmd tsx scripts/demo.ts
# Start the demo
npm.cmd run dev -- -H 127.0.0.1 -p 3100
~~~

On this workstation the schema and fixtures are already initialized. For a restart, load the environment and run the start command only. The MySQL instance must be running first. Credentials for the owner and manager accounts are in the ignored local file .private/demo-logins.json. Never publish that file. The sample dates are relative to initial setup. Use a fresh isolated schema and a new private credentials file for a new fixture set.

With the demo running, run npx.cmd tsx tests/demo.ts from a second terminal to verify the original review queue, layouts and permissions before editing demo data. Screenshots go to .private/screens. Keep this separate from the indoor_test automation.

See [GitHub Actions and Hostinger delivery](DELIVERY.md) for CI, staging, production approval and recovery.
