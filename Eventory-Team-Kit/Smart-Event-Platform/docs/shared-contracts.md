# Shared contracts

The contracts every member and AI agent must follow, summarised from `AGENTS.md` (decided 2026-12-08). `AGENTS.md` is the source of truth: to change a rule, a field name, a type or a status value, edit `AGENTS.md` first and tell the team. Don't change it only in your code.

Contracts are marked **Agreed**, **Authorized by Ahmad** for AHM-01, or **Proposed** and awaiting team confirmation. Proposals are defaults for provisional work.

## Summary

| Contract | Status | Where defined |
|---|---|---|
| Page and resource ownership | Agreed | PDF, `AGENTS.md`, `docs/team-ownership.md` |
| Firebase for login, registration and account status only | Agreed | `AGENTS.md` |
| Account types and account statuses (RTDB) | Agreed | `AGENTS.md`, `firebase/database.rules.json` |
| ID references (Firebase uid vs MockAPI id) | Agreed | `AGENTS.md` → Shared contracts → IDs |
| Resource field **names** | Agreed | PDF pages 2–4 + `AGENTS.md` overrides |
| Resource field **types** | Commerce authorized by Ahmad. Other types proposed | `AGENTS.md`, `docs/mockapi-resources.md` |
| Order status values | Authorized by Ahmad for AHM-01 | `AGENTS.md` → Commerce contract |
| Rental and booking status values | Proposed | `AGENTS.md` |
| Company listing visibility (`visible` / `hidden`) | Agreed | `AGENTS.md` → Changes from the PDF, item 4 |
| Date and time formats | Proposed | this file |
| Currency JOD | Agreed | `AGENTS.md` → Project adaptations |
| One shared environment file for MockAPI URLs | Agreed | `AGENTS.md` → MockAPI base URLs |
| Validation of email, date and quantity fields | Agreed | brief, PDF, `AGENTS.md` |
| Test-only payments and no credentials in MockAPI | Agreed. Ahmad authorized Stripe Sandbox for purchases | `AGENTS.md`, [Stripe Sandbox](stripe-sandbox.md) |

## Who stores what (Agreed)

| Concern | Where | Owner |
|---|---|---|
| Passwords and sign-in | Firebase Authentication (Email/Password), project `eventory-jo` | Abdallah (P3) |
| Account type and approval status | Firebase Realtime Database `users/{uid}` | Abdallah (P3) writes on registration; Ruaa (P7) changes `status` through Abdallah's auth service |
| Admin role | RTDB `admins/{uid}: true`, added in the Firebase console only | Team, in the console |
| Everything else (profiles, products, orders, rentals, bookings, events, ...) | MockAPI, nine configured projects / sixteen resources (`docs/mockapi-resources.md`) | Each resource's owner |

Firebase is used **only** for login, registration and account type/approval status.

## Account types and statuses (Agreed)

| RTDB field | Allowed values |
|---|---|
| `accountType` | `customer`, `company`, `serviceProvider` |
| `status` | `active`, `pending`, `suspended` |
| Admin | `admins/{uid}: true` (separate node) |

- RTDB `users/{uid}` accepts only `accountType`, `status`, `fullName`, `email`, optional `phone` and `companyName`, and `createdAt` (server time). Any other field is rejected by the rules.
- A user can create only their own record, once. Customers start `active`; companies and service providers start `pending`. Only admins can change `status` later.
- `passkeys/{uid}` is reserved and unused.
- Public web config: `firebase/web-config.json` (not secret). Rules: `firebase/database.rules.json`. These files stay unchanged unless the team approves a change; never commit service-account keys.

### Registration flow (Abdallah, page 37; task ABD-03)

1. Create the Firebase Auth account.
2. Write RTDB `users/{uid}`.
3. Create the MockAPI `users` profile with `firebaseUid`.
4. For a company or service provider, also create a `companies` record (contract with Amani, task AMA-10).

### Login flow (Abdallah, page 36; task ABD-04)

1. Sign in with Firebase.
2. Read RTDB `users/{uid}` (account status and type).
3. Block `pending` and `suspended` accounts with a clear message.
4. Navigate by `accountType`, or to the admin dashboard for admins.

### Approval (Ruaa, pages 52 and 53; tasks RUA-04, RUA-05)

Approve or suspend by changing RTDB `users/{uid}/status`, through Abdallah's auth service. Ruaa's uid (and anyone else testing admin pages) must be in `admins/`.

### Fingerprint / Face ID (planned, page 36; task ABD-06)

A local, device-side gate that unlocks a Firebase session the device already remembers (WebAuthn with `userVerification: 'required'`; credential id kept in `localStorage`). It is **not** server-verified passkey authentication. After a full sign-out, or on another device, email and password are required. Real passkey sign-in would need Cloud Functions on the Blaze plan; not decided.

## IDs (Agreed)

| Field | Holds |
|---|---|
| `customerId`, `userId` | Firebase uid |
| `companyId`, `providerId` | the `companies` record's MockAPI `id` |
| `firebaseUid` (in `users`) | Firebase uid; links the MockAPI profile to the Firebase account |
| every other reference (`productId`, `eventId`, `packageId`, `categoryId`, `itemId`, `targetId`, `parentCommentId`, ...) | the target record's MockAPI `id` |

Find a user's profile with `GET /users?firebaseUid=<uid>` (check that the filter works when the API is created).

## Resource field names and types

- **Names (Agreed):** exactly as listed per resource in `docs/mockapi-resources.md`. `users` has no `password`, `role` or `status`.
- **Types:** Commerce is authorized by Ahmad for AHM-01. Other types are proposed as listed in `docs/mockapi-resources.md`. Conventions used there:
  - IDs are strings.
  - Money is a number in JOD.
  - Counts (quantity, guests, attendees, capacity) are integers.
  - Images are URL strings.
  - Fields marked "TBD (team decision)" have no agreed shape yet.

## Status values

Ahmad authorized the order values and transitions for AHM-01. Rental and booking values remain proposed.

| Entity | Values |
|---|---|
| Orders | `pending`, `confirmed`, `shipped`, `delivered`, `cancelled` |
| Rentals | `pending`, `approved`, `rejected`, `delivered`, `returned`, `returnedEarly`, `cancelled` |
| Bookings | `pending`, `approved`, `rejected`, `completed`, `cancelled` |

## Company listing visibility (Agreed)

`companies.status` is `visible` or `hidden` and controls only whether a company is listed. It is **not** account approval (that is RTDB `users/{uid}/status`).

## Date and time formats (Proposed)

- Dates: ISO 8601 calendar date `YYYY-MM-DD` (e.g. rental `startDate`, booking `date`).
- Times: 24-hour `HH:mm` (booking `time`).
- Timestamps: ISO 8601 date-time (e.g. `contactMessages.date`). RTDB `createdAt` is Firebase server time (Agreed, set by the rules).

## Currency (Agreed)

All prices and totals are in **JOD**. Multi-currency is deferred brief item 31.

## Shared API configuration (Agreed)

- All MockAPI base URLs live in one file: `src/environments/environment.ts`, under `environment.api.<key>` (`commerce`, `rentals`, `events`, `auth`, `products`, `engagement`, `services`, `venuesCatering`, `companies`, `admin`). Each owner fills in only their own key and the `AGENTS.md` table.
- Components never hard-code URLs; they use the resource owner's service in `src/app/services/` (scaffold convention described in `src/app/services/README.md`).

## Rules for every form and API call (Agreed)

- Validate every **email, date and quantity** field and show the design-system error state (error-red border and label).
- Payments are **test only**. Purchases support the existing mock methods and Stripe Sandbox. Keep passwords, card details and payment credentials out of MockAPI.
- MockAPI is shared remote mock data, not an authenticated or transactional backend. Other devices only see changes after re-fetching, and concurrent updates are not atomic (for example two customers renting the last item at once). Don't claim real security or real-time sync.
- Use teammates' resources through their endpoints; never create your own copy.

## Scope (Agreed)

- In scope now: the 59 numbered pages, no AI.
- Brief items 22–31: **Deferred — Instructor Confirmation Required** (owners in `docs/team-ownership.md`). No routes, resources, tasks or code exist for them.
- AI features (brief items 1–21): out of scope.

## Integration sequences (future work)

- **Purchase:** Abdallah registers → Ruaa approves → Saif adds/browses product → Ahmad handles cart, payment, inventory and order management → Ruaa monitors.
- **Rental:** Saif adds/browses equipment → Ghaith handles rental, availability and return → Ahmad handles inventory → Ruaa monitors.
- **Booking:** Lujain adds/browses service/venue/catering → Abdallah handles booking, events and provider approval → Ruaa monitors.

## Integration phase (2026-12-09)

Full Integration Mode, the implemented contracts and the reports: [`AGENTS.md`](../AGENTS.md#full-integration-mode-permanent-authorized-by-coordinator-ahmad-p1-2026-12-09), [data contracts](data-contracts.md), [integration report](integration-report.md), [data integrity report](data-integrity-report.md), [integration test report](integration-test-report.md).

## Open team decisions

For unresolved items, agree and record the result in `AGENTS.md` before building. Ahmad authorized the Commerce decisions for AHM-01 on 2026-12-08. Those decisions are recorded in the [Commerce contract](../AGENTS.md#commerce-contract-ahm-01-authorized-by-ahmad-on-2026-12-08).

1. **Nested field shapes:** `events.requirements`, `packages.items`, `catering.menu`, `users.addresses`, `companies.location` / `contactInfo` / `gallery`, `products.specifications` / `availability` / `images`, `comments.reactions`, and the format of `availableDates`.
2. **Enumerations:** `products.offerType` (the brief says sale / rent / both), `bookings.bookingType`, `reviews.targetType`, `wishlists.itemType`, `companies.type`, `products.condition`, and the `reviews.rating` range. `categories.type` is set to `product` or `service` (AGENTS.md, 2026-12-09).
3. **Confirm the remaining proposed contracts:** rental and booking statuses, non-Commerce field types, and general date/time formats.
4. **Rental checkout integration:** Commerce stores rental selections and hands off to Ghaith’s rental flow. Rental payment and fulfillment are outside AHM-01.
5. **Inventory stock (authorized by Ahmad for AHM-08):** Saif maintains baseline `products.quantity`. Derive purchased and rented allocations using the [inventory contract](../AGENTS.md#inventory-contract-ahm-08-authorized-by-ahmad-on-2026-12-08). AHM-09 calls the purchase validator before confirming and checks that the approved quantities still match the order before writing. Ghaith’s approval page still needs to call the rental validator before writing status.
6. **Company order filtering (resolved for AHM-01):** one order per seller, filtered by the nested item company IDs through `OrdersApi.listByCompany`.
7. **Business rules:** Purchase Checkout delivery is 3 JOD per seller, authorized by Ahmad for AHM-03. Rental fees, deposits, early-return handling, rental and booking status transitions, and deletion of referenced records remain open.
8. **Initial statuses** for new rentals and bookings (likely `pending`), and the initial `companies.status` at registration.
9. **Route guards:** which routes require which account type or admin (Abdallah implements, ABD-05).
10. ~~**Shared UI ownership**~~ — **Agreed 2026-12-08 (reported by Ghaith):** Ghaith (P2) builds the shared header, footer, sidebars, buttons, cards, booking/rental side card and status badges. See `AGENTS.md` and `src/app/shared/README.md`.
11. **HTTP setup (resolved for AHM-01):** `provideHttpClient()` is registered in `src/app/app.config.ts` for reuse by all services (Ghaith's pages use `withFetch()`; one registration only).
12. **Firebase SDK dependency:** approve adding it (ABD-02).
13. **Company reviews and self-hiding:** whether customers can review companies on page 05, and whether companies may set their own `companies.status`. *Integration default (2026-12-09, awaiting team confirmation):* only admins show or hide a listing on page 53, and only for active accounts; page 50 never sends `status`. See [data contracts](data-contracts.md).
14. **Real passkeys** (Blaze plan) — not decided.
15. **Deferred items 22–31** — waiting for the instructor.
