# Aqsa Indoor Games | Product requirements

Version 2.0 · Next.js · One shared indoor ground · Pakistan · Mobile first

## 1. Product goal

A visitor should be able to see prices and availability before sharing any details, reserve consecutive slots, submit an advance and check confirmation without an account. A manager should be able to handle a full day from one phone, including phone bookings and cash collections. All sports share one calendar. Never ask which game the group will play.

Success at handover means a first-time customer can submit a request without assistance, the manager can record a walk-in from Today without opening Settings, and simultaneous requests never allocate the ground twice.

## 2. Customer experience

1. Home opens with a real ground photo, venue name, language switch and **Check available slots**. Show today's next available times, facilities, gallery, opening hours, address, map link and WhatsApp contact. Keep booking accessible while scrolling. Use editable content and hide missing sections. Never invent venue details.
2. Show a date strip starting today, a calendar picker and a vertical list of time ranges with PKR prices. Mark Available, Selected, Held, Booked and Closed with text and visual cues. Keep customer identities private. Offer the next available date on fully booked days.
3. Let guests select one or more adjacent slots. Disable gaps and explain why. Show a sticky summary with start, end, total, required advance and balance after payment. Collect name and WhatsApp number only. Accept local and +92 formats. Display cancellation instructions before submission.
4. **Reserve and pay** checks availability and price on the server. On success show an expiring hold, exact deadline, private tracking link with Copy button, and a warning to save it. Never ask for a transfer before the hold succeeds.
5. Show enabled JazzCash, Easypaisa and bank accounts with account title, copyable details and amount. Let guests upload a screenshot and retry failed uploads. Show **Payment under review** only after successful storage. Tell guests to avoid sending a second payment. Provide a WhatsApp contact for problems.
6. The private page shows reference, date, time, status, total, verified payments, amount due and next action. Refresh on return and periodically while pending. For changes or cancellation open WhatsApp with the reference and request filled in. The customer must tap Send. Staff update the booking.
7. Staff can open a prefilled WhatsApp message for confirmation, correction, cancellation or revised time in the guest's language. Include booking details and the private link for the intended customer. No automatic delivery or paid messaging API.

## 3. Booking rules

Use Asia/Karachi for display, scheduling and report boundaries. Store instants in UTC. Use actual dates on both sides of midnight. A booking ending at 8 PM allows another to start at 8 PM.

- Owner sets weekly hours, breaks, closure dates, special openings, slot length (default 60 minutes), advance booking window and hold duration. Support overnight sessions and omit partial slots. Show the next date explicitly after midnight. Only future starts within the configured window are available online.
- Generate slots from opening time. Apply date-specific price first, then weekday/time or weekend rule, then base rate. Show a preview before saving. Block unpriced times. Changes affect new sales only. Keep existing reservations and flag conflicts with proposed closures.
- Owner chooses fixed PKR per booking or percentage of the combined total. Cap advance at total. Use integer paisa and round percentage once to nearest paisa. Save original line prices, policy, total and deadline.
- Example only. Three hours at Rs 1,500, 2,000 and 2,000 total Rs 5,500. A 30% advance is Rs 1,650, leaving Rs 3,850 once verified. A fixed Rs 500 would apply once.

| Current state | Event | Result |
| --- | --- | --- |
| Available | Reservation succeeds | Held until server deadline |
| Held | Deadline passes without proof | Expired, immediately available if still eligible |
| Held | Proof accepted before deadline | Under review, original timer stops |
| Under review | Staff verify actual receipt and required amount | Confirmed, record payment once |
| Under review | Proof invalid | Staff enter reason and request correction with new timer or reject and release |
| Confirmed | Staff move booking | Replace times atomically, preserve reference and payment history |
| Active | Staff cancel | Cancelled, release future slots and flag any refund decision |
| Confirmed | Visit ends | Staff mark completed or no-show, retain payment history |

Pending review blocks all selected times until staff decide. Highlight overdue reviews and imminent starts on Today. Never treat an uploaded image as verified income. If payment arrives after expiry, show contact instructions and require staff reconciliation. Never displace another reservation. If a move changes price, show the difference before staff accept. Track credits or refunds separately.

## 4. Admin experience

Use five navigation items. Open on **Today**. Keep frequent actions visible and place configuration under Settings.

| Screen | Main actions |
| --- | --- |
| Today | Review proof queue, see next arrival and remaining balances, add booking, collect cash |
| Calendar | Day view with date picker, tap free time to book or block, tap occupied time for details, manage repeating slots |
| Bookings | Search by phone, name or reference, filter by date/status, verify, message, move, cancel and record attendance |
| Reports | Daily and monthly totals, outstanding amounts, payment methods and transaction details |
| Settings | Hours, prices, deadlines, payment accounts, venue content, gallery, contact, staff and language |

For a walk-in or call, tap a time, choose duration, enter name and phone, record amount received and method, then save. Use the same availability check as online. Show the new booking immediately. For payment review show proof, expected advance, actual amount received and confirm button together. Require a reason for corrections. Show a clear summary before cancelling or changing several dates.

### Access and proposed defaults

Owner has full access. Manager can manage bookings, block times, verify advances, enter receipts and view booking balances. Default to owner-only aggregate reports, refunds, payment reversals, settings and staff management. Enforce permissions on every server action. Use individual logins and audit changes.

Assume cash is accepted at the venue for balances and staff-entered advances. Public bookings require a verified advance. Staff can record a cash advance directly. Only the owner may waive an advance with a recorded reason. These are proposed operating rules for review.

### Regular groups

Create a weekly schedule with customer, weekdays, times, start and end date, and per-visit or monthly billing. Preview all occurrences and conflicts. Default to a finite range with an Extend action. Reserve future occurrences even beyond the public window. Never silently skip conflicts. Allow explicit exclusions before saving. Edit one occurrence or all future occurrences. Leave past records intact.

For per-visit billing, each booking has its own due amount. For monthly billing, group visits by local start month and sum agreed visit prices by default. Show dates and total before saving. Apply one monthly receipt across unpaid visits oldest first. Allow partial receipts. Do not count allocations as additional income. Recalculate affected dues on cancellation and flag any credit. Staff confirm recurring schedules under the agreed billing arrangement.

## 5. Money and reporting

Separate receipts by payment date from booking value by play date. Show gross received, refunds, net collected, confirmed booking value and outstanding balances. Include advances only once. Exclude holds and unverified screenshots. Provide filters for day, month and method. Keep cancelled paid bookings visible for settlement. Use linked corrections instead of deleting transactions.

Example test. A Rs 500 advance on Monday and Rs 1,500 cash on Friday for Friday's Rs 2,000 booking produce Monday receipts of Rs 500, Friday receipts of Rs 1,500, Friday booking value of Rs 2,000 and zero outstanding.

## 6. Interface and installation

Use charcoal surfaces, white text and neon green for primary actions and selected times. Use dark text on bright green. Avoid decorative animation and crowded dashboards. Test at 360 px width with large tap targets, keyboard navigation, readable contrast and visible focus.

Provide English and Urdu throughout public and staff screens, errors, status messages and WhatsApp templates. Remember selection. Use right-to-left Urdu layout while keeping phone numbers, references and account numbers legible. Example primary button labels are “Check available slots” and “دستیاب اوقات دیکھیں”.

Admin PWA includes HTTPS, manifest, standalone display, icons, Today start URL and installation guidance for supported devices. Cache static assets only. Offline, show a reconnect message and disable writes. Never queue bookings offline or cache proofs, tracking pages or live availability. Offline bookings here means staff entering phone or in-person requests while connected.

## 7. Implementation blueprint

Build one full-stack Next.js application in TypeScript with the App Router. Run the booking API on the Node.js runtime. A static export cannot handle reservations, private uploads or staff authentication.

| Layer | Implementation |
| --- | --- |
| Interface | Tailwind CSS and shadcn/ui with accessible bilingual components |
| Rendering | Server Components for page content and Client Components for interactive calendars, countdowns and uploads |
| Backend | Next.js Route Handlers calling shared server-only booking, payment and reporting services |
| Data | Prisma ORM with MySQL/InnoDB, versioned migrations and a bounded connection pool |
| Staff sign-in | Auth.js with individual credentials, password hashing and server-side account and role checks |
| Installation | Admin web manifest, icons and a service worker limited to public static assets |

### Routes and consistency

- Serve the public site at /, slot selection at /book, private status at /track/[token] and staff tools under /admin. Render the initial schedule on the server and recheck on submission.
- GET /api/availability?date=YYYY-MM-DD returns slot times, prices and public states. POST /api/holds accepts slot IDs, expected total, guest details and an idempotency key. Return the server deadline and private link on success. Return HTTP 409 with updated availability if the price or times changed.
- POST /api/holds/[id]/proof requires the guest's private authorization and a live hold. Never authorize by booking ID alone. Exclude tracking URLs from analytics and redact tokens in logs.
- Staff actions under /api/admin require server-side permission checks on every request. Reuse the same reservation service for walk-ins, group schedules and online requests.
- Set private and availability responses to no-store. Refresh open schedules every 30 seconds and on focus. The database decides conflicts even when a displayed schedule is stale.
- Use a Prisma interactive transaction and a parameterized SELECT ... FOR UPDATE on the permanent ground row. All subsequent operations must use that transaction's client. Test contention with two independent MySQL connections.

### Data model

| Data | Key fields and constraints |
| --- | --- |
| Staff and audit events | Role, active flag, actor, action, timestamp, changed fields |
| Venue and content | Time zone, localized fields, gallery, payment methods, policies |
| Hours, exceptions, price rules | Weekday/date, local intervals, rate, precedence |
| Ground and blocks | One permanent ground row for locking, blocked intervals and reasons |
| Bookings and slot lines | Unique reference, guest, language, source, status, deadline, tracking token digest, start/end, price snapshot |
| Series and monthly bills | Recurrence, exclusions, billing mode, month, unique series occurrence |
| Proofs | Private file key, booking, review state, reviewer, reason |
| Payments and allocations | Method, amount, received time, reversal link, unique submission key, booking allocations |

For every hold, approval, move, block, series creation or schedule edit, begin a database transaction and lock the single ground row before reading availability. Use current locking reads. Treat expired holds as inactive even if cleanup never runs. Check overlap using existing start < requested end and existing end > requested start. Recompute prices, validate all requested times, then commit everything together or roll back. Return refreshed alternatives on conflict and ask for reconfirmation on a changed price. Use idempotency keys for repeated submissions. Keep uploads and external requests outside the lock. Recheck expiry when attaching proof.

Public routes cover home, date availability, hold creation, tracking and proof submission. Authenticated routes cover Today, calendar, bookings, reviews, receipts, series, reports and settings. Return only public availability data to visitors. Refresh after changes and on tab focus.

Use framework authentication, secure cookies, CSRF protection, server validation and throttling for login, holds and uploads. Generate high-entropy private links, store token digests and support revocation or replacement after identity verification. Retain the original link in the guest browser only as needed. Staff can issue a replacement when messaging if the original is unavailable. Keep tokens out of analytics and logs. Use no-store and no-referrer on private pages. Restrict proof access to authorized staff, validate and re-encode JPEG, PNG or WebP uploads, limit to 5 MB by default and keep files outside the public directory. Agree on proof retention before launch.

## 8. Hostinger deployment

Target the existing Hostinger Unlimited subscription. Hostinger lists [Node.js hosting in Pakistan](https://www.hostinger.com/pk/web-apps-hosting) and documents [Next.js deployment](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/). Verify actual account access before committing to production.

1. Check hPanel for Node.js web app deployment, compatible Node.js and Next.js versions, an available MySQL database, database connectivity, HTTPS and upload limits. Test a minimal server route and database query. Keep existing client databases isolated.
2. Confirm private file storage survives redeploys and is backed up. If local storage is temporary, use private object storage with authenticated retrieval. Confirm any cost with the owner first. Never store proofs in the public directory.
3. Pin compatible dependencies, Node version and lockfile. Supply an .env.example with placeholders for DATABASE_URL, AUTH_SECRET, AUTH_URL and storage credentials. Set real secrets only in server environment variables. Keep staging and production data separate.
4. Connect the Git repository to a staging app. Use npm ci, then npm run build with prisma generate followed by next build. Use Hostinger's Next.js runtime or npm start mapped to next start with the assigned port. Run type checks and automated tests before release.
5. Back up the database and proofs. Run npx prisma migrate deploy once from an authorized deployment environment with database access. Create the first owner through a private one-time script. Never run migrations on web requests.
6. Configure the domain, HTTPS, authentication URL and caching exclusions. Enter approved venue settings and test a full booking on mobile. Redeploy once and confirm existing proofs remain accessible only to authorized staff. Verify restore procedures and retain a previous build compatible with the migrated schema.

## 9. Release acceptance checks

- Two devices request the same hour simultaneously. Exactly one succeeds. A three-hour request with one conflict reserves nothing.
- A walk-in, maintenance block or recurring occurrence immediately prevents an overlapping online hold. A failed move preserves the original reservation.
- A hold expires without cron. Proof submitted in time stays under review after the deadline. Late proof cannot reclaim the released time.
- A repeated approval or cash receipt creates one transaction. A false screenshot adds no income.
- A Friday session crossing midnight shows both dates and prevents a Saturday overlap. Price edits preserve prior totals.
- One monthly payment covering four visits counts once. Cancelling one visit preserves the financial history.
- Guest tracking works without login. Guessing a reference reveals nothing. Manager cannot change payout accounts or use owner-only endpoints.
- Test Urdu layout, WhatsApp handoff, screenshot retry, PWA launch and loss of connectivity on mobile. No private data appears in offline cache.
- Owner and manager each complete their daily tasks on a phone without developer help.

## 10. Delivery order and limits

Build calendar and conflict tests first, then guest checkout and verification, staff workflows and reporting, recurring payments, bilingual content and PWA installation. All are part of the first release. Exclude sport selection, customer accounts, automatic payment processing, automated WhatsApp messages, expense accounting and multi-ground support.

Before launch the owner supplies the actual rates, working hours, advance and timer values, booking horizon, payment accounts, WhatsApp number, venue photos, address and refund terms. Examples in this document are test data only.
