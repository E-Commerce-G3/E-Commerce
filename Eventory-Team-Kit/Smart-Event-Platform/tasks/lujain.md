# Lujain (P5) — Services, Venues & Catering

> **Authoritative task file for Lujain.** Task status is tracked **only** in the `**Status:**` line of each task below. Workflow: [`docs/ai-workflow.md`](../docs/ai-workflow.md) · Prompt: [`docs/ai-task-prompt.md`](../docs/ai-task-prompt.md) · Index: [`tasks/README.md`](README.md)

## A. Member Overview

| Item | Value |
|---|---|
| Member | Lujain (the team allocation lists first names) |
| Member ID | P5 |
| Task prefix | `LUJ-` |
| Responsibility | Services, Venues & Catering |
| Assigned pages | 16, 17, 20, 21, 23, 24, 45 (**7 pages**) |
| Tasks | 9 (LUJ-01 … LUJ-09) |
| Owned MockAPI projects | Services API (`services`); Venues & Catering API (`venuesCatering`) |
| Owned resources | `services`, `packages`, `venues`, `catering` |

**Owned features (PDF):** Displaying and managing services, venues, catering and packages; adding and editing data, images, prices and dates; search, filtering and reviews; linking the booking buttons to Abdallah's pages.

**Expected final deliverables:** Listing and details pages for services, venues and catering; provider management of services, venues, catering and packages; the Services and Venues & Catering APIs with shared services.

## B. Required Reading

Read in this order before any task (full order and rules in [`docs/ai-workflow.md`](../docs/ai-workflow.md)):

1. [`AGENTS.md`](../AGENTS.md) — team rules, stack, Firebase decisions, design rules (`CLAUDE.md` loads it for Claude Code).
2. [`tasks/README.md`](README.md) — task index, statuses and dependencies.
3. This file — your overview and the selected task.
4. [`docs/shared-contracts.md`](../docs/shared-contracts.md) — IDs, statuses, formats, open decisions.
5. [`docs/mockapi-resources.md`](../docs/mockapi-resources.md) — fields, proposed types, endpoints.
6. [`docs/page-registry.md`](../docs/page-registry.md) and [`docs/team-ownership.md`](../docs/team-ownership.md) — routes, components and boundaries.
7. Before UI work: [`design-system/USAGE.md`](../design-system/USAGE.md), [`design-system/DESIGN.md`](../design-system/DESIGN.md), [`design-system/tokens.css`](../design-system/tokens.css), [`design-system/components.html`](../design-system/components.html), [`design-system/components.manifest.json`](../design-system/components.manifest.json).
8. The brief requirement for each page (quoted in the page tasks below; source: `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx`, section 7).
9. Folder notes: [`src/app/services/README.md`](../src/app/services/README.md), [`src/app/models/README.md`](../src/app/models/README.md), [`src/app/shared/README.md`](../src/app/shared/README.md).

Brief notes that apply to all pages: "Note : add reports about every thing in the website  from (Company / Service providers /Admin)" "Note : Validation on every thing (date , email, quantity )"

## C. Assigned Pages

"Placeholder" means the scaffold page has not been replaced yet. Progress is tracked by the task status, not by this column.

| # | Page | Route | Component directory | User role | Task(s) | Implementation status |
|---:|---|---|---|---|---|---|
| 16 | Services Listing | `/services` | `src/app/pages/services/services-listing/` | Visitor / Customer | [LUJ-03](#luj-03--services-listing-page) | Placeholder |
| 17 | Service Details | `/services/:id` | `src/app/pages/services/service-details/` | Visitor / Customer | [LUJ-04](#luj-04--service-details-page) | Placeholder |
| 20 | Venues Listing | `/venues` | `src/app/pages/venues/venues-listing/` | Visitor / Customer | [LUJ-05](#luj-05--venues-listing-page) | Placeholder |
| 21 | Venue Details | `/venues/:id` | `src/app/pages/venues/venue-details/` | Visitor / Customer | [LUJ-06](#luj-06--venue-details-page) | Placeholder |
| 23 | Catering Listing | `/catering` | `src/app/pages/catering/catering-listing/` | Visitor / Customer | [LUJ-07](#luj-07--catering-listing-page) | Placeholder |
| 24 | Catering Details | `/catering/:id` | `src/app/pages/catering/catering-details/` | Visitor / Customer | [LUJ-08](#luj-08--catering-details-page) | Placeholder |
| 45 | Manage Services | `/company/services` | `src/app/pages/company/company-manage-services/` | Company / Service provider | [LUJ-02](#luj-02--manage-services-page-provider) | Placeholder |

## D. Owned MockAPI Resources

You create these projects on mockapi.io (no live project exists yet; never invent URLs). Field names are approved; types are proposals to confirm with the team.

### `services` — Services API

| Item | Value |
|---|---|
| Project | Services API |
| Base URL key | `environment.api.services` |
| Endpoints | `{api.services}/services`, `{api.services}/services/:id` |
| Purpose | Event services offered by providers (planning, decoration, photography, sound, delivery, ...). |
| Relationships | `companyId` → `companies`; `categoryId` → `categories`; referenced by `bookings.itemId`, reviews, wishlists. |
| Expected CRUD | Create/Update/Delete: Manage Services (45). Read: 16, 17, 05, 10, 18, 47, 55. Admin manage: 55 (Ruaa). |
| Validation | Name required; price non-negative; available dates valid. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `companyId` | string — `companies` MockAPI id |
| `name` | string |
| `categoryId` | string — `categories` MockAPI id |
| `description` | string |
| `images` | array of strings — image URLs |
| `price` | number — JOD |
| `location` | string/array — TBD (team decision) |
| `availableDates` | array of dates — TBD (team decision) |

### `packages` — Services API

| Item | Value |
|---|---|
| Project | Services API |
| Base URL key | `environment.api.services` |
| Endpoints | `{api.services}/packages`, `{api.services}/packages/:id` |
| Purpose | Bundles of services/items sold at one price. |
| Relationships | `companyId` → `companies`; referenced by `bookings.packageId`. |
| Expected CRUD | Create/Update/Delete: Manage Services (45). Read: 17, 24, 05, 18, 25. |
| Validation | Name required; price non-negative; at least one item. |
| Notes | Shape of `items` is a team decision. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `companyId` | string — `companies` MockAPI id |
| `name` | string |
| `description` | string |
| `items` | array — TBD (team decision) |
| `price` | number — JOD |

### `venues` — Venues & Catering API

| Item | Value |
|---|---|
| Project | Venues & Catering API |
| Base URL key | `environment.api.venuesCatering` |
| Endpoints | `{api.venuesCatering}/venues`, `{api.venuesCatering}/venues/:id` |
| Purpose | Halls and spaces available for booking. |
| Relationships | `companyId` → `companies`; referenced by `bookings.itemId`. |
| Expected CRUD | Create/Update/Delete: Manage Services (45). Read: 20, 21, 05, 10, 22, 47, 55. |
| Validation | Capacity positive integer; price non-negative; dates valid. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `companyId` | string — `companies` MockAPI id |
| `name` | string |
| `location` | string/object — TBD (team decision) |
| `capacity` | number — integer ≥ 1 |
| `amenities` | array of strings (proposed) |
| `price` | number — JOD |
| `images` | array of strings — image URLs |
| `availableDates` | array of dates — TBD (team decision) |
| `terms` | string |

### `catering` — Venues & Catering API

| Item | Value |
|---|---|
| Project | Venues & Catering API |
| Base URL key | `environment.api.venuesCatering` |
| Endpoints | `{api.venuesCatering}/catering`, `{api.venuesCatering}/catering/:id` |
| Purpose | Food and hospitality offers. |
| Relationships | `companyId` → `companies`; referenced by `bookings.itemId`. |
| Expected CRUD | Create/Update/Delete: Manage Services (45). Read: 23, 24, 05, 10, 25, 47, 55. |
| Validation | Price per person non-negative; minimum order positive integer. |
| Notes | Shape of `menu` is a team decision. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `companyId` | string — `companies` MockAPI id |
| `name` | string |
| `menu` | array/object — TBD (team decision) |
| `pricePerPerson` | number — JOD |
| `minimumOrder` | number — integer (guests) — unit to confirm |
| `images` | array of strings — image URLs |
| `availableDates` | array of dates — TBD (team decision) |

## E. External Dependencies

Reuse these through their owners' services and endpoints. **Never create a duplicate resource, a local copy, or an alternative contract.** While waiting, build against the documented fields with temporary in-component samples and delete them when integrating.

| Resource / feature | Responsible member | Purpose | Expected data contract | Environment configuration | Timing |
|---|---|---|---|---|---|
| `companies` | P6 Amani | Provider details and filtering | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`companies`) | `environment.api.companies` | Integrate later (use a test company id) |
| `categories` | P7 Ruaa | Service categories | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`categories`) | `environment.api.admin` | Prerequisite for real categories (RUA-01) |
| `reviews` | P4 Saif | Ratings on details pages | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`reviews`) | `environment.api.products` | Integrate later (SAI-01) |
| `wishlists` | P4 Saif | Save buttons | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`wishlists`) | `environment.api.engagement` | Integrate later (SAI-01) |
| `bookings` | P3 Abdallah | Book buttons lead to Abdallah's pages; booked dates | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`bookings`) | `environment.api.events` | Integrate later (routes already exist) |
| Authentication service (current Firebase uid, guards) | P3 Abdallah | Provider identity for Manage Services | [shared-contracts.md](../docs/shared-contracts.md) (Firebase section) | Firebase (`firebase/web-config.json`) via Abdallah's service | Integrate later |

**Cross-member handoffs:**

- **Abdallah (P3):** your Book buttons link to his `/services/:id/book`, `/venues/:id/book` and `/catering/:id/book`. He reads your catalog to validate bookings.
- **Saif (P4):** use his `reviews` and `wishlists` resources for ratings and saved items; agree `targetType` / `itemType` values.
- **Ruaa (P7):** her `categories` classify your services; Admin Manage Services & Venues (55) uses your resources directly.
- **Ghaith (P2):** the Availability Calendar (47) reads your `availableDates`.
- **Amani (P6):** her Company Profile (05) shows a company's services, packages, venues and catering by `companyId`.

## F. Detailed Development Tasks

| ID | Title | Pages |
|---|---|---|
| [LUJ-01](#luj-01--services-and-venues--catering-api-projects-models-and-data-access) | Services and Venues & Catering API projects, models and data access | 16, 17, 20, 21, 23, 24, 45 (supporting) |
| [LUJ-02](#luj-02--manage-services-page-provider) | Manage Services page (provider) | 45 |
| [LUJ-03](#luj-03--services-listing-page) | Services Listing page | 16 |
| [LUJ-04](#luj-04--service-details-page) | Service Details page | 17 |
| [LUJ-05](#luj-05--venues-listing-page) | Venues Listing page | 20 |
| [LUJ-06](#luj-06--venue-details-page) | Venue Details page | 21 |
| [LUJ-07](#luj-07--catering-listing-page) | Catering Listing page | 23 |
| [LUJ-08](#luj-08--catering-details-page) | Catering Details page | 24 |
| [LUJ-09](#luj-09--booking-flow-integration-check) | Booking flow integration check | 17, 21, 24, 45 (supporting) |

## LUJ-01 — Services and Venues & Catering API projects, models and data access

**Owner:** Lujain (P5)
**Status:** BLOCKED
**Blocked by:** All four API resources are live, seeded and linked locally. Nested field formats still need team confirmation.
**Project Brief Page(s):** 16 Services Listing, 17 Service Details, 20 Venues Listing, 21 Venue Details, 23 Catering Listing, 24 Catering Details, 45 Manage Services (supporting task)

### Objective

Create the Services (`services`, `packages`) and Venues & Catering (`venues`, `catering`) MockAPI projects and shared data access.

### Prerequisites

- Agreed shapes for `packages.items`, `catering.menu`, `availableDates`, `location`.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/lujain.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- `src/app/models/service.ts`, `package.ts`, `venue.ts`, `catering.ts` (new)
- `src/app/services/services-api.ts`, `packages-api.ts`, `venues-api.ts`, `catering-api.ts` (new)
- `src/environments/environment.ts` (`services` and `venuesCatering` keys only)
- `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- `AGENTS.md` (two base URL rows)

### Functional Requirements

- Create both projects with the documented resources and fields.
- Support filtering by company, category, location, capacity and dates.
- Seed clearly fake development data.

### Required UI Elements

- None.

### MockAPI / Firebase Requirements

- `environment.api.services` → `services`, `packages`; `environment.api.venuesCatering` → `venues`, `catering`.

### Dependencies on Other Members

- Amani — company ids; Ruaa — categories.

### Validation Rules

- Prices non-negative; capacity and minimum order positive integers.

### Edge Cases

- Unconfigured URLs; unknown ids.

### Acceptance Criteria

- [ ] Four resources exist with documented fields; URLs shared.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Step 4 of the API creation order. Abdallah, Ghaith, Saif, Amani and Ruaa read these.

### Files to Create or Modify

- Create: `src/app/models/service.ts`, `package.ts`, `venue.ts`, `catering.ts`
- Create: `src/app/services/services-api.ts`, `packages-api.ts`, `venues-api.ts`, `catering-api.ts`
- Modify: `src/environments/environment.ts` (`services` and `venuesCatering` keys only)
- Modify: `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- Modify: `AGENTS.md` (two base URL rows)
- Modify: `tasks/lujain.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## LUJ-02 — Manage Services page (provider)

**Owner:** Lujain (P5)
**Status:** BLOCKED
**Blocked by:** Provider authentication, company identity and shared catalog APIs are pending. Local demo CRUD is implemented.
**Project Brief Page(s):** 45 Manage Services

### Objective

Let providers manage services, venues, catering and packages.

> **Brief, page 45 — Manage Services:** Add and edit services, and set prices, packages, and available dates.

### Prerequisites

- LUJ-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/lujain.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/company/company-manage-services/` — `company-manage-services.ts`, `company-manage-services.html`, `company-manage-services.css` (route `/company/services`)

### Functional Requirements

- Add/edit/delete services, venues, catering offers and packages.
- Set prices, images, packages, capacity, menu and available dates.

### Required UI Elements

- Tabs per type, dense tables, create/edit forms with error states.

### MockAPI / Firebase Requirements

- CRUD on all four resources; read `categories`, `companies`.

### Dependencies on Other Members

- Ruaa — `categories`; Amani — company id.

### Validation Rules

- Required names; non-negative prices; positive capacity/minimum order; valid dates.

### Edge Cases

- Deleting an item with pending bookings (warn; team rule).

### Acceptance Criteria

- [ ] Provider manages only own items; data appears on listings and Ruaa's page 55.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Abdallah's booking pages and Ghaith's calendar read this data.

### Files to Create or Modify

- Modify: `src/app/pages/company/company-manage-services/company-manage-services.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/lujain.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## LUJ-03 — Services Listing page

**Owner:** Lujain (P5)
**Status:** BLOCKED
**Blocked by:** Browsing, filtering and shared company, category and review reads are implemented. The category endpoint currently has no service categories, and the reviews endpoint has no review records.
**Project Brief Page(s):** 16 Services Listing

### Objective

Browse service offers.

> **Brief, page 16 — Services Listing:** Browse event planning, venue booking, catering, decoration and design, photography, sound and lighting, and delivery/setup services.

### Prerequisites

- LUJ-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/lujain.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/services/services-listing/` — `services-listing.ts`, `services-listing.html`, `services-listing.css` (route `/services`)

### Functional Requirements

- Browse categories (planning, decoration, photography, sound/lighting, delivery/setup, ...).
- Provider offers with price and rating.
- Search and filters.

### Required UI Elements

- Photography-led cards, category filter, empty/loading states.

### MockAPI / Firebase Requirements

- Read `services`, `categories`, `companies`, `reviews`.

### Dependencies on Other Members

- Ruaa, Amani, Saif (`reviews`).

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- No services in a category.

### Acceptance Criteria

- [ ] Filters work; cards link to Service Details.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/services/services-listing/services-listing.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/lujain.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## LUJ-04 — Service Details page

**Owner:** Lujain (P5)
**Status:** BLOCKED
**Blocked by:** Provider and review reads, local details and booking links are implemented. Wishlist and signed-in customer integration are pending.
**Project Brief Page(s):** 17 Service Details

### Objective

Show a service and link to booking.

> **Brief, page 17 — Service Details:** Service name, provider, description, photos, price, packages, service scope, locations, dates, reviews, and an order/book button.

### Prerequisites

- LUJ-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/lujain.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/services/service-details/` — `service-details.ts`, `service-details.html`, `service-details.css` (route `/services/:id`)

### Functional Requirements

- Name, provider, description, photos, price, packages, scope, locations, dates.
- Reviews (Saif's `reviews`) and add-to-wishlist (Saif's `wishlists`).
- Book button → `/services/:id/book` (Abdallah).

### Required UI Elements

- Gallery, info, packages list, reviews block, primary pill "Book".

### MockAPI / Firebase Requirements

- Read `services`, `packages`, `companies`; `reviews`, `wishlists` via Saif's services.

### Dependencies on Other Members

- Saif — `reviews`, `wishlists`; Abdallah — booking route (exists).

### Validation Rules

- Review rating range (agreed).

### Edge Cases

- Unknown id; no packages; no available dates.

### Acceptance Criteria

- [ ] All details shown; Book opens Abdallah's page with the right id.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Do not implement booking logic yourself.

### Files to Create or Modify

- Modify: `src/app/pages/services/service-details/service-details.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/lujain.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## LUJ-05 — Venues Listing page

**Owner:** Lujain (P5)
**Status:** BLOCKED
**Blocked by:** Browsing, filtering and shared company and review reads are implemented. Live review records are pending.
**Project Brief Page(s):** 20 Venues Listing

### Objective

Browse venues with filters.

> **Brief, page 20 — Venues Listing:** Browse venues with filters for location, price, capacity, event type, amenities, and available dates.

### Prerequisites

- LUJ-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/lujain.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/venues/venues-listing/` — `venues-listing.ts`, `venues-listing.html`, `venues-listing.css` (route `/venues`)

### Functional Requirements

- Filters: location, price, capacity, event type, amenities, available dates.

### Required UI Elements

- Venue cards with photo, capacity, price; filter panel.

### MockAPI / Firebase Requirements

- Read `venues`, `companies`, `reviews`.

### Dependencies on Other Members

- Amani, Saif.

### Validation Rules

- Capacity and price ranges valid.

### Edge Cases

- No venue matches.

### Acceptance Criteria

- [ ] Filters combine correctly; cards link to Venue Details.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/venues/venues-listing/venues-listing.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/lujain.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## LUJ-06 — Venue Details page

**Owner:** Lujain (P5)
**Status:** BLOCKED
**Blocked by:** Provider and review reads, local details and booking links are implemented. Wishlist and signed-in customer integration are pending.
**Project Brief Page(s):** 21 Venue Details

### Objective

Show a venue and link to booking.

> **Brief, page 21 — Venue Details:** Venue photos, description, location, capacity, prices, services, equipment, available dates, reviews, and booking terms.

### Prerequisites

- LUJ-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/lujain.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/venues/venue-details/` — `venue-details.ts`, `venue-details.html`, `venue-details.css` (route `/venues/:id`)

### Functional Requirements

- Photos, description, location, capacity, prices, services, equipment, amenities, available dates, terms.
- Reviews and wishlist.
- Book → `/venues/:id/book`.

### Required UI Elements

- Gallery, info, availability display, reviews, primary pill "Book".

### MockAPI / Firebase Requirements

- Read `venues`, `companies`; Saif's `reviews`, `wishlists`.

### Dependencies on Other Members

- Saif; Abdallah (route exists).

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Unknown id.

### Acceptance Criteria

- [ ] All details shown; Book opens Abdallah's page.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/venues/venue-details/venue-details.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/lujain.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## LUJ-07 — Catering Listing page

**Owner:** Lujain (P5)
**Status:** BLOCKED
**Blocked by:** Browsing, filtering and shared company and review reads are implemented. Live review records are pending.
**Project Brief Page(s):** 23 Catering Listing

### Objective

Browse catering providers.

> **Brief, page 23 — Catering Listing:** Browse buffet, meal, dessert, beverage, coffee/hospitality, and conference/event catering companies.

### Prerequisites

- LUJ-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/lujain.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/catering/catering-listing/` — `catering-listing.ts`, `catering-listing.html`, `catering-listing.css` (route `/catering`)

### Functional Requirements

- Buffets, meals, desserts, beverages, coffee/hospitality, conference catering.
- Price per person and minimum order; search/filters.

### Required UI Elements

- Cards with photo, price per person, minimum order.

### MockAPI / Firebase Requirements

- Read `catering`, `companies`, `reviews`.

### Dependencies on Other Members

- Amani, Saif.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- No results.

### Acceptance Criteria

- [ ] Filters work; cards link to Catering Details.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/catering/catering-listing/catering-listing.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/lujain.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## LUJ-08 — Catering Details page

**Owner:** Lujain (P5)
**Status:** BLOCKED
**Blocked by:** Provider and review reads, menu, pricing and booking links are implemented. Wishlist and signed-in customer integration are pending.
**Project Brief Page(s):** 24 Catering Details

### Objective

Show a catering offer and link to booking.

> **Brief, page 24 — Catering Details:** Company name, menu, photos, prices, price per person, minimum order, guest count, packages, and available dates.

### Prerequisites

- LUJ-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/lujain.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/catering/catering-details/` — `catering-details.ts`, `catering-details.html`, `catering-details.css` (route `/catering/:id`)

### Functional Requirements

- Company, menu, photos, prices, price per person, minimum order, guest count, packages, available dates.
- Reviews and wishlist.
- Book → `/catering/:id/book`.

### Required UI Elements

- Menu display, pricing block, reviews, primary pill "Book".

### MockAPI / Firebase Requirements

- Read `catering`, `packages`, `companies`; Saif's `reviews`, `wishlists`.

### Dependencies on Other Members

- Saif; Abdallah (route exists).

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Unknown id; empty menu.

### Acceptance Criteria

- [ ] All details shown; Book opens Abdallah's page.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/catering/catering-details/catering-details.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/lujain.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## LUJ-09 — Booking flow integration check

**Owner:** Lujain (P5)
**Status:** BLOCKED
**Blocked by:** The booking routes exist, but the booking forms, provider approval and admin monitoring are still placeholders. End-to-end booking could not be verified.
**Project Brief Page(s):** 17 Service Details, 21 Venue Details, 24 Catering Details, 45 Manage Services (supporting task)

### Objective

Verify your catalog works through Abdallah's booking flow.

### Prerequisites

- LUJ-02 to LUJ-08; Abdallah ABD-08 to ABD-12.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/lujain.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- See "Files to Create or Modify".

### Functional Requirements

- Add a test service, venue and catering offer, book each through Abdallah's pages and confirm provider approval and Ruaa monitoring.

### Required UI Elements

- None new.

### MockAPI / Firebase Requirements

- Shared resources only.

### Dependencies on Other Members

- Abdallah, Ruaa, Ghaith (calendar shows availability).

### Validation Rules

- Capacity/minimum order/dates enforced end to end.

### Edge Cases

- Item edited while a booking is pending.

### Acceptance Criteria

- [ ] Each type can be booked end to end with test data.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Test data only.

### Files to Create or Modify

- Modify: `tasks/lujain.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

## G. Development Order

1. **Start now:** LUJ-01 (after Amani/Ruaa ids are agreed; use test ids meanwhile), then LUJ-02 Manage Services.
2. LUJ-03 → LUJ-04, LUJ-05 → LUJ-06, LUJ-07 → LUJ-08 (reviews/wishlists integrate when SAI-01 exists).
3. **Last:** LUJ-09 with Abdallah.

You can start without waiting for others: build against the documented contracts and integrate when the owner's service is published. Mark a task `BLOCKED` only when it truly cannot progress.

## H. Final Completion Checklist

- [ ] All 7 assigned pages implemented and placeholders removed.
- [ ] All required functionality in tasks LUJ-01 … LUJ-09 completed.
- [ ] Shared APIs used correctly through the owners' services; no duplicate resources; no hard-coded MockAPI URLs.
- [ ] Email, date and quantity validation (and the other task validation rules) implemented with the design-system error state.
- [ ] Design system followed: tokens only, pill buttons, card/input radii, logical CSS properties (RTL-ready).
- [ ] Responsive layout (desktop, tablet, mobile).
- [ ] Loading, empty and error states on every page.
- [ ] Correct user permissions with Abdallah's guards where applicable.
- [ ] Integration with teammates verified (LUJ-09).
- [ ] `npm run build` succeeds (and tests, if added).
- [ ] No unrelated files modified; other members' work preserved.
- [ ] Every task's status is correct in this file.
