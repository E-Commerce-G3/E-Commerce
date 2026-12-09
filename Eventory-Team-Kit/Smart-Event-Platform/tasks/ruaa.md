# Ruaa (P7) — Admin Dashboard

> **Authoritative task file for Ruaa.** Task status is tracked **only** in the `**Status:**` line of each task below. Workflow: [`docs/ai-workflow.md`](../docs/ai-workflow.md) · Prompt: [`docs/ai-task-prompt.md`](../docs/ai-task-prompt.md) · Index: [`tasks/README.md`](README.md)

## A. Member Overview

| Item | Value |
|---|---|
| Member | Ruaa (the team allocation lists first names) |
| Member ID | P7 |
| Task prefix | `RUA-` |
| Responsibility | Admin Dashboard |
| Assigned pages | 51–59 (**9 pages**) |
| Tasks | 10 (RUA-01 … RUA-10) |
| Owned MockAPI projects | Administration API (`admin`) |
| Owned resources | `categories`, `contactMessages` |

**Owned features (PDF):** Managing users; approving or suspending companies and service providers; managing products, services, venues and categories; monitoring purchases, rentals and bookings; platform statistics and reports. Contact messages are stored without adding an unrequested admin page.

**Expected final deliverables:** The full admin dashboard (statistics, users, company approval, products, services/venues, categories, orders/rentals, bookings, reports); the Administration API with shared services.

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
| 51 | Admin Dashboard Home | `/admin/dashboard` | `src/app/pages/admin/admin-dashboard-home/` | Admin | [RUA-03](#rua-03--admin-dashboard-home-page) | Placeholder |
| 52 | Manage Users | `/admin/users` | `src/app/pages/admin/admin-manage-users/` | Admin | [RUA-04](#rua-04--manage-users-page) | Placeholder |
| 53 | Manage Companies | `/admin/companies` | `src/app/pages/admin/admin-manage-companies/` | Admin | [RUA-05](#rua-05--manage-companies-page-approval) | Placeholder |
| 54 | Manage Products | `/admin/products` | `src/app/pages/admin/admin-manage-products/` | Admin | [RUA-06](#rua-06--manage-products-page-admin) | Placeholder |
| 55 | Manage Services & Venues | `/admin/services-venues` | `src/app/pages/admin/admin-manage-services-venues/` | Admin | [RUA-07](#rua-07--manage-services--venues-page-admin) | Placeholder |
| 56 | Manage Categories | `/admin/categories` | `src/app/pages/admin/admin-manage-categories/` | Admin | [RUA-02](#rua-02--manage-categories-page) | Placeholder |
| 57 | Manage Orders & Rentals | `/admin/orders-rentals` | `src/app/pages/admin/admin-manage-orders-rentals/` | Admin | [RUA-08](#rua-08--manage-orders--rentals-page-admin) | Placeholder |
| 58 | Manage Bookings | `/admin/bookings` | `src/app/pages/admin/admin-manage-bookings/` | Admin | [RUA-09](#rua-09--manage-bookings-page-admin) | Placeholder |
| 59 | Reports & Analytics | `/admin/reports` | `src/app/pages/admin/admin-reports-analytics/` | Admin | [RUA-10](#rua-10--reports--analytics-page-admin) | Placeholder |

## D. Owned MockAPI Resources

You create this project on mockapi.io (no live project exists yet; never invent URLs). Field names are approved; types are proposals to confirm with the team.

### `categories` — Administration API

| Item | Value |
|---|---|
| Project | Administration API |
| Base URL key | `environment.api.admin` |
| Endpoints | `{api.admin}/categories`, `{api.admin}/categories/:id` |
| Purpose | Product and service categories used for browsing and filtering. |
| Relationships | Referenced by `products.categoryId` and `services.categoryId`. |
| Expected CRUD | Create/Update/Delete: Manage Categories (56). Read: Saif and Lujain listings/filters, 42, 45. |
| Validation | Name required and unique within a type; deleting a category in use needs a team rule. |
| Notes | `type` is `product` or `service`; 18 catalog categories were seeded on 2026-12-09. Legacy sample rows are preserved and hidden from the admin list. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `name` | string |
| `type` | string — values TBD (team decision) |
| `image` | string — image URL |
| `description` | string |

### `contactMessages` — Administration API

| Item | Value |
|---|---|
| Project | Administration API |
| Base URL key | `environment.api.admin` |
| Endpoints | `{api.admin}/contactMessages`, `{api.admin}/contactMessages/:id` |
| Purpose | Messages submitted through Contact Us. |
| Relationships | None. |
| Expected CRUD | Create: Contact Us (03, Saif). Read: no admin page (the PDF says not to add one). |
| Validation | All fields required; valid email. |
| Notes | Stored only; the PDF says not to add an extra admin page for them. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `name` | string |
| `email` | string — email |
| `subject` | string |
| `message` | string |
| `date` | string — date-time (format proposed: ISO 8601) |

## E. External Dependencies

Reuse these through their owners' services and endpoints. **Never create a duplicate resource, a local copy, or an alternative contract.** While waiting, build against the documented fields with temporary in-component samples and delete them when integrating.

| Resource / feature | Responsible member | Purpose | Expected data contract | Environment configuration | Timing |
|---|---|---|---|---|---|
| `users` | P3 Abdallah | Customer profiles for Manage Users | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`users`) | `environment.api.auth` | Prerequisite for RUA-04 |
| Authentication service (RTDB status read/update, admin check) | P3 Abdallah | Approve/suspend accounts in RTDB | [shared-contracts.md](../docs/shared-contracts.md) (Firebase section) | Firebase (`firebase/web-config.json`) via Abdallah's service | Prerequisite for RUA-04/RUA-05 (ABD-02) |
| `companies` | P6 Amani | Manage Companies | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`companies`) | `environment.api.companies` | Prerequisite for RUA-05 |
| `products` | P4 Saif | Manage Products | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`products`) | `environment.api.products` | Prerequisite for RUA-06 |
| `services` | P5 Lujain | Manage Services & Venues | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`services`) | `environment.api.services` | Prerequisite for RUA-07 |
| `venues` | P5 Lujain | Manage Services & Venues | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`venues`) | `environment.api.venuesCatering` | Prerequisite for RUA-07 |
| `catering` | P5 Lujain | Manage Services & Venues | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`catering`) | `environment.api.venuesCatering` | Prerequisite for RUA-07 |
| `orders` | P1 Ahmad | Monitoring and reports | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`orders`) | `environment.api.commerce` | Prerequisite for RUA-08 |
| `rentals` | P2 Ghaith | Monitoring and reports | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`rentals`) | `environment.api.rentals` | Prerequisite for RUA-08 |
| `bookings` | P3 Abdallah | Monitoring and reports | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`bookings`) | `environment.api.events` | Prerequisite for RUA-09 |

**Cross-member handoffs:**

- **Abdallah (P3):** approval and suspension change RTDB `users/{uid}/status`; your uid must be in `admins/` (added in the Firebase console). User profiles come from his `users` resource.
- **Amani (P6):** Manage Companies (53) uses her `companies` records; `companies.status` is listing visibility only.
- **Saif (P4):** Manage Products (54) uses his `products`; his Contact Us page (03) writes to your `contactMessages`.
- **Lujain (P5):** Manage Services & Venues (55) uses her `services`, `venues` and `catering`.
- **Ahmad (P1), Ghaith (P2), Abdallah (P3):** pages 57 and 58 monitor `orders`, `rentals` and `bookings`.
- **Saif (P4) and Lujain (P5):** they use your `categories`; create that resource early (step 2 of the API order).

## F. Detailed Development Tasks

| ID | Title | Pages |
|---|---|---|
| [RUA-01](#rua-01--administration-api-project-models-and-data-access) | Administration API project, models and data access | 03, 51, 56, 59 (supporting) |
| [RUA-02](#rua-02--manage-categories-page) | Manage Categories page | 56 |
| [RUA-03](#rua-03--admin-dashboard-home-page) | Admin Dashboard Home and Multi-Event entry (#27) | 51 |
| [RUA-04](#rua-04--manage-users-page) | Manage Users and Team Collaboration entry (#26) | 52 |
| [RUA-05](#rua-05--manage-companies-page-approval) | Manage Companies page (approval) | 53 |
| [RUA-06](#rua-06--manage-products-page-admin) | Manage Products page (admin) | 54 |
| [RUA-07](#rua-07--manage-services--venues-page-admin) | Manage Services & Venues page (admin) | 55 |
| [RUA-08](#rua-08--manage-orders--rentals-page-admin) | Manage Orders & Rentals page (admin) | 57 |
| [RUA-09](#rua-09--manage-bookings-page-admin) | Manage Bookings page (admin) | 58 |
| [RUA-10](#rua-10--reports--analytics-page-admin) | Reports & Analytics and Post-Event Report entry (#30) | 59 |

## RUA-01 — Administration API project, models and data access

**Owner:** Ruaa (P7)
**Status:** REVIEW
**Project Brief Page(s):** 03 Contact Us, 51 Admin Dashboard Home, 56 Manage Categories, 59 Reports & Analytics (supporting task)

### Objective

Create the Administration MockAPI project (`categories`, `contactMessages`) and shared data access.

### Prerequisites

- Category types `product` and `service` and the catalog seed list selected by P7 on 2026-12-09.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ruaa.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- `src/app/models/category.ts`, `contact-message.ts` (new)
- `src/app/services/categories-api.ts`, `contact-messages-api.ts` (read `environment.api.admin`) (new)
- `src/environments/environment.ts` (your `admin` key only)
- `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- `AGENTS.md` (base URL row)

### Functional Requirements

- Create the project with both resources and documented fields.
- Seed the brief's seven equipment categories and the selected Eventory service categories.

### Required UI Elements

- None.

### MockAPI / Firebase Requirements

- Administration API via `environment.api.admin`.

### Dependencies on Other Members

- None.

### Validation Rules

- Category names required.

### Edge Cases

- Unconfigured URL.

### Acceptance Criteria

- [ ] Resources exist; URL shared early (step 2 of the API order).
- [ ] `npm run build` succeeds.

### Integration Requirements

- Saif and Lujain depend on `categories`; Saif's Contact Us writes `contactMessages`.

### Files to Create or Modify

- Create: `src/app/models/category.ts`, `contact-message.ts`
- Create: `src/app/services/categories-api.ts`, `contact-messages-api.ts` (read `environment.api.admin`)
- Modify: `src/environments/environment.ts` (your `admin` key only)
- Modify: `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- Modify: `AGENTS.md` (base URL row)
- Modify: `tasks/ruaa.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## RUA-02 — Manage Categories page

**Owner:** Ruaa (P7)
**Status:** REVIEW
**Project Brief Page(s):** 56 Manage Categories

### Objective

Add, edit and delete product and service categories.

> **Brief, page 56 — Manage Categories:** Add, edit, and delete product and service categories.

### Prerequisites

- RUA-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ruaa.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/admin/admin-manage-categories/` — `admin-manage-categories.ts`, `admin-manage-categories.html`, `admin-manage-categories.css` (route `/admin/categories`)

### Functional Requirements

- List, create, edit, delete categories (name, type, image, description).

### Required UI Elements

- Dense table, create/edit form, delete confirmation.

### MockAPI / Firebase Requirements

- CRUD `categories`.

### Dependencies on Other Members

- Abdallah — admin guard (later).

### Validation Rules

- Name required and unique per type.

### Edge Cases

- Deleting a category used by products/services (team rule; at least warn).

### Acceptance Criteria

- [ ] Changes appear in Saif's and Lujain's filters.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/admin/admin-manage-categories/admin-manage-categories.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ruaa.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## RUA-03 — Admin Dashboard Home page

**Owner:** Ruaa (P7)
**Status:** IN_PROGRESS
**Outstanding:** The sales metric still needs a team-approved rule for which order statuses count. Account statistics use Abdallah's admin-only `AuthService.listAccounts()`.
**Project Brief Page(s):** 51 Admin Dashboard Home

### Objective

Platform-wide statistics.

> **Brief, page 51 — Admin Dashboard Home:** General platform statistics: users, companies, products, services, orders, rentals, bookings, and sales.

### Prerequisites

- Teammates' resources (integrate as available).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ruaa.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/admin/admin-dashboard-home/` — `admin-dashboard-home.ts`, `admin-dashboard-home.html`, `admin-dashboard-home.css` (route `/admin/dashboard`)

### Functional Requirements

- Users, companies, products, services, orders, rentals, bookings and sales counts/totals.
- Add a clear entry point to AI feature #27 at `/ai/events/all`.
- Explain that feature #27 summarizes events for the signed-in account; it is not a platform-wide admin aggregation.

### Required UI Elements

- Dense dashboard KPI cards and tables.

### MockAPI / Firebase Requirements

- Read `users`, `companies`, `products`, `services`, `venues`, `catering`, `orders`, `rentals`, `bookings`.

### Dependencies on Other Members

- All members (read-only).

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Resource not configured yet → show "not available" rather than failing.

### Acceptance Criteria

- [ ] Figures match underlying data.
- [ ] Feature #27 is reachable from the dashboard and its account-scoped data is described accurately.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- No copies of others' data.

### Files to Create or Modify

- Modify: `src/app/pages/admin/admin-dashboard-home/admin-dashboard-home.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ruaa.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## RUA-04 — Manage Users page

**Owner:** Ruaa (P7)
**Status:** IN_PROGRESS
**Testing prerequisite:** Ruaa's Firebase UID must be listed under RTDB `admins/` before protected account actions can be tested.
**Project Brief Page(s):** 52 Manage Users

### Objective

View and manage customer accounts.

> **Brief, page 52 — Manage Users:** View and manage customer accounts.

### Prerequisites

- Abdallah ABD-01 (`users`), ABD-02 (auth service with admin status update).
- Ruaa's uid in RTDB `admins/` (console).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ruaa.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/admin/admin-manage-users/` — `admin-manage-users.ts`, `admin-manage-users.html`, `admin-manage-users.css` (route `/admin/users`)

### Functional Requirements

- List customer profiles with RTDB account type and status.
- Suspend or reactivate by changing RTDB `users/{uid}/status` through Abdallah's auth service.
- Add an entry point to AI feature #26 at `/ai/events/team` for planning role-based event tasks.
- Keep the event team plan separate from account records; it is saved in the browser until shared team storage is approved.

### Required UI Elements

- User table with status badges, search, suspend/reactivate actions with confirmation.

### MockAPI / Firebase Requirements

- Read `users` (MockAPI); read/update RTDB `users/{uid}/status` via Abdallah's service.

### Dependencies on Other Members

- Abdallah — prerequisite.

### Validation Rules

- Status only `active`, `pending`, `suspended`.

### Edge Cases

- Profile exists without RTDB record or vice versa.
- Admin suspending themselves.

### Acceptance Criteria

- [ ] Suspended users are blocked at login (ABD-04).
- [ ] The feature #26 entry point describes its event-planning purpose and local browser storage without implying it edits user accounts.
- [ ] No status stored in MockAPI.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/admin/admin-manage-users/admin-manage-users.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ruaa.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## RUA-05 — Manage Companies page (approval)

**Owner:** Ruaa (P7)
**Status:** BLOCKED
**Blocked by:** The shared CompaniesApi does not allow updates to listing visibility (`companies.status`), and AuthService cannot enumerate pending RTDB accounts that have no company record. The local Login page is still a placeholder; verify Ruaa's UID in RTDB `admins/` before testing account actions.
**Project Brief Page(s):** 53 Manage Companies

### Objective

Approve or suspend companies and service providers and manage company records.

> **Brief, page 53 — Manage Companies:** Review company accounts and approve or suspend them.

### Prerequisites

- RUA-04 prerequisites; Amani AMA-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ruaa.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/admin/admin-manage-companies/` — `admin-manage-companies.ts`, `admin-manage-companies.html`, `admin-manage-companies.css` (route `/admin/companies`)

### Functional Requirements

- List company/provider accounts with RTDB status (pending first).
- Approve (pending → active) or suspend via RTDB.
- Manage `companies` records (e.g. visibility) through Amani's service.

### Required UI Elements

- Pending-approval queue, company table, approve/suspend actions, visibility control.

### MockAPI / Firebase Requirements

- RTDB status via Abdallah's service; `companies` via Amani's service.

### Dependencies on Other Members

- Abdallah, Amani — prerequisites.

### Validation Rules

- Allowed account statuses; `companies.status` only `visible`/`hidden`.

### Edge Cases

- Company record missing for a pending account.

### Acceptance Criteria

- [ ] Approved companies can log in; suspended cannot.
- [ ] Approval never written to `companies.status`.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Purchase flow step 2.

### Files to Create or Modify

- Modify: `src/app/pages/admin/admin-manage-companies/admin-manage-companies.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ruaa.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## RUA-06 — Manage Products page (admin)

**Owner:** Ruaa (P7)
**Status:** REVIEW
**Project Brief Page(s):** 54 Manage Products

### Objective

Review and manage listed products.

> **Brief, page 54 — Manage Products:** Review and manage products listed for sale and rent.

### Prerequisites

- Saif SAI-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ruaa.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/admin/admin-manage-products/` — `admin-manage-products.ts`, `admin-manage-products.html`, `admin-manage-products.css` (route `/admin/products`)

### Functional Requirements

- List all products with filters; review, edit or remove as needed.

### Required UI Elements

- Dense table with filters, detail/edit view.

### MockAPI / Firebase Requirements

- Read/update/delete `products` via Saif's service.

### Dependencies on Other Members

- Saif — prerequisite.

### Validation Rules

- Same product rules as SAI-02.

### Edge Cases

- Removing a product with open orders/rentals.

### Acceptance Criteria

- [ ] Uses Saif's resource directly — no `adminProducts`.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/admin/admin-manage-products/admin-manage-products.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ruaa.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## RUA-07 — Manage Services & Venues page (admin)

**Owner:** Ruaa (P7)
**Status:** BLOCKED
**Blocked by:** Listing edit/remove and visibility fields need an owner-approved contract; the page remains read-only until then.
**Project Brief Page(s):** 55 Manage Services & Venues

### Objective

Manage listed services, venues and catering.

> **Brief, page 55 — Manage Services & Venues:** Manage listed services and venues.

### Prerequisites

- Lujain LUJ-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ruaa.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/admin/admin-manage-services-venues/` — `admin-manage-services-venues.ts`, `admin-manage-services-venues.html`, `admin-manage-services-venues.css` (route `/admin/services-venues`)

### Functional Requirements

- List and manage services, venues and catering offers.

### Required UI Elements

- Tabs per type, dense tables, edit/remove actions.

### MockAPI / Firebase Requirements

- Lujain's services.

### Dependencies on Other Members

- Lujain — prerequisite.

### Validation Rules

- Same rules as LUJ-02.

### Edge Cases

- Item with pending bookings.

### Acceptance Criteria

- [ ] No duplicated resources.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/admin/admin-manage-services-venues/admin-manage-services-venues.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ruaa.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## RUA-08 — Manage Orders & Rentals page (admin)

**Owner:** Ruaa (P7)
**Status:** REVIEW
**Blocked by:** Ahmad's orders model/API service and Ghaith's rentals model/API service are not integrated on this branch. Confirm monitoring-only fields and status/payment/date semantics with the owners.
**Project Brief Page(s):** 57 Manage Orders & Rentals

### Objective

Monitor purchase and rental transactions.

> **Brief, page 57 — Manage Orders & Rentals:** Monitor purchase and rental transactions.

### Prerequisites

- Ahmad AHM-01, Ghaith GHA-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ruaa.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/admin/admin-manage-orders-rentals/` — `admin-manage-orders-rentals.ts`, `admin-manage-orders-rentals.html`, `admin-manage-orders-rentals.css` (route `/admin/orders-rentals`)

### Functional Requirements

- Lists of orders and rentals with filters by status, company and date.

### Required UI Elements

- Two tabs/tables with status badges and detail views.

### MockAPI / Firebase Requirements

- Read `orders`, `rentals`.

### Dependencies on Other Members

- Ahmad, Ghaith — prerequisites.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Large lists (pagination).

### Acceptance Criteria

- [ ] Data matches owners' resources; monitoring only unless the team agrees admin actions.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/admin/admin-manage-orders-rentals/admin-manage-orders-rentals.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ruaa.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## RUA-09 — Manage Bookings page (admin)

**Owner:** Ruaa (P7)
**Status:** REVIEW
**Blocked by:** Recorded type and status strings are displayed as-is; no workflow actions are enabled.
**Project Brief Page(s):** 58 Manage Bookings

### Objective

Monitor venue, catering and service bookings.

> **Brief, page 58 — Manage Bookings:** Monitor venue and service bookings.

### Prerequisites

- Abdallah ABD-07.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ruaa.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/admin/admin-manage-bookings/` — `admin-manage-bookings.ts`, `admin-manage-bookings.html`, `admin-manage-bookings.css` (route `/admin/bookings`)

### Functional Requirements

- List bookings with filters by type, status, provider and date.

### Required UI Elements

- Table with status badges and detail view.

### MockAPI / Firebase Requirements

- Read `bookings`.

### Dependencies on Other Members

- Abdallah — prerequisite.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Booking for deleted item.

### Acceptance Criteria

- [ ] Data matches Abdallah's resource.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/admin/admin-manage-bookings/admin-manage-bookings.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ruaa.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## RUA-10 — Reports & Analytics page (admin)

**Owner:** Ruaa (P7)
**Status:** IN_PROGRESS
**Outstanding:** Financial totals remain unavailable until the team approves sales, revenue, payment-status, and cross-resource date definitions.
**Project Brief Page(s):** 59 Reports & Analytics

### Objective

Platform reports across all areas.

> **Brief, page 59 — Reports & Analytics:** Reports on platform performance, sales, rentals, companies, and customers.

### Prerequisites

- RUA-03.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ruaa.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/admin/admin-reports-analytics/` — `admin-reports-analytics.ts`, `admin-reports-analytics.html`, `admin-reports-analytics.css` (route `/admin/reports`)

### Functional Requirements

- Reports on sales, rentals, bookings, companies, providers and customers; period filters.
- Add an entry point to AI feature #30 at `/ai/events/report` for one completed event's planned and actual figures.
- Keep manually entered post-event results separate from platform-wide API totals.
- Brief note: reports about everything on the website.

### Required UI Elements

- Report sections, tables/charts, period filters.

### MockAPI / Firebase Requirements

- Read all shared resources.

### Dependencies on Other Members

- All members.

### Validation Rules

- Valid period.

### Edge Cases

- Missing data for a resource.

### Acceptance Criteria

- [ ] Totals match records for test data.
- [ ] The feature #30 entry point describes its single-event inputs and does not present AI estimates as platform totals.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/admin/admin-reports-analytics/admin-reports-analytics.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ruaa.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

## G. Development Order

1. **Start now (others depend on you):** RUA-01 (step 2 of the API order), then RUA-02 Manage Categories.
2. RUA-03 can start with whatever resources exist and grow.
3. RUA-04, RUA-05 after Abdallah's ABD-02 and Amani's AMA-01; your uid must be in RTDB `admins/`.
4. RUA-06, RUA-07, RUA-08, RUA-09 as each owner's API becomes available; RUA-10 last.

You can start without waiting for others: build against the documented contracts and integrate when the owner's service is published. Mark a task `BLOCKED` only when it truly cannot progress.

## H. Final Completion Checklist

- [ ] All 9 assigned pages implemented and placeholders removed.
- [ ] All required functionality in tasks RUA-01 … RUA-10 completed.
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
