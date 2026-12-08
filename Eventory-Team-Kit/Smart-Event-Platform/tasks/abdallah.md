# Abdallah (P3) — Booking, Events & Authentication

> **Authoritative task file for Abdallah.** Task status is tracked **only** in the `**Status:**` line of each task below. Workflow: [`docs/ai-workflow.md`](../docs/ai-workflow.md) · Prompt: [`docs/ai-task-prompt.md`](../docs/ai-task-prompt.md) · Index: [`tasks/README.md`](README.md)

## A. Member Overview

| Item | Value |
|---|---|
| Member | Abdallah (the team allocation lists first names) |
| Member ID | P3 |
| Task prefix | `ABD-` |
| Responsibility | Booking, Events & Authentication |
| Assigned pages | 18, 19, 22, 25–29, 36, 37, 46 (**11 pages**) |
| Tasks | 17 (ABD-01 … ABD-17) |
| Owned MockAPI project | Eventory Auth, with profiles (`auth`) and Booking & Events (`events`) |
| Owned resources | `bookings`, `events`, `users` |
| Also owns | Firebase Authentication, RTDB account records (`users/{uid}`, `admins/{uid}` reads), the authentication service and route guards |

**Owned features (PDF):** Booking services, venues and catering and validating availability, capacity and minimum orders; accepting and rejecting bookings; creating, editing and deleting events; requirements checklist, linking orders and bookings and tracking the budget; registration and login for all account types, fingerprint / Face ID within the agreed mechanism, and checking approval and permissions.

**Expected final deliverables:** Registration and login with Firebase, account approval checks, route guards and the planned device-side biometric unlock; service/venue/catering booking; events with requirements and budget; provider booking management; the Auth and Booking & Events APIs with shared services.

## B. Required Reading

Read in this order before any task (full order and rules in [`docs/ai-workflow.md`](../docs/ai-workflow.md)):

1. [`AGENTS.md`](../AGENTS.md) — team rules, stack, Firebase decisions, design rules (`CLAUDE.md` loads it for Claude Code).
2. [`tasks/README.md`](README.md) — task index, statuses and dependencies.
3. This file — your overview and the selected task.
4. [`docs/shared-contracts.md`](../docs/shared-contracts.md) — IDs, statuses, formats, open decisions.
5. [`docs/mockapi-resources.md`](../docs/mockapi-resources.md) — fields, proposed types, endpoints.
6. [`docs/page-registry.md`](../docs/page-registry.md) and [`docs/team-ownership.md`](../docs/team-ownership.md) — routes, components and boundaries.
7. Before UI work: [`design-system/USAGE.md`](../design-system/USAGE.md), [`design-system/DESIGN.md`](../design-system/DESIGN.md), [`design-system/tokens.css`](../design-system/tokens.css), [`design-system/components.html`](../design-system/components.html), [`design-system/components.manifest.json`](../design-system/components.manifest.json).
8. The brief requirement for each page (quoted in the page tasks below; source: `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx`, section 7), plus `firebase/web-config.json` and `firebase/database.rules.json`.
9. Folder notes: [`src/app/services/README.md`](../src/app/services/README.md), [`src/app/models/README.md`](../src/app/models/README.md), [`src/app/shared/README.md`](../src/app/shared/README.md), [`src/app/guards/README.md`](../src/app/guards/README.md).

Brief notes that apply to all pages: "Note : add reports about every thing in the website  from (Company / Service providers /Admin)" "Note : Validation on every thing (date , email, quantity )"

## C. Assigned Pages

"Placeholder" means the scaffold page has not been replaced yet. Progress is tracked by the task status, not by this column.

| # | Page | Route | Component directory | User role | Task(s) | Implementation status |
|---:|---|---|---|---|---|---|
| 18 | Service Booking | `/services/:id/book` | `src/app/pages/services/service-booking/` | Customer (signed in) | [ABD-08](#abd-08--service-booking-page) | Placeholder |
| 19 | My Bookings | `/account/bookings` | `src/app/pages/services/my-bookings/` | Customer (signed in) | [ABD-11](#abd-11--my-bookings-page) | Placeholder |
| 22 | Venue Booking | `/venues/:id/book` | `src/app/pages/venues/venue-booking/` | Customer (signed in) | [ABD-09](#abd-09--venue-booking-page) | Placeholder |
| 25 | Catering Booking | `/catering/:id/book` | `src/app/pages/catering/catering-booking/` | Customer (signed in) | [ABD-10](#abd-10--catering-booking-page) | Placeholder |
| 26 | Create Event | `/events/create` | `src/app/pages/events/create-event/` | Customer (signed in) | [ABD-13](#abd-13--create-event-page) | Placeholder |
| 27 | My Events | `/events` | `src/app/pages/events/my-events/` | Customer (signed in) | [ABD-14](#abd-14--my-events-page) | Placeholder |
| 28 | Event Details | `/events/:id` | `src/app/pages/events/event-details/` | Customer (signed in) | [ABD-15](#abd-15--event-details-page) | Placeholder |
| 29 | Event Requirements | `/events/:id/requirements` | `src/app/pages/events/event-requirements/` | Customer (signed in) | [ABD-16](#abd-16--event-requirements-page) | Placeholder |
| 36 | Login | `/login` | `src/app/pages/auth/login/` | All users (customer, company, service provider, admin) | [ABD-04](#abd-04--login-page), [ABD-06](#abd-06--fingerprint--face-id-device-side-unlock) | Placeholder |
| 37 | Register | `/register` | `src/app/pages/auth/register/` | Visitor (new customer, company or service provider) | [ABD-03](#abd-03--register-page) | Placeholder |
| 46 | Manage Bookings | `/company/bookings` | `src/app/pages/company/company-manage-bookings/` | Company / Service provider | [ABD-12](#abd-12--manage-bookings-page-provider) | Placeholder |

## D. Owned MockAPI Resources

You create these projects on mockapi.io (no live project exists yet; never invent URLs). Field names are approved; types are proposals to confirm with the team.

### `bookings` — Booking & Events API

| Item | Value |
|---|---|
| Project | Booking & Events API |
| Base URL key | `environment.api.events` |
| Endpoints | `{api.events}/booking-events?recordType=booking`, `{api.events}/booking-events/:id` |
| Purpose | Service, venue and catering booking requests. |
| Relationships | `providerId` → `companies`; `itemId` → `services`, `venues` or `catering` (per `bookingType`); `packageId` → `packages`; `eventId` → `events`. |
| Expected CRUD | Create: 18, 22, 25. Read: 19, 28, 46 (Abdallah), 47 (Ghaith), 38, 41, 49 (Amani), 51, 58, 59 (Ruaa). Update status: Manage Bookings (46). Delete: none (cancel through status). |
| Validation | Date not in the past and within the item's available dates; guests ≥ 1, ≤ venue capacity, ≥ catering minimum order; price non-negative. |
| Notes | `bookingType` values (service / venue / catering) are a team decision. Proposed statuses: `pending`, `approved`, `rejected`, `completed`, `cancelled`. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `customerId` | string — Firebase uid |
| `providerId` | string — `companies` MockAPI id |
| `itemId` | string — MockAPI id of the booked service / venue / catering record |
| `bookingType` | string — values TBD (team decision) |
| `date` | string — date (format proposed: `YYYY-MM-DD`) |
| `time` | string — time (format proposed: `HH:mm`) |
| `guests` | number — integer ≥ 1 |
| `packageId` | string — `packages` MockAPI id, optional |
| `price` | number — JOD |
| `status` | string — proposed booking status |
| `eventId` | string — `events` MockAPI id, optional |

### `events` — Booking & Events API

| Item | Value |
|---|---|
| Project | Booking & Events API |
| Base URL key | `environment.api.events` |
| Endpoints | `{api.events}/booking-events?recordType=event`, `{api.events}/booking-events/:id` |
| Purpose | Customer events that group requirements, orders, rentals and bookings. |
| Relationships | `customerId` → Firebase uid; referenced by `orders.eventId`, `rentals.eventId`, `bookings.eventId`. |
| Expected CRUD | Create: 26. Read: 27, 28, 29. Update: 27/28 (edit), 29 (requirements). Delete: 27. |
| Validation | Name required; date valid; attendees positive integer; budget non-negative number. |
| Notes | Shape of `requirements` is a team decision. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `customerId` | string — Firebase uid |
| `name` | string |
| `type` | string |
| `date` | string — date (format proposed: `YYYY-MM-DD`) |
| `location` | string/object — TBD (team decision) |
| `attendees` | number — integer ≥ 1 |
| `budget` | number — JOD |
| `description` | string |
| `image` | string — image URL, optional |
| `requirements` | array — checklist shape TBD (team decision) |

### `users` — Auth API (profiles only)

| Item | Value |
|---|---|
| Project | Auth API (profiles only) |
| Base URL key | `environment.api.auth` |
| Endpoints | `{api.auth}/users`, `{api.auth}/users/:id` |
| Purpose | MockAPI profile data linked to a Firebase account. **No `password`, `role` or `status`** (AGENTS.md). |
| Relationships | `firebaseUid` is the join key to Firebase Auth and RTDB `users/{uid}`. Every `customerId` / `userId` elsewhere holds this uid. |
| Expected CRUD | Create: Register (37). Read: lookup `GET /users?firebaseUid=<uid>` (check filter), used by most members. Update: My Profile (38), My Addresses (39). Delete: none agreed. |
| Validation | Valid email; phone pattern; name required; never store passwords, roles or approval status here. |
| Notes | **Profile data only** (AGENTS.md override): no `password`, `role` or `status`. Look up with `GET /users?firebaseUid=<uid>` (check the filter works when the API is created). |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `firebaseUid` | string — Firebase uid |
| `name` | string |
| `email` | string — email |
| `phone` | string — phone (RTDB rule pattern: optional `+`, 7–15 digits) |
| `addresses` | array — address shape TBD (team decision) |

## E. External Dependencies

Reuse these through their owners' services and endpoints. **Never create a duplicate resource, a local copy, or an alternative contract.** While waiting, build against the documented fields with temporary in-component samples and delete them when integrating.

| Resource / feature | Responsible member | Purpose | Expected data contract | Environment configuration | Timing |
|---|---|---|---|---|---|
| `services` | P5 Lujain | Validate and display booked services | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`services`) | `environment.api.services` | Prerequisite for ABD-08 |
| `packages` | P5 Lujain | Package choice in bookings | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`packages`) | `environment.api.services` | Prerequisite for ABD-08/ABD-10 |
| `venues` | P5 Lujain | Capacity and availability for venue bookings | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`venues`) | `environment.api.venuesCatering` | Prerequisite for ABD-09 |
| `catering` | P5 Lujain | Menu, price per person, minimum order | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`catering`) | `environment.api.venuesCatering` | Prerequisite for ABD-10 |
| `orders` | P1 Ahmad | Event budget and linked purchases | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`orders`) | `environment.api.commerce` | Integrate later (ABD-15) |
| `rentals` | P2 Ghaith | Event budget and linked rentals | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`rentals`) | `environment.api.rentals` | Integrate later (ABD-15) |
| `products` | P4 Saif | Requirement linking | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`products`) | `environment.api.products` | Integrate later (ABD-16) |
| `companies` | P6 Amani | Create company records at registration; provider names | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`companies`) | `environment.api.companies` | Prerequisite for company/provider registration (AMA-10) |
| Admin approval (Ruaa, pages 52/53) | P7 Ruaa | Pending companies/providers become active | [shared-contracts.md](../docs/shared-contracts.md) (Firebase section) | Firebase (`firebase/web-config.json`) via Abdallah's service | Integrate later (RUA-05) |

**Cross-member handoffs:**

- **Lujain (P5):** her detail pages link to your `/services/:id/book`, `/venues/:id/book` and `/catering/:id/book`. You read her catalog to validate availability, capacity and minimum orders.
- **Ruaa (P7):** approval and suspension are RTDB `users/{uid}/status` changes made from her pages 52 and 53. Her uid must be added to `admins/` in the Firebase console.
- **Amani (P6):** registration of a company or service provider also creates a `companies` record (her resource). My Profile (38) edits your `users` profile and changes the password through your Firebase auth contract.
- **Ahmad (P1) and Ghaith (P2):** `orders.eventId` and `rentals.eventId` link transactions to your `events`; Event Details (28) shows them.
- **Everyone:** you own `src/app/guards/`. Agree with the team which routes need which account type before adding guards.

## F. Detailed Development Tasks

| ID | Title | Pages |
|---|---|---|
| [ABD-01](#abd-01--auth-api-project-users-profiles-and-data-access) | Auth API project (`users` profiles) and data access | 36, 37, 38, 39 (supporting) |
| [ABD-02](#abd-02--firebase-integration-and-authentication-service) | Firebase integration and authentication service | 36, 37, 52, 53 (supporting) |
| [ABD-03](#abd-03--register-page) | Register page | 37 |
| [ABD-04](#abd-04--login-page) | Login page | 36 |
| [ABD-05](#abd-05--route-guards-and-authorization) | Route guards and authorization | 09, 12, 14, 15, 18, 19, 22, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59 (supporting) |
| [ABD-06](#abd-06--fingerprint--face-id-device-side-unlock) | Fingerprint / Face ID device-side unlock | 36 |
| [ABD-07](#abd-07--booking--events-api-project-models-and-data-access) | Booking & Events API project, models and data access | 18, 19, 22, 25, 26, 27, 28, 29, 46 (supporting) |
| [ABD-08](#abd-08--service-booking-page) | Service Booking page | 18 |
| [ABD-09](#abd-09--venue-booking-page) | Venue Booking page | 22 |
| [ABD-10](#abd-10--catering-booking-page) | Catering Booking page | 25 |
| [ABD-11](#abd-11--my-bookings-page) | My Bookings page | 19 |
| [ABD-12](#abd-12--manage-bookings-page-provider) | Manage Bookings page (provider) | 46 |
| [ABD-13](#abd-13--create-event-page) | Create Event page | 26 |
| [ABD-14](#abd-14--my-events-page) | My Events page | 27 |
| [ABD-15](#abd-15--event-details-page) | Event Details page | 28 |
| [ABD-16](#abd-16--event-requirements-page) | Event Requirements page | 29 |
| [ABD-17](#abd-17--booking-flow-integration-check) | Booking flow integration check | 18, 19, 22, 25, 46 (supporting) |

## ABD-01 — Auth API project (`users` profiles) and data access

**Owner:** Abdallah (P3)
**Status:** REVIEW

**Project Brief Page(s):** 36 Login, 37 Register, 38 My Profile, 39 My Addresses (supporting task)

### Objective

Create the Auth MockAPI project with the profile-only `users` resource and its shared data access.

### Prerequisites

- Agreed `users.addresses` shape (with Amani).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- `src/app/models/user-profile.ts` (new)
- `src/app/services/users-api.ts` (reads `environment.api.auth`) (new)
- `src/environments/environment.ts` (your `auth` key only)
- `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- `AGENTS.md` (base URL row)

### Functional Requirements

- Create the Auth project with `users`: `firebaseUid`, `name`, `email`, `phone`, `addresses` — no `password`, `role` or `status`.
- Provide profile lookup by `firebaseUid` and verify `GET /users?firebaseUid=<uid>` works on MockAPI.
- Provide create (registration) and update (profile, addresses) operations for Amani's pages.

### Required UI Elements

- None.

### MockAPI / Firebase Requirements

- Auth API → `users` via `environment.api.auth`.

### Dependencies on Other Members

- Amani — consumes profile updates (38, 39).

### Validation Rules

- Email format; phone pattern consistent with the RTDB rule; no credential fields.

### Edge Cases

- Lookup returns zero or several records for one uid (must be handled, never silently pick).

### Acceptance Criteria

- [ ] Resource exists with exactly the AGENTS.md fields.
- [ ] firebaseUid filter verified and result recorded in AGENTS.md.
- [ ] Service is shared with the team.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Step 1 of the agreed API creation order (with Amani's Companies API).

### Files to Create or Modify

- Create: `src/app/models/user-profile.ts`
- Create: `src/app/services/users-api.ts` (reads `environment.api.auth`)
- Modify: `src/environments/environment.ts` (your `auth` key only)
- Modify: `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- Modify: `AGENTS.md` (base URL row)
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-02 — Firebase integration and authentication service

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 36 Login, 37 Register, 52 Manage Users, 53 Manage Companies (supporting task)

### Objective

Connect the app to the existing Firebase project for authentication and RTDB account records, exposing one shared auth service.

### Prerequisites

- Team approval to add the Firebase JavaScript SDK dependency (a new dependency requires approval).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `firebase/web-config.json`
- `firebase/database.rules.json`
- AGENTS.md → "Firebase: login and registration only"
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- `src/app/services/auth.ts` (or the name agreed with the team) — sign-in, sign-out, current user, account record read, admin check, and the admin-only status update used by Ruaa (new)
- `src/app/app.config.ts` (Firebase providers)
- `package.json` / `package-lock.json` (approved SDK only)

### Functional Requirements

- Initialise Firebase from the public config in `firebase/web-config.json`; keep Firebase's session persistence on.
- Expose: current Firebase user, sign-in, sign-out, read RTDB `users/{uid}`, check `admins/{uid}`.
- Expose an admin-only operation to change RTDB `users/{uid}/status` for Ruaa's pages 52/53 (rules already enforce admin-only).
- Do not change `firebase/database.rules.json`, `firebase.json` or `.firebaserc`; do not deploy.

### Required UI Elements

- None.

### MockAPI / Firebase Requirements

- Firebase Authentication (Email/Password) and Realtime Database `users/{uid}`, `admins/{uid}` only. Firebase is used for nothing else.

### Dependencies on Other Members

- Ruaa — consumer of the status-update operation.

### Validation Rules

- Only the RTDB fields allowed by the rules are written.

### Edge Cases

- Network offline; user deleted in console; RTDB record missing for an existing Auth user.

### Acceptance Criteria

- [ ] App still builds and runs without a signed-in user.
- [ ] No secrets committed; only the public web config is used.
- [ ] Rules and Firebase project files unchanged.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Document the service API for all members (current uid is the `customerId`/`userId` everywhere).

### Files to Create or Modify

- Create: `src/app/services/auth.ts` (or the name agreed with the team) — sign-in, sign-out, current user, account record read, admin check, and the admin-only status update used by Ruaa
- Modify: `src/app/app.config.ts` (Firebase providers)
- Modify: `package.json` / `package-lock.json` (approved SDK only)
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-03 — Register page

**Owner:** Abdallah (P3)
**Status:** BLOCKED

Blocked by: the Companies API URL and live company/provider registration verification. The provisional AMA-10 adapter and partial-registration retry are implemented.
**Project Brief Page(s):** 37 Register

### Objective

Register customers, companies and service providers following the agreed flow.

> **Brief, page 37 — Register:** Create a customer, company, or service provider account based on account type. Note: Company and service provider registration requests must be reviewed and approved by the Admin before activating the account.

### Prerequisites

- ABD-01, ABD-02.
- Amani's Companies API and company-record contract (AMA-01, AMA-10) for company/provider accounts.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/auth/register/` — `register.ts`, `register.html`, `register.css` (route `/register`)

### Functional Requirements

- Account type choice: customer, company, service provider.
- Flow: create Firebase Auth account → write RTDB `users/{uid}` (`accountType`, `status`, `fullName`, `email`, optional `phone`/`companyName`, `createdAt` server time) → create MockAPI `users` profile with `firebaseUid`.
- Customers start `active`; companies and providers start `pending` with a clear "awaiting admin approval" message.
- For companies/providers also create the `companies` record via Amani's contract.

### Required UI Elements

- Registration form with account-type selector, conditional company name field, password fields, error states, success/pending message.

### MockAPI / Firebase Requirements

- Firebase Auth, RTDB `users/{uid}`, MockAPI `users`, MockAPI `companies` (Amani).

### Dependencies on Other Members

- Amani — `companies` creation contract (prerequisite for company/provider registration only).
- Ruaa — approval (later).

### Validation Rules

- Valid email; full name 2–100 characters; phone pattern; company name ≤ 120 characters; password strength and confirmation; never store passwords in MockAPI.

### Edge Cases

- Email already in use.
- A later step fails after the Firebase account is created (report clearly; partial-record cleanup approach agreed with the team).
- Double submission.

### Acceptance Criteria

- [ ] Each account type produces the correct RTDB status.
- [ ] MockAPI profile contains only profile fields.
- [ ] Company/provider accounts also get a `companies` record.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Purchase flow step 1 (then Ruaa approves).

### Files to Create or Modify

- Modify: `src/app/pages/auth/register/register.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-04 — Login page

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 36 Login

### Objective

Sign users in and route them by account type and approval status.

> **Brief, page 36 — Login:** Sign in and verify user credentials. As previous project ( login y face , fingerprint)

### Prerequisites

- ABD-02.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/auth/login/` — `login.ts`, `login.html`, `login.css` (route `/login`)

### Functional Requirements

- Email/password sign-in with Firebase.
- Read RTDB `users/{uid}`; block `pending` and `suspended` accounts with a clear message and sign them out.
- Navigate by `accountType` (customer → public pages, company/serviceProvider → `/company/dashboard`) or to `/admin/dashboard` for admins.
- Sign-out action available to the layouts.

### Required UI Elements

- Login form, error messages, pending/suspended messages, link to Register.

### MockAPI / Firebase Requirements

- Firebase Auth, RTDB.

### Dependencies on Other Members

- Ruaa — approvals change what users see (later).

### Validation Rules

- Valid email; required password.

### Edge Cases

- Wrong password; unknown email; RTDB record missing; admin who is also a customer.

### Acceptance Criteria

- [ ] Active users reach the correct area.
- [ ] Pending and suspended users cannot proceed.
- [ ] Errors never reveal whether an email exists beyond Firebase's standard messages.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Layouts (shared) show signed-in state once the team agrees the shared header owner.

### Files to Create or Modify

- Modify: `src/app/pages/auth/login/login.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-05 — Route guards and authorization

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 09 Wishlist, 12 Rental Checkout, 14 My Rentals, 15 Rental Order Details, 18 Service Booking, 19 My Bookings, 22 Venue Booking, 25 Catering Booking, 26 Create Event, 27 My Events, 28 Event Details, 29 Event Requirements, 30 Shopping Cart, 31 Checkout, 32 Payment, 33 Order Confirmation, 34 My Orders, 35 Order Details, 38 My Profile, 39 My Addresses, 40 My Reviews, 41 Dashboard Home (Company), 42 Manage Products, 43 Manage Rentals, 44 Inventory Management, 45 Manage Services, 46 Manage Bookings, 47 Availability Calendar, 48 Manage Orders, 49 Financial Reports, 50 Company Profile Management, 51 Admin Dashboard Home, 52 Manage Users, 53 Manage Companies, 54 Manage Products, 55 Manage Services & Venues, 56 Manage Categories, 57 Manage Orders & Rentals, 58 Manage Bookings, 59 Reports & Analytics (supporting task)

### Objective

Protect routes by sign-in, account status and account type.

### Prerequisites

- ABD-02, ABD-04.
- Team decision recorded in AGENTS.md: which routes need which guard.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- Guards in `src/app/guards/` (signed-in, account type, admin) (new)
- `src/app/app.routes.ts` (add guards only — do not change paths)
- `src/app/guards/README.md`

### Functional Requirements

- Signed-in guard for customer-only pages.
- Company/service provider guard for `/company/**`.
- Admin guard for `/admin/**` (`admins/{uid}`).
- Block pending/suspended accounts.
- Redirect unauthorised users to Login with a return URL.

### Required UI Elements

- None beyond redirects/messages.

### MockAPI / Firebase Requirements

- Firebase Auth state and RTDB.

### Dependencies on Other Members

- All members — agree the route list; announce before merging because routes are a shared file.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Session restoring on page refresh (wait for auth state before deciding).
- Deep links to detail pages.

### Acceptance Criteria

- [ ] Guards follow the agreed table exactly.
- [ ] Public pages stay public.
- [ ] No route paths changed.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Admin testers must have their uid in `admins/` (console).

### Files to Create or Modify

- Create: Guards in `src/app/guards/` (signed-in, account type, admin)
- Modify: `src/app/app.routes.ts` (add guards only — do not change paths)
- Modify: `src/app/guards/README.md`
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-06 — Fingerprint / Face ID device-side unlock

**Owner:** Abdallah (P3)
**Status:** TODO
**Project Brief Page(s):** 36 Login

### Objective

Add the planned optional biometric unlock of a remembered Firebase session.

> **Brief, page 36 — Login:** Sign in and verify user credentials. As previous project ( login y face , fingerprint)

### Prerequisites

- ABD-04.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- AGENTS.md → "Biometrics: fingerprint and Face ID"
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/auth/login/` — `login.ts`, `login.html`, `login.css` (route `/login`)

### Functional Requirements

- After a password sign-in, let the user turn on "Sign in with fingerprint / Face ID" (WebAuthn credential with `userVerification: required`; credential id kept in `localStorage`).
- On the next visit, ask for biometric confirmation and continue with the Firebase session already stored.
- After full sign-out or on a new device, require email and password.
- Describe it honestly as a device-side gate, not server-verified passkey sign-in.

### Required UI Elements

- Opt-in toggle, biometric prompt button, fallback to password, unsupported-device message.

### MockAPI / Firebase Requirements

- Browser WebAuthn API; no MockAPI; RTDB `passkeys/` stays unused.

### Dependencies on Other Members

- None.

### Validation Rules

- Feature hidden when the browser/device does not support platform authenticators.

### Edge Cases

- User cancels the prompt; credential removed from device; Firebase session expired.

### Acceptance Criteria

- [ ] Works on a supporting device; falls back cleanly otherwise.
- [ ] UI and docs never claim server verification.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Real passkey sign-in (Cloud Functions/Blaze) is not decided — do not build it.

### Files to Create or Modify

- Modify: `src/app/pages/auth/login/login.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-07 — Booking & Events API project, models and data access

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 18 Service Booking, 19 My Bookings, 22 Venue Booking, 25 Catering Booking, 26 Create Event, 27 My Events, 28 Event Details, 29 Event Requirements, 46 Manage Bookings (supporting task)

### Objective

Expose booking and event records in the shared `booking-events` resource and provide separate Angular services for each record type.

### Prerequisites

- Agreed `bookingType` values, `events.requirements` shape and booking statuses.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- `src/app/models/booking.ts`, `src/app/models/event.ts` (new)
- `src/app/services/bookings-api.ts`, `src/app/services/events-api.ts` (read `environment.api.events`) (new)
- `src/environments/environment.ts` (your `events` key only)
- `AGENTS.md` (base URL row)

### Functional Requirements

- Use the existing Eventory Auth project with one `booking-events` resource and the documented fields. Distinguish bookings and events with `recordType`.
- Support filtering by `customerId`, `providerId`, `itemId` and `eventId`.
- Add clearly fake development data.

### Required UI Elements

- None.

### MockAPI / Firebase Requirements

- Booking & Events API via `environment.api.events`.

### Dependencies on Other Members

- Lujain — item ids; Amani — company ids.

### Validation Rules

- Statuses and booking types limited to agreed values.

### Edge Cases

- Unconfigured URL; unknown ids.

### Acceptance Criteria

- [ ] Resources and fields match the docs; URL shared.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Last step of the API creation order; announce to Ghaith (47), Amani (38, 41, 49), Ruaa (51, 58, 59).

### Files to Create or Modify

- Create: `src/app/models/booking.ts`, `src/app/models/event.ts`
- Create: `src/app/services/bookings-api.ts`, `src/app/services/events-api.ts` (read `environment.api.events`)
- Modify: `src/environments/environment.ts` (your `events` key only)
- Modify: `AGENTS.md` (base URL row)
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-08 — Service Booking page

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 18 Service Booking

### Objective

Let a customer request a service booking.

> **Brief, page 18 — Service Booking:** Select service, event type, date, location, number of guests, package, and notes, and submit the booking request.

### Prerequisites

- ABD-07.
- Lujain's `services`/`packages` (LUJ-01).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/services/service-booking/` — `service-booking.ts`, `service-booking.html`, `service-booking.css` (route `/services/:id/book`)

### Functional Requirements

- Load the service from the route id.
- Select event type, date, location, guests, package and notes.
- Validate availability against `availableDates` and existing bookings.
- Create the booking (agreed initial status, `providerId` = company id, optional `eventId`).

### Required UI Elements

- Booking form, package selector, price summary, primary pill "Request booking", success state.

### MockAPI / Firebase Requirements

- Create `bookings`; read `services`, `packages`, `events`.

### Dependencies on Other Members

- Lujain — `services`, `packages` (prerequisite).
- Amani — `companies` (display).

### Validation Rules

- Date valid, not in the past, within available dates; guests positive integer; required fields.

### Edge Cases

- Date already booked; service removed; no packages.

### Acceptance Criteria

- [ ] Valid requests create one booking with correct references.
- [ ] Invalid input shows errors.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Entry from Lujain's Service Details (17) Book button.

### Files to Create or Modify

- Modify: `src/app/pages/services/service-booking/service-booking.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-09 — Venue Booking page

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 22 Venue Booking

### Objective

Let a customer request a venue booking.

> **Brief, page 22 — Venue Booking:** Select date, time, and number of attendees, enter requirements, and submit a booking request.

### Prerequisites

- ABD-07.
- Lujain's `venues`.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/venues/venue-booking/` — `venue-booking.ts`, `venue-booking.html`, `venue-booking.css` (route `/venues/:id/book`)

### Functional Requirements

- Select date, time and attendees; enter requirements.
- Validate capacity and availability.
- Create the venue booking (agreed initial status, optional `eventId`).

### Required UI Elements

- Booking card with date/time/attendees, requirements field, price summary, primary pill button.

### MockAPI / Firebase Requirements

- Create `bookings`; read `venues`.

### Dependencies on Other Members

- Lujain — `venues` (prerequisite).

### Validation Rules

- Attendees ≤ capacity; date within available dates; time format agreed.

### Edge Cases

- Over capacity; date taken.

### Acceptance Criteria

- [ ] Capacity and availability are enforced; valid bookings persist.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Entry from Venue Details (21).

### Files to Create or Modify

- Modify: `src/app/pages/venues/venue-booking/venue-booking.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-10 — Catering Booking page

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 25 Catering Booking

### Objective

Let a customer request catering.

> **Brief, page 25 — Catering Booking:** Select menu, number of guests, date, delivery location, and special requirements.

### Prerequisites

- ABD-07.
- Lujain's `catering` (menu shape agreed).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/catering/catering-booking/` — `catering-booking.ts`, `catering-booking.html`, `catering-booking.css` (route `/catering/:id/book`)

### Functional Requirements

- Select menu, guests, date, delivery location and special requirements.
- Validate the minimum order and calculate total (price per person × guests).
- Create the catering booking.

### Required UI Elements

- Menu selector, guest count, live total, requirements field, primary pill button.

### MockAPI / Firebase Requirements

- Create `bookings`; read `catering`, `packages`.

### Dependencies on Other Members

- Lujain — `catering` (prerequisite).

### Validation Rules

- Guests ≥ minimum order; date within available dates; location required.

### Edge Cases

- Guests below minimum; menu item removed.

### Acceptance Criteria

- [ ] Totals correct; minimum order enforced; booking persists.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Entry from Catering Details (24).

### Files to Create or Modify

- Modify: `src/app/pages/catering/catering-booking/catering-booking.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-11 — My Bookings page

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 19 My Bookings

### Objective

Show the customer's bookings and statuses.

> **Brief, page 19 — My Bookings:** View service bookings, their current status, and the details of each booking.

### Prerequisites

- ABD-07.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/services/my-bookings/` — `my-bookings.ts`, `my-bookings.html`, `my-bookings.css` (route `/account/bookings`)

### Functional Requirements

- List bookings by `customerId` across services, venues and catering.
- Show status and details for each booking.

### Required UI Elements

- List with type labels, status badges, detail view, empty state.

### MockAPI / Firebase Requirements

- Read `bookings`, `services`, `venues`, `catering`.

### Dependencies on Other Members

- Lujain — item names.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Booking for a deleted item.

### Acceptance Criteria

- [ ] Only the customer's bookings appear with correct statuses.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Amani's My Profile (38) may link here.

### Files to Create or Modify

- Modify: `src/app/pages/services/my-bookings/my-bookings.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-12 — Manage Bookings page (provider)

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 46 Manage Bookings

### Objective

Let providers accept, reject and update booking requests.

> **Brief, page 46 — Manage Bookings:** Review service and venue booking requests, accept or reject them, and update their status.

### Prerequisites

- ABD-07.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/company/company-manage-bookings/` — `company-manage-bookings.ts`, `company-manage-bookings.html`, `company-manage-bookings.css` (route `/company/bookings`)

### Functional Requirements

- List bookings for the provider (`providerId`).
- Accept or reject; update status using agreed values.
- Show request details.

### Required UI Elements

- Dense table with filters and action buttons, status badges.

### MockAPI / Firebase Requirements

- Read/update `bookings`.

### Dependencies on Other Members

- Lujain — items; Abdallah guards (ABD-05) for provider access.

### Validation Rules

- Allowed status values only.

### Edge Cases

- Two requests for the same date — approving one should flag the conflict.

### Acceptance Criteria

- [ ] Status changes persist and show on My Bookings.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Booking flow "provider approval" step; Ruaa (58) monitors.

### Files to Create or Modify

- Modify: `src/app/pages/company/company-manage-bookings/company-manage-bookings.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-13 — Create Event page

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 26 Create Event

### Objective

Let a customer create an event.

> **Brief, page 26 — Create Event:** Event name, type, date, location, number of attendees, budget, description, and an optional photo of the venue.

### Prerequisites

- ABD-07.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/events/create-event/` — `create-event.ts`, `create-event.html`, `create-event.css` (route `/events/create`)

### Functional Requirements

- Form: name, type, date, location, attendees, budget, description, optional venue photo.
- Save to `events` with `customerId`.
- The same form can later support editing (no new route).

### Required UI Elements

- Form with error states, image field, primary pill "Create event".

### MockAPI / Firebase Requirements

- Create `events`.

### Dependencies on Other Members

- None.

### Validation Rules

- Name required; date valid; attendees positive integer; budget non-negative.

### Edge Cases

- Past date; very large budget value.

### Acceptance Criteria

- [ ] Valid events persist; invalid input blocked.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/events/create-event/create-event.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-14 — My Events page

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 27 My Events

### Objective

List, edit, delete and track the customer's events.

> **Brief, page 27 — My Events:** View events created by the user with options to edit, delete, and track them.

### Prerequisites

- ABD-13.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/events/my-events/` — `my-events.ts`, `my-events.html`, `my-events.css` (route `/events`)

### Functional Requirements

- List events by `customerId`.
- Edit (reuse Create Event form), delete with confirmation, open details.

### Required UI Elements

- Event cards/list, edit/delete actions, empty state with link to Create Event.

### MockAPI / Firebase Requirements

- Read/update/delete `events`.

### Dependencies on Other Members

- None.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Deleting an event linked to orders/rentals/bookings (rule is a team decision; at least warn).

### Acceptance Criteria

- [ ] CRUD works for the owner only.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/events/my-events/my-events.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-15 — Event Details page

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 28 Event Details

### Objective

Show an event with everything linked to it and its budget.

> **Brief, page 28 — Event Details:** Event details, venue, rented equipment/products, services, catering, budget, and linked orders and bookings.

### Prerequisites

- ABD-13.
- Ahmad's `orders`, Ghaith's `rentals` (can integrate later).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/events/event-details/` — `event-details.ts`, `event-details.html`, `event-details.css` (route `/events/:id`)

### Functional Requirements

- Event information and venue.
- Linked orders, rentals and bookings via `eventId`.
- Budget tracking: spent vs budget.

### Required UI Elements

- Detail header, linked-items sections, budget summary.

### MockAPI / Firebase Requirements

- Read `events`, `bookings`, `orders`, `rentals`, `products`, Lujain's catalog.

### Dependencies on Other Members

- Ahmad — `orders` (later).
- Ghaith — `rentals` (later).
- Lujain — catalog.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- No linked items; budget exceeded.

### Acceptance Criteria

- [ ] Linked items and totals are correct.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Ahmad and Ghaith must set `eventId` when the customer links a transaction.

### Files to Create or Modify

- Modify: `src/app/pages/events/event-details/event-details.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-16 — Event Requirements page

**Owner:** Abdallah (P3)
**Status:** REVIEW
**Project Brief Page(s):** 29 Event Requirements

### Objective

Manage an event's checklist and link matching items.

> **Brief, page 29 — Event Requirements:** Create a checklist of needs (e.g., chairs, tables, screen, sound, stage, catering), then search for items and link them to the event.

### Prerequisites

- ABD-13.
- Agreed `events.requirements` shape.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/events/event-requirements/` — `event-requirements.ts`, `event-requirements.html`, `event-requirements.css` (route `/events/:id/requirements`)

### Functional Requirements

- Create/edit checklist entries (chairs, tables, screen, sound, stage, catering, ...).
- Search products and services and link them to requirements.
- Mark requirements as fulfilled.

### Required UI Elements

- Checklist, search panel, linked-item chips.

### MockAPI / Firebase Requirements

- Update `events.requirements`; read `products`, `services`, `venues`, `catering`, `packages`.

### Dependencies on Other Members

- Saif — `products`; Lujain — catalog.

### Validation Rules

- Required item name; quantities positive integers.

### Edge Cases

- Linked item deleted later.

### Acceptance Criteria

- [ ] Checklist persists in the agreed shape; links resolve.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/events/event-requirements/event-requirements.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## ABD-17 — Booking flow integration check

**Owner:** Abdallah (P3)
**Status:** BLOCKED

Blocked by: Amani’s Companies API URL and the full live flow through Ruaa’s review/approval pages. Lujain’s catalog URLs are linked and passed read-only API checks; customer/provider scenarios passed in isolated browser tests.
**Project Brief Page(s):** 18 Service Booking, 19 My Bookings, 22 Venue Booking, 25 Catering Booking, 46 Manage Bookings (supporting task)

### Objective

Verify the booking cycle end to end.

### Prerequisites

- ABD-08 to ABD-12; Lujain LUJ-02 to LUJ-08.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/abdallah.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- See "Files to Create or Modify".

### Functional Requirements

- Walk: Lujain adds/browses service/venue/catering → Abdallah booking, events and provider approval → Ruaa monitors.
- Also confirm the purchase flow's Register → Approve step with Ruaa.

### Required UI Elements

- None new.

### MockAPI / Firebase Requirements

- Shared resources only.

### Dependencies on Other Members

- Lujain, Ruaa.

### Validation Rules

- All booking validation holds end to end.

### Edge Cases

- Suspended provider receives requests.

### Acceptance Criteria

- [ ] A test booking passes every step using shared endpoints only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Test data only.

### Files to Create or Modify

- Modify: `tasks/abdallah.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

## G. Development Order

1. **Start now (others depend on you):** ABD-01 (Auth API — step 1 of the API order) and ABD-02 (needs approval to add the Firebase SDK).
2. ABD-03 Register and ABD-04 Login; agree the guard table, then ABD-05; ABD-06 is optional polish after ABD-04.
3. ABD-07 (Booking & Events API), then ABD-13 → ABD-14 → ABD-15 → ABD-16 (events, independent of Lujain).
4. ABD-08, ABD-09, ABD-10 once Lujain's LUJ-01 exists; ABD-11, ABD-12 after them.
5. **Last:** ABD-17.

You can start without waiting for others: build against the documented contracts and integrate when the owner's service is published. Mark a task `BLOCKED` only when it truly cannot progress.

## H. Final Completion Checklist

- [ ] All 11 assigned pages implemented and placeholders removed.
- [ ] All required functionality in tasks ABD-01 … ABD-17 completed.
- [ ] Shared APIs used correctly through the owners' services; no duplicate resources; no hard-coded MockAPI URLs.
- [ ] Email, date and quantity validation (and the other task validation rules) implemented with the design-system error state.
- [ ] Design system followed: tokens only, pill buttons, card/input radii, logical CSS properties (RTL-ready).
- [ ] Responsive layout (desktop, tablet, mobile).
- [ ] Loading, empty and error states on every page.
- [ ] Correct user permissions with Abdallah's guards where applicable.
- [ ] Integration with teammates verified (ABD-17).
- [ ] `npm run build` succeeds (and tests, if added).
- [ ] No unrelated files modified; other members' work preserved.
- [ ] Every task's status is correct in this file.
