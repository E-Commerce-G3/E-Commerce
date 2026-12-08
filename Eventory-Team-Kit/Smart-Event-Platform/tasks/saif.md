# Saif (P4) — Products & Public Pages

> **Authoritative task file for Saif.** Task status is tracked **only** in the `**Status:**` line of each task below. Workflow: [`docs/ai-workflow.md`](../docs/ai-workflow.md) · Prompt: [`docs/ai-task-prompt.md`](../docs/ai-task-prompt.md) · Index: [`tasks/README.md`](README.md)

## A. Member Overview

| Item | Value |
|---|---|
| Member | Saif (the team allocation lists first names) |
| Member ID | P4 |
| Task prefix | `SAI-` |
| Responsibility | Products & Public Pages |
| Assigned pages | 1–3, 6–10, 42 (**9 pages**) |
| Tasks | 11 (SAI-01 … SAI-11) |
| Owned MockAPI projects | Products API (`products`); Engagement API (`engagement`) |
| Owned resources | `products`, `reviews`, `wishlists`, `comments` |

**Owned features (PDF):** Public pages; product display, search, filtering, sorting and comparison; wishlist for products and services; reviews, comments, replies and reactions; adding, editing and deleting products from the company dashboard and choosing sale, rent or both.

**Expected final deliverables:** Home, About and Contact pages; product listing, details with engagement, compare, wishlist and advanced search; company product management; the Products and Engagement APIs with shared services.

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
| 01 | Home Page | `/` | `src/app/pages/public/home/` | Visitor / Customer | [SAI-09](#sai-09--home-page) | Placeholder |
| 02 | About Us | `/about` | `src/app/pages/public/about/` | Visitor / Customer | [SAI-10](#sai-10--about-us-page) | Placeholder |
| 03 | Contact Us | `/contact` | `src/app/pages/public/contact/` | Visitor / Customer | [SAI-11](#sai-11--contact-us-page) | Placeholder |
| 06 | Products Listing | `/products` | `src/app/pages/marketplace/products-listing/` | Visitor / Customer | [SAI-03](#sai-03--products-listing-page) | Placeholder |
| 07 | Product Details | `/products/:id` | `src/app/pages/marketplace/product-details/` | Visitor / Customer | [SAI-04](#sai-04--product-details-page--product-information-and-buyrent-actions), [SAI-05](#sai-05--product-reviews-comments-replies-and-reactions) | Placeholder |
| 08 | Compare Products | `/products/compare` | `src/app/pages/marketplace/compare-products/` | Visitor / Customer | [SAI-06](#sai-06--compare-products-page) | Placeholder |
| 09 | Wishlist | `/wishlist` | `src/app/pages/marketplace/wishlist/` | Customer (signed in) | [SAI-07](#sai-07--wishlist-page) | Placeholder |
| 10 | Advanced Search | `/search` | `src/app/pages/marketplace/advanced-search/` | Visitor / Customer | [SAI-08](#sai-08--advanced-search-page) | Placeholder |
| 42 | Manage Products | `/company/products` | `src/app/pages/company/company-manage-products/` | Company / Service provider | [SAI-02](#sai-02--manage-products-page-company) | Placeholder |

## D. Owned MockAPI Resources

You create these projects on mockapi.io (no live project exists yet; never invent URLs). Field names are approved; types are proposals to confirm with the team.

### `products` — Products API

| Item | Value |
|---|---|
| Project | Products API |
| Base URL key | `environment.api.products` |
| Endpoints | `{api.products}/products`, `{api.products}/products/:id` |
| Purpose | Equipment and products listed for sale, rent or both. |
| Relationships | `companyId` → `companies`; `categoryId` → `categories`; referenced by carts, orders, rentals, reviews, wishlists, comments. |
| Expected CRUD | Create/Update/Delete: Manage Products (42). Read: almost every member. Admin review/update/delete: Manage Products (54, Ruaa). |
| Validation | Name required; prices non-negative and present for the chosen offer type; quantity non-negative integer. |
| Notes | `offerType` values (sale / rent / both) and the shape of `specifications` / `availability` are team decisions. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `companyId` | string — `companies` MockAPI id |
| `name` | string |
| `images` | array of strings — image URLs |
| `categoryId` | string — `categories` MockAPI id |
| `description` | string |
| `offerType` | string — values TBD (team decision) (sale / rent / both in the brief) |
| `salePrice` | number — JOD |
| `dailyRentalPrice` | number — JOD |
| `weeklyRentalPrice` | number — JOD |
| `quantity` | number — integer ≥ 0 |
| `specifications` | object/array — TBD (team decision) |
| `condition` | string — TBD (team decision) |
| `rentalTerms` | string |
| `availability` | TBD (team decision) |

### `reviews` — Products API

| Item | Value |
|---|---|
| Project | Products API |
| Base URL key | `environment.api.products` |
| Endpoints | `{api.products}/reviews`, `{api.products}/reviews/:id` |
| Purpose | Ratings and written reviews for products, services and companies. |
| Relationships | `targetId` + `targetType` point to `products`, `services`, `venues`, `catering` or `companies`. |
| Expected CRUD | Create: 07 (Saif), 17/21/24 (Lujain). Read: listings and detail pages, 05, 40, 41. Update/Delete own: My Reviews (40). |
| Validation | Rating within the agreed range; review text length limits (team decision); one customer per target rule is a team decision. |
| Notes | `targetType` values (product, company, service, venue, catering, ...) are a team decision. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `customerId` | string — Firebase uid |
| `targetId` | string — MockAPI id of the reviewed record |
| `targetType` | string — values TBD (team decision) |
| `rating` | number — range TBD (team decision) |
| `review` | string |

### `wishlists` — Engagement API

| Item | Value |
|---|---|
| Project | Engagement API |
| Base URL key | `environment.api.engagement` |
| Endpoints | `{api.engagement}/wishlists`, `{api.engagement}/wishlists/:id` |
| Purpose | Products and services a customer saved for later. |
| Relationships | `itemId` + `itemType` point to `products`, `services`, `venues` or `catering`. |
| Expected CRUD | Create/Delete: save buttons on 07 (Saif) and 17/21/24 (Lujain), Wishlist page (09). Read: 09. |
| Validation | No duplicate entry for the same customer + item. |
| Notes | `itemType` values are a team decision. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `customerId` | string — Firebase uid |
| `itemId` | string — MockAPI id of the saved record |
| `itemType` | string — values TBD (team decision) |

### `comments` — Engagement API

| Item | Value |
|---|---|
| Project | Engagement API |
| Base URL key | `environment.api.engagement` |
| Endpoints | `{api.engagement}/comments`, `{api.engagement}/comments/:id` |
| Purpose | Social-style comments, replies and reactions on products. |
| Relationships | `productId` → `products`; `parentCommentId` → another `comments` record (replies). |
| Expected CRUD | Create: 07. Read: 07. Update: reactions on 07. Delete: own comment (rule is a team decision). |
| Validation | Non-empty comment with a length limit; reply parent must exist. |
| Notes | `parentCommentId` enables replies; shape of `reactions` is a team decision. |

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `productId` | string — `products` MockAPI id |
| `customerId` | string — Firebase uid |
| `comment` | string |
| `parentCommentId` | string — `comments` MockAPI id or empty for top-level |
| `reactions` | object/array — TBD (team decision) |

## E. External Dependencies

Reuse these through their owners' services and endpoints. **Never create a duplicate resource, a local copy, or an alternative contract.** While waiting, build against the documented fields with temporary in-component samples and delete them when integrating.

| Resource / feature | Responsible member | Purpose | Expected data contract | Environment configuration | Timing |
|---|---|---|---|---|---|
| `categories` | P7 Ruaa | Filters and product categories | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`categories`) | `environment.api.admin` | Prerequisite for real categories (RUA-01) |
| `contactMessages` | P7 Ruaa | Contact Us saves messages | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`contactMessages`) | `environment.api.admin` | Prerequisite for SAI-11 |
| `companies` | P6 Amani | Owning company on cards and details | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`companies`) | `environment.api.companies` | Integrate later |
| `users` | P3 Abdallah | Reviewer/commenter names | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`users`) | `environment.api.auth` | Integrate later |
| `carts` | P1 Ahmad | Add to cart from Product Details | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`carts`) | `environment.api.commerce` | Integrate later (AHM-01) |
| `rentals` | P2 Ghaith | Rent path and availability display | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`rentals`) | `environment.api.rentals` | Integrate later (route already exists) |
| `services` | P5 Lujain | Home page, search, wishlist | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`services`) | `environment.api.services` | Integrate later |
| `venues` | P5 Lujain | Home page, search, wishlist | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`venues`) | `environment.api.venuesCatering` | Integrate later |
| `catering` | P5 Lujain | Home page, search, wishlist | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`catering`) | `environment.api.venuesCatering` | Integrate later |
| `packages` | P5 Lujain | Home page and search | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`packages`) | `environment.api.services` | Integrate later |
| Authentication service (current Firebase uid, guards) | P3 Abdallah | Wishlists, reviews, company product management | [shared-contracts.md](../docs/shared-contracts.md) (Firebase section) | Firebase (`firebase/web-config.json`) via Abdallah's service | Integrate later |

**Cross-member handoffs:**

- **Ruaa (P7):** `categories` power your filters; Contact Us (03) writes to her `contactMessages`. Admin Manage Products (54) uses your `products` resource directly.
- **Ahmad (P1):** the buy path on Product Details (07) adds to his `carts`; his Inventory Management (44) reads `products.quantity`.
- **Ghaith (P2):** the rent path on Product Details (07) opens his `/rentals/details/:productId`.
- **Lujain (P5):** service, venue and catering pages use your `reviews` and `wishlists`. Agree the `targetType` and `itemType` values together.
- **Amani (P6):** product cards show the owning company from her `companies`; her Company Profile (05) lists your products by `companyId`.

## F. Detailed Development Tasks

| ID | Title | Pages |
|---|---|---|
| [SAI-01](#sai-01--products-and-engagement-api-projects-models-and-data-access) | Products and Engagement API projects, models and data access | 01, 06, 07, 08, 09, 10, 42 (supporting) |
| [SAI-02](#sai-02--manage-products-page-company) | Manage Products page (company) | 42 |
| [SAI-03](#sai-03--products-listing-page) | Products Listing page | 06 |
| [SAI-04](#sai-04--product-details-page--product-information-and-buyrent-actions) | Product Details page — product information and buy/rent actions | 07 |
| [SAI-05](#sai-05--product-reviews-comments-replies-and-reactions) | Product reviews, comments, replies and reactions | 07 |
| [SAI-06](#sai-06--compare-products-page) | Compare Products page | 08 |
| [SAI-07](#sai-07--wishlist-page) | Wishlist page | 09 |
| [SAI-08](#sai-08--advanced-search-page) | Advanced Search page | 10 |
| [SAI-09](#sai-09--home-page) | Home Page | 01 |
| [SAI-10](#sai-10--about-us-page) | About Us page | 02 |
| [SAI-11](#sai-11--contact-us-page) | Contact Us page | 03 |

## SAI-01 — Products and Engagement API projects, models and data access

**Owner:** Saif (P4)
**Status:** REVIEW
**Project Brief Page(s):** 01 Home Page, 06 Products Listing, 07 Product Details, 08 Compare Products, 09 Wishlist, 10 Advanced Search, 42 Manage Products (supporting task)

### Objective

Create the Products (`products`, `reviews`) and Engagement (`wishlists`, `comments`) MockAPI projects and their shared data access.

### Prerequisites

- Agreed `offerType`, `targetType`, `itemType` values and nested shapes (`specifications`, `availability`, `reactions`).
- Ruaa's `categories` ids (can use placeholders until RUA-02).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/saif.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- `src/app/models/product.ts`, `review.ts`, `wishlist.ts`, `comment.ts` (new)
- `src/app/services/products-api.ts`, `reviews-api.ts`, `wishlists-api.ts`, `comments-api.ts` (new)
- `src/environments/environment.ts` (your `products` and `engagement` keys only)
- `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- `AGENTS.md` (two base URL rows)

### Functional Requirements

- Create both projects with the documented resources and fields.
- Support filtering products by company, category and offer type; reviews by target; wishlists by customer; comments by product.
- Seed clearly fake development products so teammates can integrate early.

### Required UI Elements

- None.

### MockAPI / Firebase Requirements

- `environment.api.products` → `products`, `reviews`; `environment.api.engagement` → `wishlists`, `comments`.

### Dependencies on Other Members

- Ruaa — `categories`; Amani — `companies` ids; Abdallah — uid.

### Validation Rules

- Prices non-negative; quantity non-negative integer; rating range agreed.

### Edge Cases

- Unconfigured URLs; unknown ids.

### Acceptance Criteria

- [ ] Four resources exist with documented fields across two projects.
- [ ] URLs shared; services reusable by Ahmad, Ghaith, Abdallah, Lujain, Amani and Ruaa.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Step 3 of the API creation order. Many members depend on `products` — publish early.

### Files to Create or Modify

- Create: `src/app/models/product.ts`, `review.ts`, `wishlist.ts`, `comment.ts`
- Create: `src/app/services/products-api.ts`, `reviews-api.ts`, `wishlists-api.ts`, `comments-api.ts`
- Modify: `src/environments/environment.ts` (your `products` and `engagement` keys only)
- Modify: `src/app/app.config.ts` (only if `provideHttpClient()` is missing — tell the team)
- Modify: `AGENTS.md` (two base URL rows)
- Modify: `tasks/saif.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## SAI-02 — Manage Products page (company)

**Owner:** Saif (P4)
**Status:** REVIEW
**Project Brief Page(s):** 42 Manage Products

### Objective

Let companies add, edit and delete their products.

> **Brief, page 42 — Manage Products:** Add, edit, and delete products, and update prices, quantities, photos, and offer type (sale, rent, or both).

### Prerequisites

- SAI-01.
- Abdallah's company account identity (can use a test company id until ABD-05).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/saif.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/company/company-manage-products/` — `company-manage-products.ts`, `company-manage-products.html`, `company-manage-products.css` (route `/company/products`)

### Functional Requirements

- List the company's products.
- Create/edit: name, images, category, description, offer type (sale, rent or both), sale price, daily and weekly rental prices, quantity, specifications, condition, rental terms, availability.
- Delete with confirmation.

### Required UI Elements

- Dense product table, create/edit form with image URLs, offer-type selector, error states.

### MockAPI / Firebase Requirements

- CRUD `products`; read `categories`, `companies`.

### Dependencies on Other Members

- Ruaa — `categories` (prerequisite for real categories).
- Amani — company id.

### Validation Rules

- Name required; prices required for the selected offer type and non-negative; quantity non-negative integer.

### Edge Cases

- Deleting a product that has open orders/rentals (warn; rule is a team decision).
- Switching from rent to sale-only with active rentals.

### Acceptance Criteria

- [ ] CRUD works for the company's own products only.
- [ ] Data appears in Products Listing and Ruaa's Manage Products (54).
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Ahmad's Inventory (44) relies on `quantity`.

### Files to Create or Modify

- Modify: `src/app/pages/company/company-manage-products/company-manage-products.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/saif.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## SAI-03 — Products Listing page

**Owner:** Saif (P4)
**Status:** BLOCKED
Blocked by: date filter only — needs the `products.availability` shape (team decision) and rental dates (GHA-01).
**Project Brief Page(s):** 06 Products Listing

### Objective

Browse products with filters.

> **Brief, page 6 — Products Listing:** A grid displaying products, photos, names, owning companies, prices, offer type, rating, and availability. Includes filters by category, price, location, company, sale or rent, rating, and date.

### Prerequisites

- SAI-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/saif.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/marketplace/products-listing/` — `products-listing.ts`, `products-listing.html`, `products-listing.css` (route `/products`)

### Functional Requirements

- Grid of products: photo, name, company, prices, offer type, rating, availability.
- Filters: category, price, location, company, sale/rent, rating, date.
- Link to Product Details (07).

### Required UI Elements

- Photography-led product cards; 3/2/1 column grid with 24px gap; filter panel; empty and loading states.

### MockAPI / Firebase Requirements

- Read `products`, `reviews`, `categories`, `companies`.

### Dependencies on Other Members

- Ruaa — `categories`; Amani — `companies` (names, location).

### Validation Rules

- Price range min ≤ max.

### Edge Cases

- No results; product without images.

### Acceptance Criteria

- [ ] Filters combine correctly; cards link to details; responsive grid.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/marketplace/products-listing/products-listing.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/saif.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## SAI-04 — Product Details page — product information and buy/rent actions

**Owner:** Saif (P4)
**Status:** BLOCKED
Blocked by: the add-to-cart call (Buy) only — needs the cart service (Ahmad, AHM-01).
**Project Brief Page(s):** 07 Product Details

### Objective

Show a product and start the purchase or rental flows.

> **Brief, page 7 — Product Details:** Multiple photos, name, description, company, sale price, daily/weekly rental price, quantity, condition, specifications, rental terms, reviews, and similar products. Allows direct purchase or selecting rental duration and quantity and checking availability.Product Reviews, Comments & Social Engagement: Enables users to interact with products through a social-media-like experience, allowing them to post comments, reply to other users’ comments, like or react to comments, and share their experiences. The feature also includes product ratings and written reviews, helping customers make informed purchasing and rental decisions while increasing user engagement, transparency, and trust within the platform.

### Prerequisites

- SAI-01.
- Ahmad's cart service (AHM-01) for "Add to cart" (can integrate later).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/saif.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/marketplace/product-details/` — `product-details.ts`, `product-details.html`, `product-details.css` (route `/products/:id`)

### Functional Requirements

- Photos, name, description, company, condition, specifications.
- Sale price, daily/weekly rental prices, quantity, rental terms, availability.
- Buy: add to Ahmad's `carts`. Rent: link to `/rentals/details/:productId` (Ghaith).
- Similar products.
- Add to wishlist.

### Required UI Elements

- Gallery, info block, primary pill Buy/Rent buttons shown according to offer type, similar products row.

### MockAPI / Firebase Requirements

- Read `products`, `companies`; create `carts` items via Ahmad's service; create/delete `wishlists`.

### Dependencies on Other Members

- Ahmad — `carts` (integrate when AHM-01 exists).
- Ghaith — Rental Details route (exists).
- Amani — `companies`.

### Validation Rules

- Quantity positive integer ≤ stock before adding to cart.

### Edge Cases

- Out of stock; sale-only or rent-only products; unknown id.

### Acceptance Criteria

- [ ] Correct actions per offer type.
- [ ] Add to cart creates the right cart entry in Ahmad's resource.
- [ ] Rent opens Ghaith's page with the product id.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Do not implement cart or rental logic yourself — use Ahmad's and Ghaith's pieces.

### Files to Create or Modify

- Modify: `src/app/pages/marketplace/product-details/product-details.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/saif.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## SAI-05 — Product reviews, comments, replies and reactions

**Owner:** Saif (P4)
**Status:** BLOCKED
Blocked by: team decision on the `reactions` shape and rating range (provisional values used), and Abdallah's auth for the signed-in uid, guest rule and customer names.
**Project Brief Page(s):** 07 Product Details

### Objective

Add the social engagement section to Product Details.

> **Brief, page 7 — Product Details:** Multiple photos, name, description, company, sale price, daily/weekly rental price, quantity, condition, specifications, rental terms, reviews, and similar products. Allows direct purchase or selecting rental duration and quantity and checking availability.Product Reviews, Comments & Social Engagement: Enables users to interact with products through a social-media-like experience, allowing them to post comments, reply to other users’ comments, like or react to comments, and share their experiences. The feature also includes product ratings and written reviews, helping customers make informed purchasing and rental decisions while increasing user engagement, transparency, and trust within the platform.

### Prerequisites

- SAI-01, SAI-04.
- Agreed `reactions` shape and rating range.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/saif.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/marketplace/product-details/` — `product-details.ts`, `product-details.html`, `product-details.css` (route `/products/:id`)

### Functional Requirements

- Show average rating and written reviews; signed-in customers add a review.
- Post comments, reply to comments (`parentCommentId`), react to comments.

### Required UI Elements

- Rating summary block, review list/form, threaded comments with reply and reaction controls.

### MockAPI / Firebase Requirements

- `reviews` (`targetType` for products), `comments`.

### Dependencies on Other Members

- Abdallah — signed-in uid and profile names.

### Validation Rules

- Rating within range; non-empty text with length limit.

### Edge Cases

- Reply to a deleted comment; guest user tries to post.

### Acceptance Criteria

- [ ] Reviews and threaded comments persist and display correctly.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Amani's My Reviews (40) edits the same `reviews`.

### Files to Create or Modify

- Modify: `src/app/pages/marketplace/product-details/product-details.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/saif.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## SAI-06 — Compare Products page

**Owner:** Saif (P4)
**Status:** BLOCKED
Blocked by: company names only — needs Amani's `companies` data (sample companies used).
**Project Brief Page(s):** 08 Compare Products

### Objective

Compare products side by side.

> **Brief, page 8 — Compare Products:** Compare products from different companies by price, specifications, size, rating, rental price, and availability.

### Prerequisites

- SAI-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/saif.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/marketplace/compare-products/` — `compare-products.ts`, `compare-products.html`, `compare-products.css` (route `/products/compare`)

### Functional Requirements

- Select products (e.g. from listing/details).
- Compare price, specifications, size, rating, rental price and availability.

### Required UI Elements

- Comparison table with remove-from-compare actions; empty state.

### MockAPI / Firebase Requirements

- Read `products`, `reviews`, `companies`.

### Dependencies on Other Members

- Amani — `companies`.

### Validation Rules

- Maximum number of compared products (team/UX decision).

### Edge Cases

- Products with different specification keys.

### Acceptance Criteria

- [ ] Selected products compare correctly; links to details work.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/marketplace/compare-products/compare-products.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/saif.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## SAI-07 — Wishlist page

**Owner:** Saif (P4)
**Status:** BLOCKED
Blocked by: service/venue/catering cards need Lujain's data and agreed `itemType` values; signed-in uid needs Abdallah's auth.
**Project Brief Page(s):** 09 Wishlist

### Objective

Show and manage saved products and services.

> **Brief, page 9 — Wishlist:** View saved products and services for later reference.

### Prerequisites

- SAI-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/saif.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/marketplace/wishlist/` — `wishlist.ts`, `wishlist.html`, `wishlist.css` (route `/wishlist`)

### Functional Requirements

- List saved items for the customer (products and services, by `itemType`).
- Remove items; open details.

### Required UI Elements

- Saved item cards, remove action, empty state.

### MockAPI / Firebase Requirements

- Read/delete `wishlists`; read `products`, `services`, `venues`, `catering`.

### Dependencies on Other Members

- Lujain — service/venue/catering records; Abdallah — uid.

### Validation Rules

- No duplicates.

### Edge Cases

- Saved item deleted by its owner.

### Acceptance Criteria

- [ ] Saved items from both Saif's and Lujain's pages appear and can be removed.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Lujain's detail pages write to the same `wishlists`.

### Files to Create or Modify

- Modify: `src/app/pages/marketplace/wishlist/wishlist.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/saif.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## SAI-08 — Advanced Search page

**Owner:** Saif (P4)
**Status:** BLOCKED
Blocked by: service/venue/catering results need Lujain (LUJ-01), real companies need Amani (AMA-01), categories need Ruaa; "popularity" is a team decision (review count used).
**Project Brief Page(s):** 10 Advanced Search

### Objective

Search products, services and companies with filters and sorting.

> **Brief, page 10 — Advanced Search:** Search for products, services, and companies using multiple filters and sort results by price, rating, and popularity.

### Prerequisites

- SAI-01.
- Lujain LUJ-01, Amani AMA-01 (can add result types incrementally).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/saif.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/marketplace/advanced-search/` — `advanced-search.ts`, `advanced-search.html`, `advanced-search.css` (route `/search`)

### Functional Requirements

- Single search across products, services/venues/catering and companies.
- Multiple filters; sort by price, rating, popularity (popularity definition is a team decision).

### Required UI Elements

- Search field, result-type tabs, filters, sort selector, result list.

### MockAPI / Firebase Requirements

- Read `products`, `services`, `venues`, `catering`, `packages`, `companies`, `categories`, `reviews`.

### Dependencies on Other Members

- Lujain, Amani, Ruaa (later integration).

### Validation Rules

- Empty query handling.

### Edge Cases

- No results; very broad query.

### Acceptance Criteria

- [ ] Results from each resource type link to the correct details page.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Home Page (01) global search leads here.

### Files to Create or Modify

- Modify: `src/app/pages/marketplace/advanced-search/advanced-search.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/saif.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## SAI-09 — Home Page

**Owner:** Saif (P4)
**Status:** BLOCKED
Blocked by: categories (Ruaa), featured companies (Amani) and venue/service/catering/package rows (Lujain) are not connected; shared header/footer and "most requested" are team decisions.
**Project Brief Page(s):** 01 Home Page

### Objective

Build the public home page.

> **Brief, page 1 — Home Page:** Navigation bar, logo, section links, login and sign-up buttons, global search, platform overview, equipment categories, products for sale and rent, venues, services, food and catering, packages, most requested products, featured companies, offers and reviews, AI section, and contact links.

### Prerequisites

- SAI-01, SAI-03.
- Team decision on who builds the shared header/footer.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/saif.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/public/home/` — `home.ts`, `home.html`, `home.css` (route `/`)

### Functional Requirements

- Navbar content, logo, section links, Login/Register buttons, global search.
- Platform overview, equipment categories, products for sale and rent, most requested products, venues, services, catering, packages, featured companies, offers and reviews, contact links.
- No AI section (deferred).

### Required UI Elements

- Hero, category grid, product and service rows, featured companies, reviews, contact links — following DESIGN.md (white browsing surfaces, dark sections only for featured highlights).

### MockAPI / Firebase Requirements

- Read `products`, `reviews`, `categories`, `companies`, `services`, `venues`, `catering`, `packages`.

### Dependencies on Other Members

- Ruaa, Amani, Lujain (later integration; sections can appear as data arrives).

### Validation Rules

- Search input trimmed; empty search handled.

### Edge Cases

- Empty sections when a resource has no data.

### Acceptance Criteria

- [ ] All brief sections except AI present; responsive; links work.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- Use Amani's and Lujain's data through their services.

### Files to Create or Modify

- Modify: `src/app/pages/public/home/home.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/saif.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## SAI-10 — About Us page

**Owner:** Saif (P4)
**Status:** REVIEW
**Project Brief Page(s):** 02 About Us

### Objective

Explain the platform.

> **Brief, page 2 — About Us:** Overview of the platform, its goals, user types, products and services, how it simplifies buying and renting equipment, and the role of artificial intelligence.

### Prerequisites

- None — can start immediately.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/saif.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/public/about/` — `about.ts`, `about.html`, `about.css` (route `/about`)

### Functional Requirements

- Purpose and goals, user types, products and services, how buying/renting/booking work.
- Leave out AI content for now.

### Required UI Elements

- Static content sections per DESIGN.md.

### MockAPI / Firebase Requirements

- None.

### Dependencies on Other Members

- None.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- None beyond the shared limitations of MockAPI.

### Acceptance Criteria

- [ ] Content covers the brief items (except AI); responsive.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- None beyond reusing the shared services listed above.

### Files to Create or Modify

- Modify: `src/app/pages/public/about/about.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/saif.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

---

## SAI-11 — Contact Us page

**Owner:** Saif (P4)
**Status:** BLOCKED
Blocked by: saving messages needs Ruaa's Administration API and `contactMessages` service (RUA-01); real contact details are not decided.
**Project Brief Page(s):** 03 Contact Us

### Objective

Contact form saved to Ruaa's `contactMessages`, plus details and FAQs.

> **Brief, page 3 — Contact Us:** A form including name, email, subject, and message, along with contact details and Frequently Asked Questions (FAQs).

### Prerequisites

- Ruaa's Administration API (RUA-01).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/saif.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/public/contact/` — `contact.ts`, `contact.html`, `contact.css` (route `/contact`)

### Functional Requirements

- Form: name, email, subject, message; save with `date`.
- Contact details and FAQs.

### Required UI Elements

- Form with error states and success message; FAQ list.

### MockAPI / Firebase Requirements

- Create `contactMessages` via Ruaa's service (`environment.api.admin`).

### Dependencies on Other Members

- Ruaa — `contactMessages` (prerequisite for saving).

### Validation Rules

- All fields required; valid email; message length limit.

### Edge Cases

- Double submit; API not configured.

### Acceptance Criteria

- [ ] Valid messages are stored; invalid input shows errors.
- [ ] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [ ] Loading, empty and error states are handled.
- [ ] Layout is responsive and uses design-system tokens only.
- [ ] `npm run build` succeeds.

### Integration Requirements

- No admin page for messages (PDF).

### Files to Create or Modify

- Modify: `src/app/pages/public/contact/contact.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/saif.md` — this task's **Status** line only

### Completion Checklist

- [ ] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [ ] Only this task's scope was implemented; no other member's files or contracts changed.
- [ ] Every acceptance criterion above verified.
- [ ] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [ ] `npm run build` run successfully (and tests, if the team has added them).
- [ ] Status updated to `REVIEW` (or `BLOCKED`), and coordination notes sent to the affected members.

## G. Development Order

1. **Start now (others depend on you):** SAI-01 and seed products early, then SAI-02 Manage Products.
2. SAI-03 → SAI-04 → SAI-05 → SAI-06 → SAI-07 → SAI-08.
3. SAI-09, SAI-10 any time (SAI-09 sections fill in as teammates' data arrives); SAI-11 after Ruaa's RUA-01.

You can start without waiting for others: build against the documented contracts and integrate when the owner's service is published. Mark a task `BLOCKED` only when it truly cannot progress.

## H. Final Completion Checklist

- [ ] All 9 assigned pages implemented and placeholders removed.
- [ ] All required functionality in tasks SAI-01 … SAI-11 completed.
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
