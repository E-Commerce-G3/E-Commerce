# Smart Event Planning & E-Commerce Marketplace

Source documents in this folder:

- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx`: requirements (4 user types, 59 pages, 31 AI/advanced features).
- `Event_Planning_Team_Distribution.pdf`: who owns which pages and data. Where this file and the PDF differ, **this file wins** (see "Changes from the PDF").

## Stack

- **Frontend:** Angular.
- **Data:** MockAPI (mockapi.io), one or two projects per member.
- **Login and registration:** Firebase Authentication + Firebase Realtime Database (project `eventory-jo`). Firebase is used for nothing else.
- **Scope:** the 59 core pages, with no AI. Brief items 22–31 are built only if the instructor confirms they're required now (suggested owners in the PDF, page 1). AI features 1–21 are out of scope for now.

## How the team works

There are no separate designer and developer roles. Every member designs and codes the pages they own, so every rule here applies to everyone, human or AI agent.

- Each member is **responsible** for the pages and MockAPI resources in the table below. Ownership defines responsibility, not exclusive editing rights (see Full Integration Mode). Use teammates' resources through their API; never create your own copy of another member's data (orders, products, etc.).
- Build shared components (buttons, cards, booking card, status badges) once and reuse them. Don't restyle them inside a page.
- **Shared UI owner (agreed by the team, reported by Ghaith, 2026-12-08): Ghaith (P2).** He builds and maintains the layouts (public navbar and footer, company and admin sidebars), the logo, the global UI classes in `src/app/shared/styles/ui.css` (`.btn`, `.field`, `.card`, `.side-card`, `.badge`, `.alert`) and `<app-status-badge>`. Use them in your pages; ask Ghaith for a new variant instead of restyling one inside a page.
- To change a rule, a field name or a status value, edit this file and tell the team. Don't change it in your code only.

### AI-assisted development: tasks and workflow

These rules apply to every AI coding agent (Claude Code, Codex, Cursor, ...). This file is the only agent instruction file; `CLAUDE.md` just loads it.

- **Tasks:** each member has one task file in `tasks/` (`ahmad.md`, `ghaith.md`, `abdallah.md`, `saif.md`, `lujain.md`, `amani.md`, `ruaa.md`); the index is `tasks/README.md`. Task IDs are permanent (`AHM-01`, `GHA-01`, `ABD-01`, `SAI-01`, `LUJ-01`, `AMA-01`, `RUA-01`, ...). Task status lives only in the member's task file.
- **Identify the session:** the member states their name, task file and one task ID (prompt: `docs/ai-task-prompt.md`). If any is missing or the prefix doesn't match the member, ask first. A session started by the coordinator (Ahmad, P1) for integration work needs no task ID.
- **Read before coding:** this file → `tasks/README.md` → the member's task file and selected task → `docs/shared-contracts.md` → `docs/mockapi-resources.md` (data/API work) → `docs/page-registry.md` (pages/routing) → related teammates' tasks → the brief requirement → the design system (read order below) → the existing code.
- **Scope:** implement the selected task, and make every change it needs to work end to end, in any member's files (Full Integration Mode below). Record changes to another member's files in `docs/integration-report.md` so the responsible member can review them. Missing documentation and open product decisions are asked about, not invented.
- **Workflow:** understand → inspect (including uncommitted work) → plan → implement → verify (`npm run build`; report only results actually observed) → report → update only the selected task's status (`TODO`, `IN_PROGRESS`, `BLOCKED`, `REVIEW`, `DONE`; agents never set `DONE`). Details: `docs/ai-workflow.md`.
- **No commits, pushes, merges or deployments** unless the member explicitly asks.

### Full Integration Mode (permanent, authorized by coordinator Ahmad, P1, 2026-12-09)

This policy is permanent and applies to every session and every agent. It replaces the earlier stabilization-phase Integration Mode. The goal is one complete, consistent and working Eventory system, not isolated implementations per member. Log of changes: [integration report](docs/integration-report.md).

- **Ownership is responsibility, not an editing lock.** Any project file may be changed when a requested change needs it: pages, shared services and components, layouts, routes, models, guards, APIs, data contracts, AI integrations, Firebase configuration and database rules. No separate approval from the responsible member is needed for changes the coordinator requested. Don't skip a required change because a file belongs to someone else.
- **Refactor when needed** to integrate the system. Prefer reusing existing services and components over adding duplicates (one service per resource, one authentication path). Keep the responsible member's language, layout and classes unless the change requires otherwise.
- **Uncommitted teammate work:** inspect it (`git status`, `git diff`), reconcile it with your change and keep it. Never discard, overwrite or silently skip it.
- **Shared MockAPI data** (including categories) may be changed when a requested feature needs it: check what references the records first, save a recoverable backup (e.g. `scripts/seed-categories.mjs --backup <file>`), then apply. Never delete important data without a backup.
- **Firebase:** `firebase/database.rules.json` may be changed and deployed (`firebase deploy --only database`) when a feature needs it, keeping the file identical to the live rules. Never weaken security unnecessarily, expose credentials, or approve accounts automatically. The Firebase Emulator is for isolated tests (`firebase/rules.test.mjs`); the app always uses the live `eventory-jo` project.
- **Verify for real:** a build, unit tests or a push is not proof that a feature works. Run the app and test the affected workflows in the browser, then fix what fails.
- **Record** each changed file with its responsible member, the reason and compatibility notes in `docs/integration-report.md`.
- **Ask the coordinator only for genuine external blockers:** sign-ins (Firebase CLI, browser accounts), missing credentials, or irreversible destructive operations.
- Commits and pushes still happen only when the coordinator or member asks for them.

### Ownership (from the PDF)

| # | Member | Area | Pages | MockAPI project → resources | Depends on |
|---|---|---|---|---|---|
| P1 | Ahmad | Purchase, Cart & Inventory | 30–35, 44, 48 | Commerce → `carts`, `orders` | P4, P2, P3, P6 |
| P2 | Ghaith | Rental Management | 11–15, 43, 47 | Rental → `rentals` | P4, P1, P3, P6 |
| P3 | Abdallah | Booking, Events & Auth | 18, 19, 22, 25–29, 36, 37, 46 | Eventory Auth → `users`, `booking-events` (bookings and events) | P5, P1, P2, P4, P6 |
| P4 | Saif | Products & Public Pages | 1–3, 6–10, 42 | Products → `products`, `reviews`; Engagement → `wishlists`, `comments` | P7, P6, P3, P1, P2, P5 |
| P5 | Lujain | Services, Venues & Catering | 16, 17, 20, 21, 23, 24, 45 | Services → `services`, `packages`; Venues & Catering → `venues`, `catering` | P6, P7, P4, P3 |
| P6 | Amani | Profiles & Companies | 4, 5, 38–41, 49, 50 | Companies → `companies` | P3, P4, P1, P2, P5 |
| P7 | Ruaa | Admin Dashboard | 51–59 | Administration → `categories`, `contactMessages` | everyone |

Full field lists per resource are in the PDF (pages 2–4), except where "Changes from the PDF" below says otherwise.

### Order of work

Agree on field names and IDs first; then everyone can work in parallel. Create the APIs in this order:

P3 Auth + P6 Companies → P7 Categories → P4 Products/Engagement → P5 Services/Venues → P1 Commerce → P2 Rentals → P3 Bookings/Events

How the pieces connect:

- **Purchase:** P3 Register → P7 Approve → P4 Add Product → P1 Checkout/Payment → P1 Manage Order → P7 Monitor
- **Rental:** P4 Add/Browse Product → P2 Rental/Availability/Return → P1 Inventory → P7 Monitor
- **Booking:** P5 Add/Browse Service → P3 Book/Event → P3 Provider Approval → P7 Monitor

### Shared contracts

**IDs**

- Person references (`customerId`, `userId`) hold the **Firebase uid**.
- `companyId` and `providerId` hold the `companies` record's MockAPI `id`.
- Every other reference (`productId`, `eventId`, `packageId`, `categoryId`, ...) holds the target resource's MockAPI `id`.

**Status values** (Commerce authorized below; rental and booking values remain proposed)

- Orders: `pending`, `confirmed`, `shipped`, `delivered`, `completed`, `cancelled`
- Rentals: `pending`, `approved`, `rejected`, `delivered`, `returned`, `returnedEarly`, `cancelled`
- Bookings: `pending`, `approved`, `rejected`, `completed`, `cancelled`
- Accounts: see Firebase below (`active`, `pending`, `suspended`, `rejected`).

**Category types** (selected by P7, 2026-12-09): `product` and `service`. Product categories follow the equipment list in the project brief; service categories are the Eventory catalog taxonomy seeded in the Administration API, plus `Delivery` (added 2026-12-09). Keep the legacy sample category records unchanged and exclude their unrecognized types from the admin catalog.

**Integration decisions (Integration Mode, 2026-12-09).** Details: [data contracts](docs/data-contracts.md).

**Roles, delivery partners and pricing (decided by Ahmad, 2026-12-09).** Details: [integration report](docs/integration-report.md#roles-delivery-partners-and-pricing-2026-12-09).

- **Separate roles and dashboards.** Companies (`accountType: company`) only sell and rent equipment: `/company` (products, inventory, orders, rentals, availability, delivery partner, reports, profile). Service providers (`serviceProvider`) only offer their own service: `/provider` (services, bookings, reports, profile). Delivery providers have their own dashboard at `/delivery`. Guards: `companyGuard`, `providerGuard`, `deliveryGuard`.
- **Provider category.** A service provider chooses one service category at signup. It is stored as `companies.categoryId` (the category's MockAPI id) and its name as `companies.type`. The provider's service form offers only that category. Companies have no category.
- **Delivery category.** The service category named `Delivery` (Administration API id `51`) marks delivery providers (`isDeliveryCategory`). Created on 2026-12-09 with `scripts/seed-categories.mjs --apply`, approved by Ahmad as coordinator, after a backup of the 18 existing categories.
- **Delivery:** the [delivery workflow contract](#delivery-workflow-contract) applies to purchase and rental fulfillment.
- **Product availability window.** `products.availability` is `{ available, availableFrom, availableUntil }` with `YYYY-MM-DD` dates (`availableUntil` optional or null). Sales need today inside the window; rentals must start on or after `availableFrom` and end on or before `availableUntil` (`src/app/services/product-availability.ts`). Older products without dates stay available.
- **Rejecting an application.** Admins can reject a pending company or provider: RTDB `status: rejected`. A rejected account can't sign in; an admin can approve it later.

- Products store a `product` category ID and services store a `service` category ID, chosen from `CategoryService` in their forms. Never store a category name in `categoryId`, and never assign a fallback category. Venues, catering and packages have no `categoryId`.
- A category can be deleted only after a fresh read finds no product or service using it. Its type can't change while it is in use.
- A listing (product, service, venue, catering, package) that bookings, open orders or rentals reference is not deleted. Products are switched to unavailable instead.
- **Listing visibility.** Business registrations start hidden. Admin approval publishes the linked business listing. Moving the account out of active status hides it. Admins can use Show listing or Hide listing on page 53 to manage existing visibility, and Show listing requires a fresh active account read. Companies edit their profile on page 50 without changing visibility.
- **Reporting:** purchase sales count `confirmed`, `shipped`, `delivered` and `completed` orders. Rental revenue counts `approved`, `delivered`, `returned` and `returnedEarly`. Booking revenue counts `approved` and `completed`. A multi-seller Stripe payment counts once per Checkout Session (`src/app/services/commerce-reporting.ts`).
- **MockAPI writes:** MockAPI CORS allows `GET`, `POST`, `PUT` and `DELETE` but not `PATCH`. Use `PUT`, which keeps fields that aren't sent.
- **Refresh:** shared catalog data (companies, categories) is cached for at most 30 seconds and dropped after admin changes. Forms always read fresh categories. Other pages re-fetch when opened. Nothing is pushed live between devices.

### Delivery workflow contract

- Companies request partnerships independently. Delivery providers approve or reject each request. The existing `companies.deliveryPartner` field stores a JSON array of `{ providerId, status, requestedAt, respondedAt? }` records, unique by provider ID on each company. Statuses are `pending`, `approved` and `rejected`. The app can read the old single object. A legacy automatic acceptance with identical request and response timestamps requires the provider's approval.
- Products store one `deliveryProviderId` (a visible, approved delivery partner's company ID). The company's item editor validates the relationship at save, and checkout verifies the assignment again. Legacy products stay listed. Their company must assign a provider before customers can check out.
- Purchases and rentals snapshot `delivery` on their existing transaction record. It stores `providerId`, `address` (city, area, street, building, optional instructions), optional `contact`, `subtotal`, `fee`, `status`, rejection history in `rejected`, and shipping, delivery and receipt timestamps when available. One write records company approval and opens the delivery request.
- The delivery sequence is `awaitingCompany → requested → accepted → shipped → delivered → received`. Company rejection or cancellation sets delivery to `cancelled`. Provider rejection sets `reassignmentRequired` and records the provider and time. The company can request another approved partner who has not rejected that delivery. The transaction ID, payment, fee and product assignment are retained.
- The delivery fee is 15% of the merchandise or rental subtotal, rounded to fils on each transaction. Rental deposits use the rental subtotal. An early return adjusts the rental charge and preserves the outbound delivery fee. Company reporting uses the base amounts. Delivery-provider earnings use the recorded fee after drop-off.
- Completed purchases still consume committed stock. Rentals stay `approved` during outbound shipping, transition to `delivered` at drop-off, and keep the existing return and early return process. Customer receipt is available on both kinds. Order and rental history without a delivery snapshot retains its legacy workflow.

### Commerce contract (AHM-01, authorized by Ahmad on 2026-12-08)

- Both Commerce resources include MockAPI-generated `id` and `createdAt` (ISO date-time). `customerId` is the Firebase uid. MockAPI fills a missing `createdAt` with a random recent date, so orders send the real creation time (`OrdersApi.create`, the Stripe server); older records keep their generated value.
- A cart record has one `type` (`sale` or `rent`), non-empty `items` with `productId` and positive integer `quantity`, and a top-level `quantity` equal to the sum. One line per product. `rentalDates` is null for sales and `{ startDate, endDate }` for rentals, with valid `YYYY-MM-DD` dates and the end after the start. A rental record uses one date range for its items and hands off to Ghaith's rental flow. Purchase orders contain sale items only.
- An order contains items from one seller and assigned provider. Create one order per seller and provider pair within a checkout. Each line snapshots `productId`, `companyId`, `productName`, `quantity` and `unitPrice` (JOD). Filter by the nested company ID through `OrdersApi.listByCompany`; no top-level company field is needed.
- Order `address` snapshots `{ line1, city, line2? }`. Mock Card and Cash on Delivery store only their `method`. Ahmad authorized a third test-only method, `stripeSandbox`, with verified payment metadata defined in [Stripe Sandbox](docs/stripe-sandbox.md). Create the order after verified or simulated success. `totalPrice` stays in JOD and `eventId` is a MockAPI ID or null when absent.
- Orders start at `pending`. The company confirms or rejects via `cancelled`; the assigned provider advances approved deliveries to `shipped`, then `delivered`. Customer receipt moves a delivered purchase to `completed`. Reapplying the current status is a no-op. Re-fetch before changing status. Orders are cancelled through status; deletion is for isolated API tests only.
- Validate stock against Saif's product data before checkout. The Commerce data-access services validate record contents; they cannot reserve stock or make updates atomic.
- **Purchase Checkout (AHM-03):** Calculate line amounts in fils from the base sale price and quantity. Sum each seller and provider group's line amounts, then add the group's 15% delivery fee.
- **Mock Payment (AHM-04, authorized by Ahmad on 2026-12-08):** Create one pending order per seller and provider pair after validating the current purchase quote. The optional order `checkoutRef` links all seller orders in an attempt and permits lookup by exact customer and reference. On interrupted writes, reconcile any orders before retrying. MockAPI cannot enforce a unique reference or atomic cart and order writes.
- Checkout can prefill from a saved address. Customers complete the city, area, street and building fields before paying. Legacy address fields remain readable.
- Use the shared `CartsApi` and `OrdersApi` services. AHM-01 registers Angular's `provideHttpClient()` once. The [Commerce data access reference](docs/mockapi-resources.md#commerce-api--p1-ahmad-apicommerce) lists service methods and handling of empty results.

### Inventory contract (AHM-08, authorized by Ahmad on 2026-12-08)

- Saif owns edits to `products.quantity`. It is the non-negative whole baseline stock across sale and rental offers, before allocations. Update the baseline for actual stock changes. Sales and rental approval, fulfillment and return flows must leave this baseline intact. The application derives availability and does not store separate inventory counts.
- Orders consume stock in `confirmed`, `shipped`, `delivered` and `completed`. Pending sales are visible for review and consume zero. Cancelling an order releases any commitment. Count only positive whole quantities with matching product and company IDs.
- Following the brief (decided by Ahmad, 2026-12-09, replacing the earlier whole-listing lock): confirmed, shipped, delivered and completed orders consume only their quantity. Approved rentals hold their quantity on their own days, start to end inclusive (Asia/Amman); delivered rentals occupy their quantity until returned. Other dates and the remaining units stay available, and a request is refused only when overlapping holds exceed stock. Pending requests consume nothing. Available quantities floor at zero. Low stock means 1–5 units available now.
- An approved booking holds only its slot: a venue's calendar day, or a service's or caterer's date and time (same for its package). Other dates stay bookable, and listings show their booked dates. New requests and approvals check the latest records; a pending request for the same slot also blocks a new request. Providers move approved bookings to completed or cancelled.
- AHM-09 awaits `InventoryApi.validatePurchase(companyId, orderId)` before confirming. Ghaith's approval flow should await `InventoryApi.validateRental({ companyId, productId, quantity, startDate, endDate, rentalId })` with the exact values that will be saved. Both read fresh Products, Orders and Rentals data and exclude the matching candidate where applicable. Persist a status only after an approved result. Missing data and invalid stock reject approval. MockAPI cannot make the separate read and status write atomic, so simultaneous approvals can still conflict.

- **Manage Orders (AHM-09):** Company status writes use an explicit company ID and the expected current status. Confirming also requires the approval returned by a fresh inventory check. Re-read the order before writing and check all item company IDs and the approved product quantities against it. Cancel through status after explicit confirmation. After an interrupted write, read the saved order before showing a result and leave any retry to the user.

**MockAPI base URLs**: all of them go in one Angular `src/environments/environment.ts`. Each owner fills in their row and shares it.

| Project | Owner | Base URL |
|---|---|---|
| Commerce | P1 Ahmad | `https://6b183053130972d84bdd1bcd.mockapi.io` |
| Rental | P2 Ghaith | `https://6b18246b130972d84bdd0bb0.mockapi.io` |
| Booking & Events (`booking-events`) | P3 Abdallah | `https://6b1831ff130972d84bdd1e43.mockapi.io/auth` |
| Auth (`users`) | P3 Abdallah | `https://6b1831ff130972d84bdd1e43.mockapi.io/auth` |
| Products | P4 Saif | `https://6b18257e130972d84bdd0d83.mockapi.io` |
| Engagement | P4 Saif | `https://6b182626130972d84bdd0e1f.mockapi.io` |
| Services | P5 Lujain | `https://6b184561024dcaf4a4c13399.mockapi.io/api/v1` |
| Venues & Catering | P5 Lujain | `https://6b184c73024dcaf4a4c13cb2.mockapi.io/api/v1` |
| Companies | P6 Amani | `https://6b184949024dcaf4a4c13861.mockapi.io` |
| Administration | P7 Ruaa | `https://6b1837b4130972d84bdd260d.mockapi.io` |
| Advanced (`advanced`, one resource with `recordType` `rfq`, `contract` or `equipment-unit`) | P2 Ghaith | `https://6b15e41e4dc1db2e1e16ff52.mockapi.io/api/v1` |

Auth API verification: the live `GET /users?firebaseUid=<uid>` filter returned the matching demo profile. The Angular service requires an exact match and detects duplicates.

**Registration proposals for Amani (AMA-06 / AMA-10):**

- `users.addresses`: an array of `UserAddress` entries. Required fields: `id` (unique within a profile), `label`, `city`, `addressLine1`. Optional: `addressLine2`, `postalCode`, `country`, `kind` (`delivery` or `event`).
- Company/provider signup creates a hidden listing in `api.companies` linked by `userId` (Firebase UID). The listing starts with an empty business category (`type`), `contactInfo` as a JSON string with email and optional phone, and `gallery` as the JSON string `"[]"`. Firebase stores the account type and approval status.

ABD-07 uses the existing Eventory Auth MockAPI project. Bookings and events share `/booking-events` with `recordType: "booking"` or `"event"`. Angular consumers should inject their respective `BookingsApi` or `EventsApi`. Account profiles use `/users`. The other domain fields still follow the documented proposals.

Booking and event page integration (provisional until the team reviews shared field shapes):

- Existing booking fields stay usable by consumers. Optional `details` stores form-specific `eventType`, `serviceType` (catering), `budget` (catering, JOD), `location`, `notes`, and selected `menuItems`.
- `events.requirements` checklist entries use `id`, `label`, `quantity`, `fulfilled`, and `links` (catalog `resource`, `id`, `name`). Entries from an older format are preserved on save.
- Booking forms consume Lujain’s existing routes at `/services/:id/book`, `/venues/:id/book`, and `/catering/:id/book`. The booking forms use ISO dates and check venue conflicts by day, other booking conflicts by time, pending requests, and provider approval conflicts. Configure the provider and catalog URLs through the team-owned environment keys.
- Use `/events/create?edit=<eventId>` to open the same form in edit mode. Event budget commitments use the confirmed or approved transactions available from the configured APIs.

Abdallah's Auth and Booking & Events keys share the `/auth` base URL. The published Booking & Events resource is `/booking-events`, with `recordType` set to `booking` or `event`. The current configuration covers ten MockAPI projects and seventeen resources (the tenth, Advanced, keeps RFQs, contracts and equipment units in one resource told apart by `recordType`).

Before starting, make sure each MockAPI account supports the number of projects assigned to it (PDF note).

**Rules for every form and API call (from the PDF and brief)**

- Validate every email, date and quantity field.
- Payments are test only. Never store passwords, card details or payment credentials in MockAPI.
- MockAPI and Angular give no real security and no real sync between simultaneous users. Don't claim they do.

## Changes from the PDF (decided 2026-12-08)

1. **MockAPI `users` has no `password`, `role` or `status`.** Firebase Authentication holds passwords. MockAPI `users` keeps profile data only: `firebaseUid`, `name`, `email`, `phone`, `addresses`. Find a user's profile with `GET /users?firebaseUid=<uid>` (check that this filter works when the API is created).
2. **Account type and approval status live only in Firebase RTDB** (`users/{uid}`), not in MockAPI. One source of truth; the rules allow only admins to change it.
3. **P7's approval pages (52, 53) change `status` in RTDB**, not in MockAPI. Ruaa's uid must be in `admins/` (and anyone else who tests admin pages).
4. **`companies.status` means listing visibility only** (`visible` | `hidden`). Whether the company account is approved is RTDB `users/{uid}/status`.
5. **Fingerprint and Face ID**: see "Biometrics" below. MockAPI can't verify passkeys.

## Firebase: login and registration only

- Project `eventory-jo` ("Eventory"), Spark (free) plan. Web app "Eventory Web"; its public config is in `firebase/web-config.json` (not secret).
- Sign-in methods: **Email/Password**, and **Google** (popup). The Google code is in `AuthService.loginWithGoogle()`; the provider must be enabled in Firebase Console → Authentication → Sign-in method. A first-time Google user chooses an account type on the register page (`/register?complete=google`) before an RTDB record exists. Keep Firebase's session persistence on.
- **Realtime Database** `eventory-jo-default-rtdb` (Belgium, `europe-west1`). Rules: `firebase/database.rules.json`, deployed with `firebase deploy --only database`.
  - The file is an exact copy of the live rules, including the admin-only `users` collection read that `AuthService.listAccounts()` uses (published in the console, 2026-12-09). Keep it in sync with the console.
  - Emulator tests use a generated, git-ignored copy (`node firebase/prepare-emulator-rules.mjs`) because the emulator can't compile the email pattern's `\s`. Run `firebase/rules.test.mjs` against it. Never connect the app itself to the emulator.
  - `users/{uid}`: `accountType` (customer | company | serviceProvider), `status` (active | pending | suspended | rejected), `fullName`, `email`, optional `phone` and `companyName`, `createdAt` (server time). Any other field is rejected.
  - A user can create only their own record, once. Customers start `active`; companies and service providers start `pending` until an admin approves them (brief, page 37). Only admins can change `status` later.
  - `admins/{uid}: true` marks an admin. Add it in the Firebase console only.
  - `passkeys/{uid}`: reserved, unused for now (see Biometrics).
- **Registration flow (P3):** create the Firebase account → write RTDB `users/{uid}` → create the MockAPI `users` profile with `firebaseUid`. Companies and providers then also get a hidden `companies` record (P6) with the city, description and logo from register step 3. Customers stay signed in after registering; pending companies and providers are signed out and see an "admin will review" message.
- **Login flow (P3):** sign in with Firebase → read RTDB `users/{uid}` → block `pending`, `suspended` and `rejected` accounts with a clear message → route by `accountType` (or admin): companies to `/company`, service providers to `/provider` (delivery providers continue to `/delivery`).
- Team members are project Owners in the console and can add, edit and delete users and data there. The console ignores the security rules; the app doesn't.
- Never commit service-account keys or other secrets.

## Biometrics: fingerprint and Face ID (brief, page 36)

**Current plan (works on the free plan, no server):** biometrics **unlock a remembered Firebase session**.

1. The user signs in once with email and password.
2. They turn on "Sign in with fingerprint / Face ID". The browser creates a WebAuthn credential with `userVerification: 'required'`; save its credential ID in `localStorage`.
3. Next time, the login page asks for the fingerprint or face (`navigator.credentials.get`). If the device confirms it, the app continues with the Firebase session that's already stored.
4. After a full sign-out, or on a new device, the password is needed again.

Be honest about it: this is a **device-side gate**. No server verifies the signature. Don't describe it as server-verified passkey sign-in.

**Real passkey sign-in** needs a server (Firebase Cloud Functions) to verify the passkey and issue a Firebase custom token. Cloud Functions need the **Blaze (pay-as-you-go) plan**. This is not decided yet.

## Design system (switched to Airbnb on 2026-12-09, Ghaith)

This project uses the **Airbnb** design system from Open Design (category: E-Commerce & Retail), copied into `design-system/`. It replaces the earlier Meta (Store) system. Interaction patterns: **Airbnb** for browsing, listing cards, detail pages, date pickers and the sticky booking panel; **Shopify** for cart, checkout and order pages. Every page and component follows it. The redesign lives on branch `redesign/airbnb` until it is merged into `develop2`.

### Read order before any UI work

1. `design-system/USAGE.md`: package contract.
2. `design-system/DESIGN.md`: visual rules, components, do's and don'ts.
3. `design-system/tokens.css`: loaded once through `angular.json`. Use the variables; no raw hex values elsewhere.
4. `src/app/shared/styles/ui.css`: the shared classes and components (index at the top of the file). Use them before writing page CSS.
5. `design-system/components.html` and `preview/`: visual reference.

### Core rules (from DESIGN.md)

- White canvas; photography leads every listing (4:3, 14px radius, no text on photos, no card shadows).
- One accent, Rausch (`--accent`), for primary actions only: Reserve/Rent/Book/Checkout/Search and the active wishlist heart. At most two accent elements per viewport. Links and everything else are Ink Black (`--fg`).
- Buttons 8px radius (`.btn`), circular icon buttons (`.btn-icon`), search bar and chips as pills. Cards 14px radius with a hairline border (`--border`); the booking/checkout panel (`.side-card`) uses the three-layer `--elev-raised` shadow.
- Type: one family (Inter, standing in for Airbnb Cereal), weights 400/500/600/700; headings tight with negative tracking, body 1.43 line height. No all-caps labels.
- Focus ring: 2px Ink Black. Touch targets at least 44×44px. 8px spacing grid. Listing grids reflow 5 → 4 → 3 → 2 → 1 (`.grid-listings`).
- Status colors (success, warn, danger) only for status.

### Project adaptations (these override DESIGN.md where they conflict)

- **Own brand, not Airbnb's.** Use the Eventory name and logo. Never use the Airbnb wordmark, the Bélo logo, Airbnb product names or Airbnb photography.
- **Font:** Airbnb Cereal VF is proprietary; use **Inter** (DESIGN.md's named free substitute).
- **`--surface` means the soft tint** (Soft Cloud) in this codebase; cards and panels sit on `--bg` with a hairline border.
- **Dashboards (Company, Provider, Admin, Delivery pages):** same tokens, denser: `.stat` tiles, `.table` in `.table-wrap`, `.tabs`/`.chips` filters, 24–32px section spacing.
- **Currency:** JOD. Layouts must work in RTL (Arabic, feature 31). Use logical CSS properties.
- **Validation:** every date, email and quantity field shows the error state (`.field.invalid`, `.field-error`).

### Eventory theme (2026-12-09, inspired by the MasterPiece project)

Every page uses this theme, built after the team's earlier MasterPiece storefront: public pages, login and register, and the company, provider, admin and delivery dashboards. Where it conflicts with the Airbnb rules above (accent color, fonts, pill buttons, card shadows, the sidebar color), this section wins; spacing, tables, forms and accessibility rules above still apply.

- **Colors:** navy `--brand-navy` for the navbar and footer, crimson `--brand-crimson` as the accent (buttons, prices, title bars). Text on navy uses `--brand-crimson-light` for accents (crimson on navy fails contrast). All are tokens in `tokens.css`.
- **Type:** Poppins for headings and buttons, Open Sans for body text (Google Fonts, loaded in `index.html`).
- **Navbar:** navy, transparent over the home hero until you scroll; centered links, search button that opens a full-screen search panel, cart, and a crimson account pill. Below 1024px the links move to the menu sheet. The currency switcher lives in the footer and the menu.
- **Home:** full-bleed photo hero with a dark overlay, spaced uppercase eyebrow, two pill buttons; a features strip that overlaps the hero (only true claims); section titles with a short crimson bar; listing cards are white with a soft shadow and a crimson price.
- **Page headers:** a full-width light band with a centered title.
- **Dashboards:** navy sidebar card with a light-crimson active item on a light band background; panels, stat tiles and tables are white cards with the soft shadow; active tabs are crimson.
- **Dashboard content:** a home page leads with what needs action (pending items, linked to where they're handled), then at most four KPIs, then recent activity. Show names, never raw IDs (company, provider, category, product). No developer-facing copy on screen: no "Owner", API or Firebase source lines, "AI feature N" badges or notes about data limits. Status filters are tabs with counts instead of separate count tiles.
- **Files:** `src/app/shared/styles/eventory-theme.css` (scoped to the six layout hosts; rules under `.site-main` are public only, under `.dashboard-main` dashboards only), `layouts/dashboard-layout.css`, `layouts/public-layout/public-header.css`, `public-search.css`, `public-layout-footer.css`, `pages/public/home/home-hero.css`.
- **Not copied:** MasterPiece's template code, images, Bootstrap or jQuery. Pills are allowed for buttons here; keep 44px touch targets and logical properties for RTL.

Open Design project: not created (keeps credits). These files are the source of truth.
