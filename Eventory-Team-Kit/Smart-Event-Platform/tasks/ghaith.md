# Ghaith (P2) — Rental Management

> **Authoritative task file for Ghaith.** Task status is tracked **only** in the `**Status:**` line of each task below. Workflow: [`docs/ai-workflow.md`](../docs/ai-workflow.md) · Prompt: [`docs/ai-task-prompt.md`](../docs/ai-task-prompt.md) · Index: [`tasks/README.md`](README.md)

## A. Member Overview

| Item | Value |
|---|---|
| Member | Ghaith (the team allocation lists first names) |
| Member ID | P2 |
| Task prefix | `GHA-` |
| Responsibility | Rental Management |
| Assigned pages | 11–15, 43, 47 (**7 pages**) |
| Tasks | 10 (GHA-01 … GHA-10) |
| Owned MockAPI projects | Rental API (`rentals`) |
| Owned resources | `rentals` |

**Owned features (PDF):** Rental duration and daily or weekly price, deposit and delivery calculation; validating quantity and dates and preventing overlapping rentals; accepting and rejecting requests and tracking delivery and early return; availability calendar for equipment, services and venues.

**Expected final deliverables:** Complete rental flow from details to return; company rental management and availability calendar; the Rental API with the shared `rentals` service and documented pricing/availability rules.

## B. Required Reading

Read in this order before any task (full order and rules in [`docs/ai-workflow.md`](../docs/ai-workflow.md)):

1. [`AGENTS.md`](../AGENTS.md) — team rules, stack, Firebase decisions, design rules (`CLAUDE.md` loads it for Claude Code).
2. [`tasks/README.md`](README.md) — task index, statuses and dependencies.
3. This file — your overview and the selected task.
4. [`docs/shared-contracts.md`](../docs/shared-contracts.md) — IDs, statuses, formats, open decisions.
5. [`docs/mockapi-resources.md`](../docs/mockapi-resources.md) — fields, proposed types, endpoints.
6. [`docs/page-registry.md`](../docs/page-registry.md) and [`docs/team-ownership.md`](../docs/team-ownership.md) — routes, components and boundaries.
7. Before UI work: [`design-system/USAGE.md`](../design-system/USAGE.md), [`design-system/DESIGN.md`](../design-system/DESIGN.md), [`design-system/tokens.css`](../design-system/tokens.css), [`design-system/components.html`](../design-system/components.html), [`design-system/components.manifest.json`](../design-system/components.manifest.json).
8. The brief requirement for each page (quoted in the page tasks below; source: `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx`, section 7) and brief section 5 "Equipment Sale and Rental Mechanism".
9. Folder notes: [`src/app/services/README.md`](../src/app/services/README.md), [`src/app/models/README.md`](../src/app/models/README.md), [`src/app/shared/README.md`](../src/app/shared/README.md).

Brief notes that apply to all pages: "Note : add reports about every thing in the website  from (Company / Service providers /Admin)" "Note : Validation on every thing (date , email, quantity )"

## C. Assigned Pages

"Placeholder" means the scaffold page has not been replaced yet. Progress is tracked by the task status, not by this column.

| # | Page | Route | Component directory | User role | Task(s) | Implementation status |
|---:|---|---|---|---|---|---|
| 11 | Rental Details | `/rentals/details/:productId` | `src/app/pages/rentals/rental-details/` | Customer (signed in) | [GHA-03](#gha-03--rental-details-page) | Placeholder |
| 12 | Rental Checkout | `/rentals/checkout` | `src/app/pages/rentals/rental-checkout/` | Customer (signed in) | [GHA-04](#gha-04--rental-checkout-page) | Placeholder |
| 13 | Rental Confirmation | `/rentals/confirmation/:id` | `src/app/pages/rentals/rental-confirmation/` | Customer (signed in) | [GHA-05](#gha-05--rental-confirmation-page) | Placeholder |
| 14 | My Rentals | `/account/rentals` | `src/app/pages/rentals/my-rentals/` | Customer (signed in) | [GHA-06](#gha-06--my-rentals-page) | Placeholder |
| 15 | Rental Order Details | `/account/rentals/:id` | `src/app/pages/rentals/rental-order-details/` | Customer (signed in) | [GHA-07](#gha-07--rental-order-details-page) | Placeholder |
| 43 | Manage Rentals | `/company/rentals` | `src/app/pages/company/company-manage-rentals/` | Company / Service provider | [GHA-08](#gha-08--manage-rentals-page-company) | Placeholder |
| 47 | Availability Calendar | `/company/availability` | `src/app/pages/company/company-availability-calendar/` | Company / Service provider | [GHA-09](#gha-09--availability-calendar-page-company) | Placeholder |

## D. Owned MockAPI Resources

You create this project on mockapi.io (no live project exists yet; never invent URLs). Field names are approved; types are proposals to confirm with the team.

### `rentals` — Rental API

| Item | Value |
|---|---|
| Project | Rental API |
| Base URL key | `environment.api.rentals` |
| Endpoints | `{api.rentals}/rentals`, `{api.rentals}/rentals/:id` |
| Purpose | Equipment rental transactions from request to return. |
| Relationships | `productId` → `products`; `companyId` → `companies`; `customerId` → Firebase uid; `eventId` → `events`. |
| Expected CRUD | Create: Rental Checkout (12). Read: 13, 14, 15, 43, 47 (Ghaith), 44 (Ahmad), 28 (Abdallah), 38, 41, 49 (Amani), 51, 57, 59 (Ruaa). Update status/dates: Manage Rentals (43). Delete: none (cancel through status). |
| Validation | Dates valid, end after start, not in the past; quantity ≤ available quantity for the whole period (no overlap beyond stock); totals non-negative. |
| Notes | Proposed statuses: `pending`, `approved`, `rejected`, `delivered`, `returned`, `returnedEarly`, `cancelled`. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `customerId` | string — Firebase uid |
| `companyId` | string — `companies` MockAPI id |
| `productId` | string — `products` MockAPI id |
| `quantity` | number — integer ≥ 1 |
| `startDate` | string — date (format proposed: `YYYY-MM-DD`) |
| `endDate` | string — date (format proposed: `YYYY-MM-DD`) |
| `totalPrice` | number — JOD |
| `deposit` | number — JOD |
| `deliveryDate` | string — date (format proposed: `YYYY-MM-DD`) |
| `returnDate` | string — date (format proposed: `YYYY-MM-DD`) |
| `status` | string — proposed rental status |
| `eventId` | string — `events` MockAPI id, optional |

## E. External Dependencies

Reuse these through their owners' services and endpoints. **Never create a duplicate resource, a local copy, or an alternative contract.** While waiting, build against the documented fields with temporary in-component samples and delete them when integrating.

| Resource / feature | Responsible member | Purpose | Expected data contract | Environment configuration | Timing |
|---|---|---|---|---|---|
| `products` | P4 Saif | Rental prices, quantity, rental terms | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`products`) | `environment.api.products` | Prerequisite for GHA-02/GHA-03 |
| `orders` | P1 Ahmad | Stock rule alignment / payment decision | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`orders`) | `environment.api.commerce` | Integrate later |
| `bookings` | P3 Abdallah | Booked dates for the calendar | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`bookings`) | `environment.api.events` | Integrate later (GHA-09) |
| `users` | P3 Abdallah | Customer profile and addresses | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`users`) | `environment.api.auth` | Integrate later (GHA-04) |
| `companies` | P6 Amani | Company details on rental pages | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`companies`) | `environment.api.companies` | Integrate later |
| `services` | P5 Lujain | Catalog for the calendar | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`services`) | `environment.api.services` | Integrate later (GHA-09) |
| `venues` | P5 Lujain | Catalog for the calendar | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`venues`) | `environment.api.venuesCatering` | Integrate later (GHA-09) |
| `catering` | P5 Lujain | Catalog for the calendar | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`catering`) | `environment.api.venuesCatering` | Integrate later (GHA-09) |
| Authentication service (current Firebase uid, guards) | P3 Abdallah | Identify customer/company | [shared-contracts.md](../docs/shared-contracts.md) (Firebase section) | Firebase (`firebase/web-config.json`) via Abdallah's service | Integrate later |

**Cross-member handoffs:**

- **Saif (P4):** Product Details (07) links to your `/rentals/details/:productId`. `products` holds `dailyRentalPrice`, `weeklyRentalPrice`, `rentalTerms`, `quantity` and `availability`.
- **Ahmad (P1):** Inventory Management (44) must count approved rentals; agree how rental items in the cart reach your Rental Checkout (12) and whether rental payment uses his Payment page (32).
- **Abdallah (P3):** the Availability Calendar (47) reads his `bookings`; `rentals.eventId` links a rental to one of his `events`; `customerId` is the Firebase uid.
- **Lujain (P5):** the Availability Calendar (47) reads her `services`, `venues` and `catering` (`availableDates`).
- **Amani (P6):** Dashboard Home (41), Financial Reports (49) and My Profile (38) read your `rentals`.
- **Ruaa (P7):** pages 51, 57 and 59 read your `rentals`.

## F. Detailed Development Tasks

| ID | Title | Pages |
|---|---|---|
| [GHA-01](#gha-01--rental-api-project-model-and-data-access) | Rental API project, model and data access | 11, 12, 13, 14, 15, 43, 47 (supporting) |
| [GHA-02](#gha-02--rental-pricing-and-availability-rules) | Rental pricing and availability rules | 11, 12, 43, 47 (supporting) |
| [GHA-03](#gha-03--rental-details-page) | Rental Details page | 11 |
| [GHA-04](#gha-04--rental-checkout-page) | Rental Checkout page | 12 |
| [GHA-05](#gha-05--rental-confirmation-page) | Rental Confirmation page | 13 |
| [GHA-06](#gha-06--my-rentals-page) | My Rentals page | 14 |
| [GHA-07](#gha-07--rental-order-details-page) | Rental Order Details page | 15 |
| [GHA-08](#gha-08--manage-rentals-page-company) | Manage Rentals page (company) | 43 |
| [GHA-09](#gha-09--availability-calendar-page-company) | Availability Calendar page (company) | 47 |
| [GHA-10](#gha-10--rental-flow-integration-check) | Rental flow integration check | 11, 12, 13, 14, 15, 43, 47 (supporting) |

## GHA-01 — Rental API project, model and data access

**Owner:** Ghaith (P2)
**Status:** REVIEW
**Project Brief Page(s):** 11 Rental Details, 12 Rental Checkout, 13 Rental Confirmation, 14 My Rentals, 15 Rental Order Details, 43 Manage Rentals, 47 Availability Calendar (supporting task)

### Objective

Create the Rental MockAPI project (`rentals`) and the shared data access for it.

### Prerequisites

- Team confirmation of rental status values and the date format.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ghaith.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- `src/app/models/rental.ts` (new)
- `src/app/services/rentals-api.ts` (reads `environment.api.rentals`) (new)
- `src/environments/environment.ts` (your `rentals` key only)
- `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- `AGENTS.md` (base URL table row)

### Functional Requirements

- Create the Rental project with `rentals` and the documented fields.
- Expose operations needed by pages 11–15, 43, 47 and by Ahmad (44), Abdallah (28), Amani (38, 41, 49) and Ruaa (51, 57, 59).
- Support filtering by `customerId`, `companyId` and `productId`.
- Add clearly fake development data.

### Required UI Elements

- None (data layer only).

### MockAPI / Firebase Requirements

- Rental API → `rentals` via `environment.api.rentals`.

### Dependencies on Other Members

- Abdallah — uid contract; Saif — `products` ids; Amani — `companies` ids.

### Validation Rules

- Dates in the agreed format; status limited to agreed values.

### Edge Cases

- Unconfigured base URL; 404 for unknown ids.

### Acceptance Criteria

- [x] Project and resource exist with documented fields.
- [x] URL shared via environment.ts and AGENTS.md.
- [x] Model matches documented field names.
- [x] `npm run build` succeeds.

### Integration Requirements

- Announce the service to Ahmad, Abdallah, Amani and Ruaa.

### Files to Create or Modify

- Create: `src/app/models/rental.ts`
- Create: `src/app/services/rentals-api.ts` (reads `environment.api.rentals`)
- Modify: `src/environments/environment.ts` (your `rentals` key only)
- Modify: `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- Modify: `AGENTS.md` (base URL table row)
- Modify: `tasks/ghaith.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## GHA-02 — Rental pricing and availability rules

**Owner:** Ghaith (P2)
**Status:** REVIEW
**Project Brief Page(s):** 11 Rental Details, 12 Rental Checkout, 43 Manage Rentals, 47 Availability Calendar (supporting task)

### Objective

Define and implement the rental calculation and overlap-check logic used by your pages.

### Prerequisites

- GHA-01.
- Team decision on daily vs weekly pricing, delivery fees, deposit and early-return rules (brief §5 note).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ghaith.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- A rental rules helper/service in `src/app/services/` (name agreed with the team) (new)

### Functional Requirements

- Calculate duration in days from start/end dates.
- Calculate rental cost from daily/weekly prices, duration and quantity (brief example: 10 × 2 JOD × 3 days = 60 JOD), plus delivery fee and deposit.
- Check that the requested quantity is available for every day of the period given existing approved/active rentals.
- Document the early-return rule once agreed.

### Required UI Elements

- None (logic used by pages).

### MockAPI / Firebase Requirements

- Read `rentals` and `products` (`quantity`, `dailyRentalPrice`, `weeklyRentalPrice`).

### Dependencies on Other Members

- Saif — rental prices and quantity in `products` (prerequisite).
- Ahmad — agreed stock rule (AHM-08).

### Validation Rules

- End date after start date; start not in the past; quantity positive integer.

### Edge Cases

- Same-day rental; periods crossing a week boundary; overlapping partial periods; product without rental prices.

### Rules (decided by Ghaith, 2026-12-08; code: `src/app/services/rental-rules.ts`)

1. **Days are inclusive:** Dec 20 → Dec 22 = 3 days; start = end is 1 day.
2. **Weekly price:** full weeks × `weeklyRentalPrice` + leftover days × `dailyRentalPrice` (daily only when there is no weekly price). Example: 10 days at 2 JOD/day and 10 JOD/week = 16 JOD per unit.
3. **Fees:** flat delivery fee 5 JOD per rental; refundable deposit 20% of the rental cost. `rentals.totalPrice` = rental cost + delivery fee; `rentals.deposit` is stored separately. Brief example: 60 + 5 = 65, deposit 12, paid up front 77 JOD.
4. **Early return:** status `returnedEarly`, `returnDate` saved; `totalPrice` is recalculated for the days used (start → return date, inclusive) + delivery fee; the deposit is unchanged.
5. **Stock (needs Ahmad's agreement, AHM-08):** only `approved` and `delivered` rentals hold stock, for every day from `startDate` to `endDate`. `pending` requests don't hold stock; availability is re-checked when the company approves. Units free on a day = `products.quantity` − held units that day.
6. Amounts are rounded to 3 decimals (fils).

### Acceptance Criteria

- [x] Brief example produces 60 JOD before fees.
- [x] Overlapping requests beyond stock are rejected.
- [ ] Rules are documented in your task notes and agreed with Ahmad. (Documented above; Ahmad's agreement on rule 5 pending.)
- [x] `npm run build` succeeds.

### Integration Requirements

- Ahmad's inventory counts must use the same rule.

### Files to Create or Modify

- Create: A rental rules helper/service in `src/app/services/` (name agreed with the team)
- Modify: `tasks/ghaith.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## GHA-03 — Rental Details page

**Owner:** Ghaith (P2)
**Status:** REVIEW
**Project Brief Page(s):** 11 Rental Details

### Objective

Let a customer choose rental dates and quantity for a product.

> **Brief, page 11 — Rental Details:** Product name, company, rental price, start and end dates, number of days, quantity, cost, delivery fees, security deposit (if any), and rental terms.

### Prerequisites

- GHA-02.
- Saif's Product Details (07) rent link.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ghaith.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/rentals/rental-details/` — `rental-details.ts`, `rental-details.html`, `rental-details.css` (route `/rentals/details/:productId`)

### Functional Requirements

- Load the product from the `productId` route parameter.
- Select start/end dates and quantity.
- Validate availability for the period.
- Show duration, rental cost, delivery fee, deposit and rental terms.
- Continue to Rental Checkout (12).

### Required UI Elements

- Booking/rental side card (date range, quantity, live total, primary pill button) — sticky on desktop (AGENTS.md).
- Product summary and rental terms.
- Unavailable-dates message.

### MockAPI / Firebase Requirements

- Read `products`, `rentals`.

### Dependencies on Other Members

- Saif — `products`; Abdallah — signed-in user.

### Validation Rules

- Dates, quantity and availability as in GHA-02, with the design-system error state.

### Edge Cases

- Product not for rent (offer type sale only).
- Unknown product id.
- Quantity above stock.

### Acceptance Criteria

- [x] Totals update live and match GHA-02.
- [x] Invalid input blocks continuation.
- [x] Valid input opens Rental Checkout with the selection.
- [x] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [x] Loading, empty and error states are handled.
- [x] Layout is responsive and uses design-system tokens only.
- [x] `npm run build` succeeds.

> **Review note (2026-12-08):** the product comes from temporary in-page sample data until Saif's `products` service is published; rentals are read live from MockAPI. The signed-in guard waits for Abdallah's auth guard. Component CSS is 5.1 kB, above the 4 kB `anyComponentStyle` budget (warning only), because the page defines its own button and field styles until shared ones exist.

### Integration Requirements

- Entry point from Saif's Product Details (07).

### Files to Create or Modify

- Modify: `src/app/pages/rentals/rental-details/rental-details.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ghaith.md` — this task's **Status** line only

### Completion Checklist

- [x] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [x] Only this task's scope was implemented; no other member's files or contracts changed.
- [x] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [x] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## GHA-04 — Rental Checkout page

**Owner:** Ghaith (P2)
**Status:** REVIEW
**Project Brief Page(s):** 12 Rental Checkout

### Objective

Review and confirm a rental request.

> **Brief, page 12 — Rental Checkout:** Review equipment, quantities, duration, prices, extra fees, total cost, customer details, and delivery address, and confirm the order.

### Prerequisites

- GHA-03.
- Decision on whether rental payment uses Ahmad's Payment page (32).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ghaith.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/rentals/rental-checkout/` — `rental-checkout.ts`, `rental-checkout.html`, `rental-checkout.css` (route `/rentals/checkout`)

### Functional Requirements

- Show equipment, quantity, duration, prices, fees and total.
- Show customer details and delivery address from the user profile.
- Re-validate availability, then create the `rentals` record with the agreed initial status.
- Open Rental Confirmation (13).

### Required UI Elements

- Summary, customer/address blocks, cost breakdown, primary pill "Confirm rental".

### MockAPI / Firebase Requirements

- Create `rentals`; read `users` (addresses), `products`, `companies`.

### Dependencies on Other Members

- Abdallah — `users`; Amani — addresses (39); Ahmad — payment decision.

### Validation Rules

- Required address; availability re-check; no real payment data.

### Edge Cases

- Stock taken by another customer between steps.
- Double submission.

### Acceptance Criteria

- [ ] Exactly one rental record is created with correct values.
- [ ] Availability conflicts are reported clearly.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- If the cart route is chosen for rentals, coordinate the hand-off with Ahmad.

### Files to Create or Modify

- Modify: `src/app/pages/rentals/rental-checkout/rental-checkout.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ghaith.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## GHA-05 — Rental Confirmation page

**Owner:** Ghaith (P2)
**Status:** REVIEW
**Project Brief Page(s):** 13 Rental Confirmation

### Objective

Confirm a submitted rental.

> **Brief, page 13 — Rental Confirmation:** Rental order number, company, equipment, rental period, cost, and order status.

### Prerequisites

- GHA-04.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ghaith.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/rentals/rental-confirmation/` — `rental-confirmation.ts`, `rental-confirmation.html`, `rental-confirmation.css` (route `/rentals/confirmation/:id`)

### Functional Requirements

- Load the rental by route `id`.
- Show rental number, company, equipment, period, cost and status.
- Link to My Rentals (14).

### Required UI Elements

- Confirmation heading, details, status badge.

### MockAPI / Firebase Requirements

- Read `rentals`, `products`, `companies`.

### Dependencies on Other Members

- Saif, Amani.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Unknown id.

### Acceptance Criteria

- [ ] Correct rental details shown; not-found state for invalid ids.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/rentals/rental-confirmation/rental-confirmation.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ghaith.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## GHA-06 — My Rentals page

**Owner:** Ghaith (P2)
**Status:** REVIEW
**Project Brief Page(s):** 14 My Rentals

### Objective

List the customer's rentals.

> **Brief, page 14 — My Rentals:** All rental transactions, pickup and return dates, order and return status, and past rental history.

### Prerequisites

- GHA-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ghaith.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/rentals/my-rentals/` — `my-rentals.ts`, `my-rentals.html`, `my-rentals.css` (route `/account/rentals`)

### Functional Requirements

- List rentals by `customerId`.
- Show delivery/pickup and return dates, rental status and return status.
- Separate current and past rentals.
- Link to Rental Order Details (15).

### Required UI Elements

- List/table with status badges, tabs or filter for current/past, empty state.

### MockAPI / Firebase Requirements

- Read `rentals`, `products`.

### Dependencies on Other Members

- Abdallah — uid.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- No rentals.
- Overdue return.

### Acceptance Criteria

- [ ] Only the customer's rentals appear with correct statuses.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Amani's My Profile (38) may link here.

### Files to Create or Modify

- Modify: `src/app/pages/rentals/my-rentals/my-rentals.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ghaith.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## GHA-07 — Rental Order Details page

**Owner:** Ghaith (P2)
**Status:** REVIEW
**Project Brief Page(s):** 15 Rental Order Details

### Objective

Show full details of one rental.

> **Brief, page 15 — Rental Order Details:** Company details, equipment, time period, payment, delivery, and return information.

### Prerequisites

- GHA-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ghaith.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/rentals/rental-order-details/` — `rental-order-details.ts`, `rental-order-details.html`, `rental-order-details.css` (route `/account/rentals/:id`)

### Functional Requirements

- Company details and equipment.
- Period, payment, delivery and return information.
- Current status.

### Required UI Elements

- Detail sections and status badge.

### MockAPI / Firebase Requirements

- Read `rentals`, `products`, `companies`.

### Dependencies on Other Members

- Saif, Amani.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Unknown id; returned early.

### Acceptance Criteria

- [ ] All required details shown correctly.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/rentals/rental-order-details/rental-order-details.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ghaith.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## GHA-08 — Manage Rentals page (company)

**Owner:** Ghaith (P2)
**Status:** REVIEW
**Project Brief Page(s):** 43 Manage Rentals

### Objective

Let a company process rental requests through to return.

> **Brief, page 43 — Manage Rentals:** View rental requests, accept or reject them, track duration, delivery, and return, and update equipment status.

### Prerequisites

- GHA-01, GHA-02.
- Ahmad's inventory rule (AHM-08).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ghaith.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/company/company-manage-rentals/` — `company-manage-rentals.ts`, `company-manage-rentals.html`, `company-manage-rentals.css` (route `/company/rentals`)

### Functional Requirements

- List rental requests for the company (`companyId`).
- Approve or reject requests (re-checking availability).
- Track delivery and return, including early return; update status and dates.
- Update equipment status as agreed.

### Required UI Elements

- Dense table with filters by status, action buttons, status badges, detail view.

### MockAPI / Firebase Requirements

- Read/update `rentals`; read `products`, `users`.

### Dependencies on Other Members

- Saif — `products`; Abdallah — `users`; Ahmad — stock rule.

### Validation Rules

- Only agreed statuses; return date not before start date.

### Edge Cases

- Approving when stock is no longer available.
- Early return.
- Customer cancels.

### Acceptance Criteria

- [ ] Status changes persist and appear on the customer's pages.
- [ ] Over-allocation is prevented.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Ruaa (57) monitors the same records; Ahmad (44) reflects rented counts.

### Files to Create or Modify

- Modify: `src/app/pages/company/company-manage-rentals/company-manage-rentals.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ghaith.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## GHA-09 — Availability Calendar page (company)

**Owner:** Ghaith (P2)
**Status:** REVIEW
**Project Brief Page(s):** 47 Availability Calendar

### Objective

Show booked and available dates for equipment, services and venues.

> **Brief, page 47 — Availability Calendar:** View booked and available dates for equipment, services, and venues.

### Prerequisites

- GHA-01.
- Abdallah's `bookings` (ABD-07) and Lujain's catalog (LUJ-01).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ghaith.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/company/company-availability-calendar/` — `company-availability-calendar.ts`, `company-availability-calendar.html`, `company-availability-calendar.css` (route `/company/availability`)

### Functional Requirements

- Calendar view per item for the company.
- Booked dates from `rentals` and `bookings`; available dates from products, `services.availableDates` and `venues.availableDates`.

### Required UI Elements

- Month calendar or timeline, item selector, legend (booked/available).

### MockAPI / Firebase Requirements

- Read `rentals`, `bookings`, `products`, `services`, `venues`, `catering`.

### Dependencies on Other Members

- Abdallah — `bookings` (can integrate later; start with rentals).
- Lujain — catalog availability (later).

### Validation Rules

- Date format consistent with the agreed contract.

### Edge Cases

- Item with no availability data.
- Overlapping bookings shown together.

### Acceptance Criteria

- [ ] Booked dates match rentals and bookings.
- [ ] Only the company's items appear.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- No new resource — read-only aggregation.

### Files to Create or Modify

- Modify: `src/app/pages/company/company-availability-calendar/company-availability-calendar.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ghaith.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## GHA-10 — Rental flow integration check

**Owner:** Ghaith (P2)
**Status:** BLOCKED — Ghaith's part passed end to end on 2026-12-08 (request → approve → deliver → early return → customer pages and calendar). The rental pages now read Saif's live Products API and use the signed-in customer's Firebase uid from Abdallah's AuthService (both merged locally, not yet in main); the calendar also reads Lujain's services, venues and catering and Abdallah's `booking-events` (checked with the demo provider's dates; no live booking for a demo item, so the booked overlay is untested). Company names, contact details and the signed-in company now come from Amani's `companies` (`userId` = Firebase uid), but Saif's products and the rentals still use `test-company-*` ids and the demo companies have placeholder uids, so names show as "Company <id>" and the company pages say no company profile is linked until the ids line up. The temporary stand-in data was removed. Rental Checkout can link a rental to one of the customer's events (`eventId`), and `RentalsApi.listByEvent` is ready for Abdallah's Event Details; existing rentals have no `eventId` (not run signed in). Ahmad's inventory (AHM-08) exists on his branch, not merged here (read, not run: it treats returned and returnedEarly as closed). Still waiting for Ruaa's monitoring page (57). Open: test company ids differ (test-company-1, eventory-demo-provider, demo-abd07-provider, Amani's 1–5), and bookings live at `/auth/booking-events`, not `{events}/bookings` as documented.
**Project Brief Page(s):** 11 Rental Details, 12 Rental Checkout, 13 Rental Confirmation, 14 My Rentals, 15 Rental Order Details, 43 Manage Rentals, 47 Availability Calendar (supporting task)

### Objective

Verify the rental cycle end to end.

### Prerequisites

- GHA-03 to GHA-09; Saif SAI-02/SAI-04; Ahmad AHM-08.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ghaith.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- See "Files to Create or Modify".

### Functional Requirements

- Walk the flow: Saif adds/browses equipment → Ghaith rental, availability and return → Ahmad inventory → Ruaa monitors.
- Record and resolve contract mismatches with owners.

### Required UI Elements

- None new.

### MockAPI / Firebase Requirements

- Shared resources only.

### Dependencies on Other Members

- Saif, Ahmad, Ruaa.

### Validation Rules

- GHA-02 rules hold end to end.

### Edge Cases

- Early return releases stock in inventory.

### Acceptance Criteria

- [ ] A test rental passes through every step using shared endpoints only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Test data only.

### Files to Create or Modify

- Modify: `tasks/ghaith.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

## G. Development Order

1. **Start now:** GHA-01, then GHA-02 (agree fee/deposit/early-return rules first).
2. GHA-03 → GHA-04 → GHA-05 → GHA-06 → GHA-07 (customer flow).
3. GHA-08 after GHA-02 and Ahmad's stock rule; GHA-09 after Abdallah's bookings (ABD-07) and Lujain's catalog (LUJ-01) — start with rentals only.
4. **Last:** GHA-10.

You can start without waiting for others: build against the documented contracts and integrate when the owner's service is published. Mark a task `BLOCKED` only when it truly cannot progress.

## H. Final Completion Checklist

- [ ] All 7 assigned pages implemented and placeholders removed.
- [ ] All required functionality in tasks GHA-01 … GHA-10 completed.
- [ ] Shared APIs used correctly through the owners' services; no duplicate resources; no hard-coded MockAPI URLs.
- [ ] Email, date and quantity validation (and the other task validation rules) implemented with the design-system error state.
- [ ] Design system followed: tokens only, pill buttons, card/input radii, logical CSS properties (RTL-ready).
- [ ] Responsive layout (desktop, tablet, mobile).
- [ ] Loading, empty and error states on every page.
- [ ] Correct user permissions with Abdallah's guards where applicable.
- [ ] Integration with teammates verified (GHA-10).
- [ ] `npm run build` succeeds (and tests, if added).
- [ ] No unrelated files modified; other members' work preserved.
- [ ] Every task's status is correct in this file.
