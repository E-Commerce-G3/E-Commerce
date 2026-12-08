# Amani (P6) — Profiles & Companies

> **Authoritative task file for Amani.** Task status is tracked **only** in the `**Status:**` line of each task below. Workflow: [`docs/ai-workflow.md`](../docs/ai-workflow.md) · Prompt: [`docs/ai-task-prompt.md`](../docs/ai-task-prompt.md) · Index: [`tasks/README.md`](README.md)

## A. Member Overview

| Item | Value |
|---|---|
| Member | Amani (the team allocation lists first names) |
| Member ID | P6 |
| Task prefix | `AMA-` |
| Responsibility | Profiles & Companies |
| Assigned pages | 4, 5, 38–41, 49, 50 (**8 pages**) |
| Tasks | 10 (AMA-01 … AMA-10) |
| Owned MockAPI projects | Companies API (`companies`) |
| Owned resources | `companies` |

**Owned features (PDF):** Personal profile, addresses and reviews; company profiles and their portfolio/gallery; company statistics and revenue, sales, rental and booking reports.

**Expected final deliverables:** Companies listing and profile; My Profile, My Addresses and My Reviews; company dashboard home, financial reports and profile management; the Companies API with the shared `companies` service.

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
| 04 | Companies Listing | `/companies` | `src/app/pages/public/companies-listing/` | Visitor / Customer | [AMA-03](#ama-03--companies-listing-page) | Placeholder |
| 05 | Company Profile | `/companies/:id` | `src/app/pages/public/company-profile/` | Visitor / Customer | [AMA-04](#ama-04--company-profile-page) | Placeholder |
| 38 | My Profile | `/account/profile` | `src/app/pages/account/my-profile/` | Customer / Company / Service provider | [AMA-05](#ama-05--my-profile-page) | Placeholder |
| 39 | My Addresses | `/account/addresses` | `src/app/pages/account/my-addresses/` | Customer (signed in) | [AMA-06](#ama-06--my-addresses-page) | Placeholder |
| 40 | My Reviews | `/account/reviews` | `src/app/pages/account/my-reviews/` | Customer (signed in) | [AMA-07](#ama-07--my-reviews-page) | Placeholder |
| 41 | Dashboard Home (Company) | `/company/dashboard` | `src/app/pages/company/company-dashboard-home/` | Company / Service provider | [AMA-08](#ama-08--dashboard-home-company-page) | Placeholder |
| 49 | Financial Reports | `/company/reports` | `src/app/pages/company/company-financial-reports/` | Company / Service provider | [AMA-09](#ama-09--financial-reports-page-company) | Placeholder |
| 50 | Company Profile Management | `/company/profile` | `src/app/pages/company/company-profile-management/` | Company / Service provider | [AMA-02](#ama-02--company-profile-management-page) | Placeholder |

## D. Owned MockAPI Resources

You create this project on mockapi.io (no live project exists yet; never invent URLs). Field names are approved; types are proposals to confirm with the team.

### `companies` — Companies API

| Item | Value |
|---|---|
| Project | Companies API |
| Base URL key | `environment.api.companies` |
| Endpoints | `{api.companies}/companies`, `{api.companies}/companies/:id` |
| Purpose | Public company / service provider profiles. |
| Relationships | `userId` → owner's Firebase uid. `companyId` / `providerId` everywhere hold this record's `id`. |
| Expected CRUD | Create: during company/provider registration (37, contract owned by Amani). Read: nearly every member. Update: Company Profile Management (50). Admin manage: Manage Companies (53). |
| Validation | Name required; valid contact email/phone; status only `visible` or `hidden`. |
| Notes | `status` is **listing visibility only** (`visible` | `hidden`), not account approval. `userId` is the owner's Firebase uid. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `userId` | string — Firebase uid |
| `name` | string |
| `type` | string — TBD (team decision) |
| `logo` | string — image URL |
| `coverImage` | string — image URL |
| `description` | string |
| `location` | string/object — TBD (team decision) |
| `contactInfo` | object — TBD (team decision) |
| `status` | string — `visible` | `hidden` (agreed: listing visibility only) |
| `gallery` | array of strings — image URLs (proposed) |

## E. External Dependencies

Reuse these through their owners' services and endpoints. **Never create a duplicate resource, a local copy, or an alternative contract.** While waiting, build against the documented fields with temporary in-component samples and delete them when integrating.

| Resource / feature | Responsible member | Purpose | Expected data contract | Environment configuration | Timing |
|---|---|---|---|---|---|
| `users` | P3 Abdallah | Profile and addresses edited on 38/39 | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`users`) | `environment.api.auth` | Prerequisite for AMA-05/AMA-06 (ABD-01) |
| `bookings` | P3 Abdallah | Activity and reports | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`bookings`) | `environment.api.events` | Integrate later |
| `events` | P3 Abdallah | Profile activity as relevant | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`events`) | `environment.api.events` | Integrate later |
| `products` | P4 Saif | Company profile, counts, statistics | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`products`) | `environment.api.products` | Integrate later |
| `reviews` | P4 Saif | Ratings and My Reviews | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`reviews`) | `environment.api.products` | Prerequisite for AMA-07 |
| `orders` | P1 Ahmad | Statistics, reports, profile activity | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`orders`) | `environment.api.commerce` | Integrate later |
| `rentals` | P2 Ghaith | Statistics, reports, profile activity | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`rentals`) | `environment.api.rentals` | Integrate later |
| `services` | P5 Lujain | Company profile and counts | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`services`) | `environment.api.services` | Integrate later |
| `venues` | P5 Lujain | Company profile and counts | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`venues`) | `environment.api.venuesCatering` | Integrate later |
| `catering` | P5 Lujain | Company profile and counts | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`catering`) | `environment.api.venuesCatering` | Integrate later |
| `packages` | P5 Lujain | Company profile | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`packages`) | `environment.api.services` | Integrate later |
| Authentication service (password change, current uid) | P3 Abdallah | My Profile password change and identity | [shared-contracts.md](../docs/shared-contracts.md) (Firebase section) | Firebase (`firebase/web-config.json`) via Abdallah's service | Prerequisite for AMA-05 (ABD-02) |

**Cross-member handoffs:**

- **Abdallah (P3):** his registration flow creates your `companies` record for companies and service providers. My Profile (38) and My Addresses (39) edit his `users` profile; password changes go through his Firebase auth contract.
- **Saif (P4):** My Reviews (40) and company ratings use his `reviews`; the Company Profile (05) lists his `products`.
- **Ahmad (P1), Ghaith (P2), Abdallah (P3):** Dashboard Home (41) and Financial Reports (49) read `orders`, `rentals` and `bookings` filtered by `companyId` / `providerId`.
- **Lujain (P5):** the Company Profile (05) shows her services, packages, venues and catering.
- **Ruaa (P7):** Manage Companies (53) uses your `companies` records. Account approval is RTDB status, separate from `companies.status` (listing visibility).

## F. Detailed Development Tasks

| ID | Title | Pages |
|---|---|---|
| [AMA-01](#ama-01--companies-api-project-model-and-data-access) | Companies API project, model and data access | 04, 05, 41, 49, 50 (supporting) |
| [AMA-02](#ama-02--company-profile-management-page) | Company Profile Management page | 50 |
| [AMA-03](#ama-03--companies-listing-page) | Companies Listing page | 04 |
| [AMA-04](#ama-04--company-profile-page) | Company Profile page | 05 |
| [AMA-05](#ama-05--my-profile-page) | My Profile page | 38 |
| [AMA-06](#ama-06--my-addresses-page) | My Addresses page | 39 |
| [AMA-07](#ama-07--my-reviews-page) | My Reviews page | 40 |
| [AMA-08](#ama-08--dashboard-home-company-page) | Dashboard Home (Company) page | 41 |
| [AMA-09](#ama-09--financial-reports-page-company) | Financial Reports page (company) | 49 |
| [AMA-10](#ama-10--company-record-contract-for-registration) | Company record contract for registration | 37, 50, 53 (supporting) |

## AMA-01 — Companies API project, model and data access

**Owner:** Amani (P6)
**Status:** REVIEW
**Project Brief Page(s):** 04 Companies Listing, 05 Company Profile, 41 Dashboard Home (Company), 49 Financial Reports, 50 Company Profile Management (supporting task)

### Objective

Create the Companies MockAPI project (`companies`) and its shared data access.

### Prerequisites

- Agreed shapes for `location`, `contactInfo`, `gallery` and `companies.type` values.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/amani.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- `src/app/models/company.ts` (new)
- `src/app/services/companies-api.ts` (reads `environment.api.companies`) (new)
- `src/environments/environment.ts` (your `companies` key only)
- `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- `AGENTS.md` (base URL row)

### Functional Requirements

- Create the project with `companies` and the documented fields; `status` is `visible` | `hidden` only.
- Support lookup by `userId` (Firebase uid of the owner) and filtering by `status` and `type`.
- Seed clearly fake development companies.

### Required UI Elements

- None.

### MockAPI / Firebase Requirements

- Companies API via `environment.api.companies`.

### Dependencies on Other Members

- Abdallah — uid contract.

### Validation Rules

- Status only `visible`/`hidden`; valid contact email/phone.

### Edge Cases

- Unconfigured URL; company without logo.

### Acceptance Criteria

- [ ] Resource and fields match docs; URL shared early (step 1 of the API order, with Abdallah).
- [ ] `npm run build` succeeds.

### Integration Requirements

- Almost every member reads `companies` — publish early.

### Files to Create or Modify

- Create: `src/app/models/company.ts`
- Create: `src/app/services/companies-api.ts` (reads `environment.api.companies`)
- Modify: `src/environments/environment.ts` (your `companies` key only)
- Modify: `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- Modify: `AGENTS.md` (base URL row)
- Modify: `tasks/amani.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## AMA-02 — Company Profile Management page

**Owner:** Amani (P6)
**Status:** BLOCKED
**Project Brief Page(s):** 50 Company Profile Management

### Objective

Let a company edit its public profile.

> **Brief, page 50 — Company Profile Management:** Edit company name, logo, description, contact details, and location.

### Prerequisites

- AMA-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/amani.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/company/company-profile-management/` — `company-profile-management.ts`, `company-profile-management.html`, `company-profile-management.css` (route `/company/profile`)

### Functional Requirements

- Edit name, logo, description, contact details, location and gallery.
- Toggle listing visibility (`visible`/`hidden`) if the team agrees companies may hide themselves (otherwise admin-only).

### Required UI Elements

- Profile form with image URL fields, gallery manager, error states, save confirmation.

### MockAPI / Firebase Requirements

- Read/update `companies` (own record by `userId`).

### Dependencies on Other Members

- Abdallah — signed-in company uid.

### Validation Rules

- Name required; valid email/phone; image URLs.

### Edge Cases

- No company record for the user (registration issue → clear message).

### Acceptance Criteria

- [ ] Changes persist and appear on Company Profile (05) and Companies Listing (04).
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/company/company-profile-management/company-profile-management.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/amani.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## AMA-03 — Companies Listing page

**Owner:** Amani (P6)
**Status:** BLOCKED
**Project Brief Page(s):** 04 Companies Listing

### Objective

List visible companies and providers.

> **Brief, page 4 — Companies Listing:** Company name, logo, cover image, description, business type, location, number of products and services, rating, and link to its profile.

### Prerequisites

- AMA-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/amani.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/public/companies-listing/` — `companies-listing.ts`, `companies-listing.html`, `companies-listing.css` (route `/companies`)

### Functional Requirements

- Name, logo, cover, description, business type, location.
- Product/service counts and rating.
- Only `status: visible` companies.
- Link to Company Profile (05).

### Required UI Elements

- Company cards, filters by type/location, empty/loading states.

### MockAPI / Firebase Requirements

- Read `companies`; counts from `products`, `services`, `venues`, `catering`; rating from `reviews`.

### Dependencies on Other Members

- Saif — `products`, `reviews`; Lujain — catalog (counts can be added later).

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Company with no products/services.

### Acceptance Criteria

- [ ] Hidden companies never appear; counts correct.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/public/companies-listing/companies-listing.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/amani.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## AMA-04 — Company Profile page

**Owner:** Amani (P6)
**Status:** BLOCKED
**Project Brief Page(s):** 05 Company Profile

### Objective

Public profile of one company.

> **Brief, page 5 — Company Profile:** Company details, contact information, location, products for sale, equipment for rent, services, packages, past work, and customer reviews.

### Prerequisites

- AMA-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/amani.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/public/company-profile/` — `company-profile.ts`, `company-profile.html`, `company-profile.css` (route `/companies/:id`)

### Functional Requirements

- Details, contact info, location.
- Products for sale and for rent (Saif's `products` by `companyId`).
- Services, packages, venues, catering (Lujain).
- Portfolio/gallery and customer reviews.

### Required UI Elements

- Company/service-provider profile header (AGENTS.md addition), tabs or sections for offerings, gallery, reviews block.

### MockAPI / Firebase Requirements

- Read `companies`, `products`, `reviews`, `services`, `packages`, `venues`, `catering`.

### Dependencies on Other Members

- Saif, Lujain (sections can be integrated as data arrives).

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Hidden company accessed by URL (behaviour is a team decision); unknown id.

### Acceptance Criteria

- [ ] All sections show the company's own data only.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Whether customers can write company reviews here is an open team decision.

### Files to Create or Modify

- Modify: `src/app/pages/public/company-profile/company-profile.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/amani.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## AMA-05 — My Profile page

**Owner:** Amani (P6)
**Status:** BLOCKED
**Blocked by:** P3 ABD-02 current Firebase UID service; the two observed user profiles match 0/5 P6 companies. Activity APIs do not yet provide a safe current-user integration.
**Project Brief Page(s):** 38 My Profile

### Objective

Let users view and edit their profile and see related activity.

> **Brief, page 38 — My Profile:** View and edit personal info, contact details, and password, as well as view everything related to the company, service provider, or customer (bookings, rentals, and purchases).

### Prerequisites

- Abdallah ABD-01 (users service) and ABD-02 (auth service).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/amani.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/account/my-profile/` — `my-profile.ts`, `my-profile.html`, `my-profile.css` (route `/account/profile`)

### Functional Requirements

- Edit personal and contact info in Abdallah's `users` profile.
- Change password through Firebase using Abdallah's auth service.
- Show linked purchases, rentals and bookings (links to 34, 14, 19).
- For company/provider accounts show company information.

### Required UI Elements

- Profile form, password-change section, activity summary, error/success states.

### MockAPI / Firebase Requirements

- Update `users` via Abdallah's service; read `orders`, `rentals`, `bookings`, `companies`.

### Dependencies on Other Members

- Abdallah — `users`, auth (prerequisite).
- Ahmad, Ghaith — activity (later).

### Validation Rules

- Valid email and phone; password rules from Abdallah; never store passwords in MockAPI.

### Edge Cases

- Email change also affects Firebase (agree behaviour with Abdallah).

### Acceptance Criteria

- [ ] Profile edits persist; password change works through Firebase only.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Do not write to RTDB account fields — those belong to Abdallah/Ruaa.

### Files to Create or Modify

- Modify: `src/app/pages/account/my-profile/my-profile.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/amani.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## AMA-06 — My Addresses page

**Owner:** Amani (P6)
**Status:** BLOCKED
**Blocked by:** P3 current Firebase UID integration and team approval of `users.addresses` item shape (the two observed arrays are empty); P1/P2 need the agreed shape for Checkout.
**Project Brief Page(s):** 39 My Addresses

### Objective

Manage delivery addresses and event locations.

> **Brief, page 39 — My Addresses:** Add and manage delivery addresses and event locations.

### Prerequisites

- ABD-01.
- Agreed `users.addresses` shape.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/amani.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/account/my-addresses/` — `my-addresses.ts`, `my-addresses.html`, `my-addresses.css` (route `/account/addresses`)

### Functional Requirements

- Add, edit, delete addresses in `users.addresses`.

### Required UI Elements

- Address list, add/edit form, delete confirmation.

### MockAPI / Firebase Requirements

- Update `users` via Abdallah's service.

### Dependencies on Other Members

- Abdallah — `users` (prerequisite).

### Validation Rules

- Required address fields per the agreed shape.

### Edge Cases

- Deleting an address used by a pending order (orders store their own copy).

### Acceptance Criteria

- [ ] Addresses persist and appear in Checkout (31) and Rental Checkout (12).
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Ahmad and Ghaith read these addresses; announce the shape.

### Files to Create or Modify

- Modify: `src/app/pages/account/my-addresses/my-addresses.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/amani.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## AMA-07 — My Reviews page

**Owner:** Amani (P6)
**Status:** BLOCKED
**Blocked by:** P3 current Firebase UID integration; P4/team confirmation of `targetType` and rating rules. Reviews API is reachable but currently empty; writes to team APIs were excluded in this phase.
**Project Brief Page(s):** 40 My Reviews

### Objective

Let users manage their reviews.

> **Brief, page 40 — My Reviews:** View and manage customer reviews for products, companies, and services.

### Prerequisites

- Saif SAI-01 (`reviews`).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/amani.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/account/my-reviews/` — `my-reviews.ts`, `my-reviews.html`, `my-reviews.css` (route `/account/reviews`)

### Functional Requirements

- List the user's reviews of products, companies and services.
- Edit or delete own reviews; link to the reviewed item.

### Required UI Elements

- Review list with target name/type, edit/delete actions, empty state.

### MockAPI / Firebase Requirements

- Read/update/delete `reviews` via Saif's service.

### Dependencies on Other Members

- Saif — `reviews` (prerequisite).

### Validation Rules

- Rating range; text limits.

### Edge Cases

- Reviewed item deleted.

### Acceptance Criteria

- [ ] Only the user's reviews appear; edits persist.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/account/my-reviews/my-reviews.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/amani.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## AMA-08 — Dashboard Home (Company) page

**Owner:** Amani (P6)
**Status:** BLOCKED
**Blocked by:** P3 current company identity and a supplied Booking & Events API URL; P1 order-to-company relationship; catalog records currently reference no P6 company IDs; P1/P2/P3 must approve report meanings.
**Project Brief Page(s):** 41 Dashboard Home (Company)

### Objective

Company statistics overview.

> **Brief, page 41 — Dashboard Home (Company):** Total sales, rental revenue, product count, currently rented items, orders, bookings, top-requested products, and revenue by period.

### Prerequisites

- AMA-01.
- Ahmad, Ghaith, Abdallah resources (integrate as available).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/amani.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/company/company-dashboard-home/` — `company-dashboard-home.ts`, `company-dashboard-home.html`, `company-dashboard-home.css` (route `/company/dashboard`)

### Functional Requirements

- Total sales, rental revenue, product count, currently rented items, orders, bookings, top-requested products, revenue by period.

### Required UI Elements

- Dense dashboard: KPI cards, simple tables/charts, period selector.

### MockAPI / Firebase Requirements

- Read `orders`, `rentals`, `bookings`, `products`, `services`, `venues`, `catering` filtered by company.

### Dependencies on Other Members

- Ahmad (`orders`), Ghaith (`rentals`), Abdallah (`bookings`), Saif (`products`), Lujain (catalog).

### Validation Rules

- Period start ≤ end.

### Edge Cases

- New company with no data.

### Acceptance Criteria

- [ ] Figures match the underlying records for a test company.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Read-only; no copies of others' data.

### Files to Create or Modify

- Modify: `src/app/pages/company/company-dashboard-home/company-dashboard-home.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/amani.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## AMA-09 — Financial Reports page (company)

**Owner:** Amani (P6)
**Status:** BLOCKED
**Blocked by:** AMA-08 relationships; P1 Orders schema has no top-level `companyId` and the observed `items` array is empty; P3 Bookings URL is missing; team must approve revenue and status inclusion rules.
**Project Brief Page(s):** 49 Financial Reports

### Objective

Company financial reports.

> **Brief, page 49 — Financial Reports:** Reports on sales, rental revenues, bookings, and overall financial performance.

### Prerequisites

- AMA-08.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/amani.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/company/company-financial-reports/` — `company-financial-reports.ts`, `company-financial-reports.html`, `company-financial-reports.css` (route `/company/reports`)

### Functional Requirements

- Sales, rental revenue, booking revenue, overall performance; filter by period.

### Required UI Elements

- Report tables/charts, period filters, totals in JOD.

### MockAPI / Firebase Requirements

- Same sources as AMA-08.

### Dependencies on Other Members

- Ahmad, Ghaith, Abdallah.

### Validation Rules

- Valid period.

### Edge Cases

- Cancelled/rejected transactions excluded (rule documented).

### Acceptance Criteria

- [ ] Totals match records; company sees only its own data.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/company/company-financial-reports/company-financial-reports.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/amani.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## AMA-10 — Company record contract for registration

**Owner:** Amani (P6)
**Status:** BLOCKED
**Blocked by:** P3 ABD-03 registration integration; company owner UID links currently match 0/5 records; team decisions on required fields, type values, initial visibility, and partial-failure recovery.
**Project Brief Page(s):** 37 Register, 50 Company Profile Management, 53 Manage Companies (supporting task)

### Objective

Agree and support creation of `companies` records when companies/providers register.

### Prerequisites

- AMA-01; Abdallah ABD-03.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/amani.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- See "Files to Create or Modify".

### Functional Requirements

- Define which fields Register must provide and the default `status` (proposed: `visible` or `hidden` until approval — team decision).
- Expose the create operation in your service for Abdallah.
- Verify a registered test company appears correctly.

### Required UI Elements

- None.

### MockAPI / Firebase Requirements

- Create `companies`.

### Dependencies on Other Members

- Abdallah (registration), Ruaa (approval).

### Validation Rules

- `userId` = Firebase uid; required name.

### Edge Cases

- Registration fails after company record creation.

### Acceptance Criteria

- [ ] Contract recorded in AGENTS.md/shared contracts; end-to-end test company created via Register.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Account approval stays in RTDB (Ruaa); `companies.status` is visibility only.

### Files to Create or Modify

- Modify: `tasks/amani.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

## G. Development Order

1. **Start now (others depend on you):** AMA-01 (step 1 of the API order) and AMA-10 contract with Abdallah.
2. AMA-02 → AMA-03 → AMA-04 (sections fill in as Saif/Lujain data arrives).
3. AMA-05, AMA-06 after Abdallah's ABD-01/ABD-02; AMA-07 after Saif's SAI-01.
4. AMA-08 → AMA-09 last (need orders, rentals, bookings).

You can start without waiting for others: build against the documented contracts and integrate when the owner's service is published. Mark a task `BLOCKED` only when it truly cannot progress.

## H. Final Completion Checklist

- [ ] All 8 assigned pages implemented and placeholders removed.
- [ ] All required functionality in tasks AMA-01 … AMA-10 completed.
- [ ] Shared APIs used correctly through the owners' services; no duplicate resources; no hard-coded MockAPI URLs.
- [ ] Email, date and quantity validation (and the other task validation rules) implemented with the design-system error state.
- [ ] Design system followed: tokens only, pill buttons, card/input radii, logical CSS properties (RTL-ready).
- [ ] Responsive layout (desktop, tablet, mobile).
- [ ] Loading, empty and error states on every page.
- [ ] Correct user permissions with Abdallah's guards where applicable.
- [ ] Integration with teammates verified.
- [ ] `npm run build` succeeds (and tests, if added).
- [ ] No unrelated files modified; other members' work preserved.
- [ ] Every task's status is correct in this file.
