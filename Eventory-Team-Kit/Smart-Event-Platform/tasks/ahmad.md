# Ahmad (P1) — Purchase, Cart & Inventory

> **Authoritative task file for Ahmad.** Task status is tracked **only** in the `**Status:**` line of each task below. Workflow: [`docs/ai-workflow.md`](../docs/ai-workflow.md) · Prompt: [`docs/ai-task-prompt.md`](../docs/ai-task-prompt.md) · Index: [`tasks/README.md`](README.md)

## A. Member Overview

| Item | Value |
|---|---|
| Member | Ahmad (the team allocation lists first names) |
| Member ID | P1 |
| Task prefix | `AHM-` |
| Responsibility | Purchase, Cart & Inventory |
| Assigned pages | 30–35, 44, 48 (**8 pages**) |
| Tasks | 10 (AHM-01 … AHM-10) |
| Owned MockAPI projects | Commerce API (`commerce`) |
| Owned resources | `carts`, `orders` |

**Owned features (PDF):** Cart, quantities, prices and delivery fees; mock payment and order confirmation; order tracking and status updates for companies; managing available, sold and rented stock in coordination with Ghaith.

**Expected final deliverables:** Working cart, checkout, mock payment, order confirmation and order history pages; company inventory and order management; the Commerce API with shared `carts`/`orders` services.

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
| 30 | Shopping Cart | `/cart` | `src/app/pages/commerce/shopping-cart/` | Customer (signed in) | [AHM-02](#ahm-02--shopping-cart-page) | Placeholder |
| 31 | Checkout | `/checkout` | `src/app/pages/commerce/checkout/` | Customer (signed in) | [AHM-03](#ahm-03--checkout-page) | Placeholder |
| 32 | Payment | `/payment` | `src/app/pages/commerce/payment/` | Customer (signed in) | [AHM-04](#ahm-04--mock-payment-page) | Placeholder |
| 33 | Order Confirmation | `/orders/confirmation/:id` | `src/app/pages/commerce/order-confirmation/` | Customer (signed in) | [AHM-05](#ahm-05--order-confirmation-page) | Placeholder |
| 34 | My Orders | `/account/orders` | `src/app/pages/commerce/my-orders/` | Customer (signed in) | [AHM-06](#ahm-06--my-orders-page) | Placeholder |
| 35 | Order Details | `/account/orders/:id` | `src/app/pages/commerce/order-details/` | Customer (signed in) | [AHM-07](#ahm-07--order-details-page) | Placeholder |
| 44 | Inventory Management | `/company/inventory` | `src/app/pages/company/company-inventory-management/` | Company / Service provider | [AHM-08](#ahm-08--inventory-management-page) | Placeholder |
| 48 | Manage Orders | `/company/orders` | `src/app/pages/company/company-manage-orders/` | Company / Service provider | [AHM-09](#ahm-09--manage-orders-page-company) | Placeholder |

## D. Owned MockAPI Resources

The Commerce project is configured in `environment.api.commerce`. The [Commerce resource reference](../docs/mockapi-resources.md#commerce-api--p1-ahmad-apicommerce) records the field types and service methods authorized by Ahmad on 2026-12-08.

### `carts` — Commerce API

| Item | Value |
|---|---|
| Project | Commerce API |
| Base URL key | `environment.api.commerce` |
| Endpoints | `{api.commerce}/carts`, `{api.commerce}/carts/:id` |
| Purpose | Items a customer intends to buy or hand off to the rental flow. |
| Relationships | `customerId` → Firebase uid (`users.firebaseUid`); items reference `products` ids. |
| Expected CRUD | Create/Update: Product Details (07, Saif) adds items, Shopping Cart (30) edits quantities. Read: 30, 31. Delete: 30 removes items; cleared after a successful order (32). |
| Validation | Quantity is a positive integer not above the product's available stock; rental dates (if any) are valid and end after start. |
| Notes | One sale or rental selection per record. Rental records use one date range per record and hand off to Rental Checkout. |

| Field | Type |
|---|---|
| `id` | string — generated by MockAPI |
| `customerId` | string — Firebase uid |
| `createdAt` | ISO date-time — generated by MockAPI |
| `items` | array of `{ productId, quantity }` |
| `quantity` | positive integer — sum of item quantities |
| `type` | `sale` or `rent` |
| `rentalDates` | null for sales; `{ startDate, endDate }` for rentals |

### `orders` — Commerce API

| Item | Value |
|---|---|
| Project | Commerce API |
| Base URL key | `environment.api.commerce` |
| Endpoints | `{api.commerce}/orders`, `{api.commerce}/orders/:id` |
| Purpose | Completed purchase transactions with mock payment. |
| Relationships | `customerId` → Firebase uid; items reference `products` (and their `companyId`); `eventId` → `events`. |
| Expected CRUD | Create: Payment (32). Read: 33, 34, 35 (customer), 41, 44, 48, 49 (company), 51, 57, 59 (admin), 28 (event details). Update status: Manage Orders (48). Delete: none (cancel through status). |
| Validation | Total is a non-negative number; address present; status is one of the agreed values; never real card data. |
| Notes | `payment` holds a mock summary only, never real card data. Status values: `pending`, `confirmed`, `shipped`, `delivered`, `cancelled`. |

| Field | Type |
|---|---|
| `id` | string — generated by MockAPI |
| `customerId` | string — Firebase uid |
| `createdAt` | ISO date-time — generated by MockAPI |
| `items` | array of `{ productId, companyId, productName, quantity, unitPrice }` from one seller |
| `totalPrice` | number — JOD |
| `address` | `{ line1, city, line2? }` |
| `payment` | `{ method }` with `mockCard` or `cashOnDelivery` |
| `status` | order status — starts at `pending` |
| `eventId` | `events` MockAPI id or null, optional |

## E. External Dependencies

Reuse these through their owners' services and endpoints. **Never create a duplicate resource, a local copy, or an alternative contract.** While waiting, build against the documented fields with temporary in-component samples and delete them when integrating.

| Resource / feature | Responsible member | Purpose | Expected data contract | Environment configuration | Timing |
|---|---|---|---|---|---|
| `products` | P4 Saif | Read names, prices, images and `quantity`; items reference product ids | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`products`) | `environment.api.products` | Prerequisite for real data (start with in-component samples) |
| `rentals` | P2 Ghaith | Rented quantities for inventory; rental items decision | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`rentals`) | `environment.api.rentals` | Integrate later (AHM-08) |
| `users` | P3 Abdallah | Customer profile, delivery addresses | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`users`) | `environment.api.auth` | Integrate later (AHM-03) |
| `companies` | P6 Amani | Seller names, company filtering | Fields in [mockapi-resources.md](../docs/mockapi-resources.md) (`companies`) | `environment.api.companies` | Integrate later |
| Authentication service (current Firebase uid, guards) | P3 Abdallah | Identify the customer (`customerId`) and protect pages | [shared-contracts.md](../docs/shared-contracts.md) (Firebase section) | Firebase (`firebase/web-config.json`) via Abdallah's service | Integrate later; use a test uid until ABD-02 |

**Cross-member handoffs:**

- **Saif (P4):** Product Details (07) adds purchasable items to your `carts`. You read `products` for prices and stock; never copy products into your own API.
- **Ghaith (P2):** agree how rental items in the cart (`carts.type`, `rentalDates`) hand off to Rental Checkout (12), and make Inventory Management (44) count approved rentals.
- **Abdallah (P3):** `customerId` is the Firebase uid from his auth flow. `orders.eventId` links an order to one of his `events`.
- **Amani (P6):** her Dashboard Home (41), Financial Reports (49) and My Profile (38) read your `orders`. Addresses from My Addresses (39) feed your Checkout (31).
- **Ruaa (P7):** Admin Dashboard Home (51), Manage Orders & Rentals (57) and Reports & Analytics (59) read your `orders`.

## F. Detailed Development Tasks

| ID | Title | Pages |
|---|---|---|
| [AHM-01](#ahm-01--commerce-api-project-models-and-data-access) | Commerce API project, models and data access | 30, 31, 32, 33, 34, 35, 44, 48 (supporting) |
| [AHM-02](#ahm-02--shopping-cart-page) | Shopping Cart page | 30 |
| [AHM-03](#ahm-03--checkout-page) | Checkout page | 31 |
| [AHM-04](#ahm-04--mock-payment-page) | Mock Payment page | 32 |
| [AHM-05](#ahm-05--order-confirmation-page) | Order Confirmation page | 33 |
| [AHM-06](#ahm-06--my-orders-page) | My Orders page | 34 |
| [AHM-07](#ahm-07--order-details-page) | Order Details page | 35 |
| [AHM-08](#ahm-08--inventory-management-page) | Inventory Management page | 44 |
| [AHM-09](#ahm-09--manage-orders-page-company) | Manage Orders page (company) | 48 |
| [AHM-10](#ahm-10--purchase-flow-integration-check) | Purchase flow integration check | 30, 31, 32, 33, 34, 35, 44, 48 (supporting) |

## AHM-01 — Commerce API project, models and data access

**Owner:** Ahmad (P1)
**Status:** REVIEW
**Project Brief Page(s):** 30 Shopping Cart, 31 Checkout, 32 Payment, 33 Order Confirmation, 34 My Orders, 35 Order Details, 44 Inventory Management, 48 Manage Orders (supporting task)

### Objective

Create the Commerce MockAPI project (`carts`, `orders`) and the single data-access layer every page (yours and teammates') uses for these resources.

### Prerequisites

- Ahmad authorized the Commerce nested shapes, order status values and company filtering on 2026-12-08. See the [Commerce contract](../AGENTS.md#commerce-contract-ahm-01-authorized-by-ahmad-on-2026-12-08).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ahmad.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- `src/app/models/cart.ts` and `src/app/models/order.ts` (interfaces using the agreed field names) (new)
- `src/app/services/carts-api.ts` and `src/app/services/orders-api.ts` (data access reading `environment.api.commerce`) (new)
- `src/environments/environment.ts` (your `commerce` key only)
- `src/app/app.config.ts` (only if `provideHttpClient()` is not registered yet — tell the team)
- `AGENTS.md` (MockAPI base URL table row for Commerce)

### Functional Requirements

- Create the Commerce project on mockapi.io with resources `carts` and `orders` using exactly the documented field names.
- Expose read, create, update and delete operations needed by pages 30–35, 44 and 48, plus the cart operations Saif needs from Product Details (07).
- Support filtering by `customerId` (customer pages) and the agreed way of filtering by company (Manage Orders, Inventory, company reports).
- Add a small amount of clearly fake test data for development (no real people, no real payment data).

### Required UI Elements

- None (data layer only).

### MockAPI / Firebase Requirements

- Commerce API → `carts`, `orders` via `environment.api.commerce`.
- Do not hard-code the URL anywhere else.

### Dependencies on Other Members

- Abdallah — Firebase uid contract for `customerId` (prerequisite for real customer filtering; use a test uid until auth exists).
- Saif — `products` ids referenced by items (can integrate later).

### Validation Rules

- Reject non-positive quantities and negative totals before sending.
- Order `status` limited to the agreed values.

### Edge Cases

- Empty base URL (not configured) must fail with a clear developer-facing message, not a crash loop.
- MockAPI returns 404 for missing ids — callers must be able to show "not found".
- Concurrent edits are not atomic; re-fetch before status changes.

### Acceptance Criteria

- [x] Commerce project exists with exactly `carts` and `orders` and the documented fields.
- [x] Base URL is filled in `environment.ts` and the AGENTS.md table, and shared with the team.
- [x] Models match docs/mockapi-resources.md field names.
- [x] Teammates can import the services without duplicating them.
- [x] `npm run build` succeeds.

### Integration Requirements

- Announce the service names and methods to Saif (cart from Product Details), Amani (reports), Ruaa (monitoring) and Ghaith (inventory/cart rental decision).

### Files to Create or Modify

- Create: `src/app/models/cart.ts` and `src/app/models/order.ts` (interfaces using the agreed field names)
- Create: `src/app/services/carts-api.ts` and `src/app/services/orders-api.ts` (data access reading `environment.api.commerce`)
- Modify: `src/environments/environment.ts` (your `commerce` key only)
- Modify: `src/app/app.config.ts` (only if `provideHttpClient()` is not registered yet — tell the team)
- Modify: `AGENTS.md` (MockAPI base URL table row for Commerce)
- Modify: `tasks/ahmad.md` — this task's **Status** line only

### Completion Checklist

- [x] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [x] Only this task's scope was implemented; no other member's files or contracts changed.
- [x] Every acceptance criterion above verified.
- [x] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [x] `npm run build` run successfully (and tests, if the team has added them).
- [x] Status updated to `REVIEW`. The [Commerce service handoff](../docs/mockapi-resources.md#commerce-api--p1-ahmad-apicommerce) is included on Ahmad’s team-repository branch.

---

## AHM-02 — Shopping Cart page

**Owner:** Ahmad (P1)
**Status:** REVIEW
**Project Brief Page(s):** 30 Shopping Cart

### Objective

Implement the customer shopping cart.

> **Brief, page 30 — Shopping Cart:** View products, quantities, prices, and total with ability to edit quantities or remove items. Displays rental duration details for rented items according to cart rules.

### Prerequisites

- AHM-01 (cart data access).
- Saif's product data contract (`products`).
- Abdallah's customer identity (Firebase uid) — use a test uid until available.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ahmad.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/commerce/shopping-cart/` — `shopping-cart.ts`, `shopping-cart.html`, `shopping-cart.css` (route `/cart`)

### Functional Requirements

- Display the signed-in customer's cart items with product name, image, unit price, quantity and line total.
- Update quantities and remove items.
- Show rental dates and duration for rental items (per the agreed cart/rental decision).
- Calculate and display the cart total in JOD.
- Navigate to Checkout (31).

### Required UI Elements

- Cart item list or table with quantity controls and remove action.
- Order summary block with total and a primary pill "Checkout" button.
- Empty-cart state with a link to Products Listing (06).
- Loading and error states.

### MockAPI / Firebase Requirements

- Read/update/delete `carts`; read `products` for price and stock.

### Dependencies on Other Members

- Saif — `products` (price, quantity, images).
- Ghaith — rental checkout consumes the selected Commerce rental cart.
- Abdallah — current user uid.

### Validation Rules

- Quantity is a positive integer and not above available stock.
- Rental end date after start date.

### Edge Cases

- Product deleted or out of stock after being added.
- Price changed since the item was added.
- Customer not signed in (behaviour depends on Abdallah's guards).

### Acceptance Criteria

- [x] Cart items display correctly with totals.
- [x] Quantities can be updated; invalid quantities are rejected with the design-system error state.
- [x] Items can be removed.
- [x] Totals are correct in JOD.
- [x] Rental details display when applicable.
- [x] Checkout navigation works.
- [x] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [x] Loading, empty and error states are handled.
- [x] Layout is responsive and uses design-system tokens only.
- [x] `npm run build` succeeds.

### Integration Requirements

- Product Details (07) adds records through `CartsApi` using the current customer's Firebase uid. Shopping Cart reads those same records. Product Details and auth remain owned by Saif and Abdallah.
- Until ABD-02 is available, run `npm start` and open `/cart?cartTestUid=ahm02-<unique-id>` using an isolated Commerce fixture with the same `customerId`. Use the documented cart fields and real Products API IDs. Remove the fixture when finished. The query parameter is accepted only in a development build and only for the `ahm02-` test namespace. Without a UID the page presents the sign-in link. Replace the test UID lookup with Abdallah's authenticated Firebase uid when the auth service is available.
- Replace the page-local read-only Products adapter with Saif's `ProductsApi` when it lands. Cart pricing and availability use fresh catalog reads. Rental estimates use the daily rate times quantity and elapsed calendar days. Rental Checkout calculates final pricing and validates date-specific availability.
- Purchase Checkout opens `/checkout` for sale records. Rental Checkout opens `/rentals/checkout?cartId=<Commerce cart id>` for the selected rental record. The receiving page should load that record through `CartsApi` and check the customer uid before use.

### Files to Create or Modify

- Modify: `src/app/pages/commerce/shopping-cart/shopping-cart.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ahmad.md` — this task's **Status** line only

### Completion Checklist

- [x] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [x] Only AHM-02 and the explicitly authorized shared URL configuration were changed. Other members’ implementations and contracts were preserved.
- [x] Every acceptance criterion above verified.
- [x] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [x] `npm run build` run successfully (and tests, if the team has added them).
- [x] Status updated to `REVIEW` and integration handoff documented above for Saif, Abdallah and Ghaith.

---

## AHM-03 — Checkout page

**Owner:** Ahmad (P1)
**Status:** REVIEW
**Project Brief Page(s):** 31 Checkout

### Objective

Show the order summary and collect delivery details before payment.

> **Brief, page 31 — Checkout:** Order summary, customer details, delivery address, and final costs.

### Prerequisites

- AHM-02.
- Amani's My Addresses (39) / `users.addresses` shape (can start with manual address entry fields matching the agreed shape).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ahmad.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/commerce/checkout/` — `checkout.ts`, `checkout.html`, `checkout.css` (route `/checkout`)

### Functional Requirements

- Order summary: products, quantities, prices.
- Customer details and delivery address selection.
- Final costs including a 3 JOD delivery fee per seller (authorized by Ahmad).
- Continue to Payment (32) only when valid.

### Required UI Elements

- Summary block, customer details block, address selector/form, cost breakdown, primary pill "Continue to payment".

### MockAPI / Firebase Requirements

- Read `carts`, `products`; read `users` profile (Abdallah's resource) for name, email, phone and addresses.

### Dependencies on Other Members

- Abdallah — `users` profile lookup by `firebaseUid`.
- Amani — address management UI (39).
- Saif — `products`.

### Validation Rules

- Required address fields; valid email and phone; quantities still valid.

### Edge Cases

- Cart empty on arrival.
- No saved address.
- Stock changed between cart and checkout.

### Acceptance Criteria

- [x] Summary and costs match the cart.
- [x] Invalid details block continuation with visible errors.
- [x] Valid details lead to Payment.
- [x] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [x] Loading, empty and error states are handled.
- [x] Layout is responsive and uses design-system tokens only.
- [x] `npm run build` succeeds.

### Integration Requirements

- Read Abdallah's profile using `environment.api.auth` (which includes `/auth`) and exact `firebaseUid` matching. The live sample has an empty `addresses` array. Checkout reads address entries matching `OrderAddress` with an optional display label. Other entries or missing profiles use manual entry. Amani owns the final saved-address schema.
- Cart and Checkout share the same line-pricing and temporary read-only Products adapter. Replace the profile and product reads with the owners' services when available. The Cart → Checkout link preserves the development-only `cartTestUid`, accepted for isolated `ahm02-` and `ahm03-` fixtures. Replace the UID resolver in Cart, Checkout and the Payment guard when Firebase auth lands.
- Payment should read `CheckoutSession.read(customerId)`. The 15-minute, in-memory snapshot contains validated contact and delivery details, the cart items and source record IDs, and item and total amounts grouped by seller. Revalidate the snapshot against fresh cart and catalog data before creating orders or clearing items. Clear it on payment completion or account changes. Direct access or refresh without a matching snapshot returns to Checkout. An unresolved payment journal can reopen Payment for recovery, as documented in AHM-04.
- AHM-03 is read-only on shared APIs. No orders are created or cart items cleared here.

### Verification

- Desktop (1440 px) and mobile (390 px) browser checks covered live cart, Products and Users reads; saved and manual addresses; valid and invalid form submissions; and separate purchase and rental selections.
- Tested current pricing, a price change, out-of-stock and missing products, subtotal and the 3 JOD per-seller delivery calculation, navigation to Payment and redirect on refresh, empty/loading/error states, and retry.
- Removed the isolated Commerce carts and Users profile. Compared original carts, profiles and orders with their pre-test snapshots. Verified the page made no write requests.
- Passed the Angular build, TypeScript and Git diff checks. Focused automated checks covered seller grouping and fils arithmetic, invalid quantities and totals, and checkout-session identity, expiration and clearing.

### Files to Create or Modify

- Modify: `src/app/pages/commerce/checkout/checkout.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ahmad.md` — this task's **Status** line only

### Completion Checklist

- [x] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [x] Only this task's scope was implemented; no other member's files or contracts changed.
- [x] Every acceptance criterion above verified.
- [x] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [x] `npm run build` run successfully (and tests, if the team has added them).
- [x] Status updated to `REVIEW` and the handoff to AHM-04, Abdallah, Amani and Saif is documented above.

---

## AHM-04 — Mock Payment page

**Owner:** Ahmad (P1)
**Status:** REVIEW
**Project Brief Page(s):** 32 Payment

### Objective

Simulate payment and create the order — no real payment gateway.

> **Brief, page 32 — Payment:** Choose payment method and execute a mock payment without requiring a real payment gateway.

### Prerequisites

- AHM-03.
- Agreed `orders.payment` mock-summary shape and initial order status.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ahmad.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/commerce/payment/` — `payment.ts`, `payment.html`, `payment.css` (route `/payment`)

### Functional Requirements

- Let the customer choose a payment method (mock).
- Simulate success and failure outcomes.
- On success, create one pending `orders` record per seller, remove purchased quantities from the sale cart, and open Order Confirmation (33).
- On failure, keep the cart and show a retry option.

### Required UI Elements

- Payment method options, order total, primary pill "Pay" button, clear "mock payment" note, failure message.

### MockAPI / Firebase Requirements

- Create `orders`; update/delete `carts`.

### Dependencies on Other Members

- Abdallah — customer uid.
- Ahmad/Ghaith decision on rental payments.

### Validation Rules

- Never collect or store real card numbers, CVV or bank details; any card-like input is mock and not persisted.

### Edge Cases

- Double-click on Pay (avoid duplicate orders).
- Network failure after the order is created.

### Acceptance Criteria

- [x] No real payment data is requested or stored.
- [x] Successful mock payment creates exactly one order per seller and opens the existing confirmation route.
- [x] Failed mock payment does not create an order.
- [x] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [x] Loading, empty and error states are handled.
- [x] Layout is responsive and uses design-system tokens only.
- [x] `npm run build` succeeds.

### Integration Requirements

- The development-only **Simulate a failed payment** checkbox rejects the next valid submission before any write. Leaving it unchecked simulates success for either `mockCard` or `cashOnDelivery`. The payload contains the selected mock method only, starts at `pending`, and uses null `eventId`.
- Ahmad authorized optional `orders.checkoutRef` for AHM-04. A tab-scoped recovery journal stores the reference, seller totals, source cart items and write progress in session storage. Contact and delivery details stay in the customer-scoped, 15-minute CheckoutSession. After refresh the journal can reconcile and clean up placed orders. Remaining items require a fresh checkout approval if the approved snapshot is unavailable or the quote changed.
- The authorized [Stripe Sandbox extension](../docs/stripe-sandbox.md) keeps verified Stripe attempts on the local server across hosted Checkout redirects. Mock Card and Cash on Delivery still use their existing recovery flow. Verified live Sandbox JOD and USD presentment, successful and declined test cards, cancellation, multi-seller fulfillment, signed webhooks, replay, and interrupted order and cart writes. The signed-in browser test used Firebase emulators and isolated live MockAPI records. RUA-05 remains the separate AHM-10 blocker.
- A retry looks up the customer and reference before it continues. Confirmed seller orders are skipped. A definite rejection can be retried. If the outcome is ambiguous and no match appears, **Check order status** looks up that order again without resending it. MockAPI offers no uniqueness constraint, transaction, or guarantee across tabs or devices.
- Cleanup re-reads only the affected purchase carts and subtracts confirmed quantities. Added quantities and unrelated items are retained. If a response is lost, the journal compares the current cart to the saved before/after items. When the two cannot be reconciled safely because of later edits, it preserves the current cart and marks it for review. Empty purchase carts are deleted. Rentals and Saif's product stock are outside this flow. AHM-08 handles sales stock updates with Ghaith.
- AHM-05 receives `/orders/confirmation/:id`, using the first confirmed order ID. Multi-seller payments include all IDs as repeated `orderIds` query parameters. `cartReview=1` flags preserved cart edits that need review. Confirmation should verify all order IDs belong to the signed-in customer. A partial checkout returned for review lists previously confirmed order IDs.
- Until Firebase integration lands, Payment and its guard use the same development test UID as Cart and Checkout. The workflow reads the live Products catalog and uses Checkout's fils-based totals with 3 JOD delivery per seller.

### Verification

- Desktop (1440 px) and mobile (390 px) browser checks passed for both mock methods, single- and multi-seller totals, preparation of confirmation URLs, simulated failure, slow response and double-click protection.
- Verified that retries preserved the first seller order after a partial failure, recovered a committed order with a lost response after refresh, and used lookup-only recovery for an ambiguous response without a matching order.
- Tested price and stock changes, direct access and checkout expiry. Recovery after a partial payment and refresh removed the placed seller’s quantities and returned the remaining seller to Checkout.
- Verified recovery for unapplied and applied cart writes with failed responses, including preservation of new items and quantities and rental cart records. Removed all isolated fixtures and compared the original carts and orders with their pre-test snapshots.
- Angular build, TypeScript and Git diff checks passed. The repo has no configured automated test command.

### Files to Create or Modify

- Modify: `src/app/pages/commerce/payment/payment.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ahmad.md` — this task’s status, criteria, and handoff

### Completion Checklist

- [x] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [x] Only this task's scope was implemented; no other member's files or contracts changed.
- [x] Every acceptance criterion above verified.
- [x] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [x] `npm run build` run successfully (and tests, if the team has added them).
- [x] Status updated to `REVIEW` and the handoff for AHM-05 and AHM-08 is documented above.

---

## AHM-05 — Order Confirmation page

**Owner:** Ahmad (P1)
**Status:** REVIEW
**Project Brief Page(s):** 33 Order Confirmation

### Objective

Confirm a successful purchase.

> **Brief, page 33 — Order Confirmation:** Success message, order number, and purchase details.

### Prerequisites

- AHM-04.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ahmad.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/commerce/order-confirmation/` — `order-confirmation.ts`, `order-confirmation.html`, `order-confirmation.css` (route `/orders/confirmation/:id`)

### Functional Requirements

- Load the order by the route `id`.
- Show the recorded purchase, order numbers and dates, current status, mock payment method, delivery address, and JOD totals. Give cancelled orders their own status and heading.
- Link to My Orders (34).

### Required UI Elements

- Success heading, order number, items summary, total, links.

### MockAPI / Firebase Requirements

- Read `orders` by id; read `products`/`companies` for display names.

### Dependencies on Other Members

- Saif — `products`; Amani — `companies`.

### Validation Rules

- Route id present.

### Edge Cases

- Unknown id (`demo-id`) shows a not-found state.
- Order belongs to another customer.

### Acceptance Criteria

- [x] Correct order is shown after payment.
- [x] Unknown ids show a clear not-found state.
- [x] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [x] Loading, empty and error states are handled.
- [x] Layout is responsive and uses design-system tokens only.
- [x] `npm run build` succeeds.

### Integration Requirements

- The read-only page uses `OrdersApi.getById` and checks the current customer before rendering. It loads all valid matching orders through `OrdersApi.listByCheckout`, deduplicates by order ID, treats `orderIds` as hints, and uses `cartReview=1` to offer a Cart review link. Older individual orders work directly without a checkout reference or session.
- Ahmad authorized use of the stored snapshot for historical prices and quantities. Compute subtotals in fils and derive delivery from the stored total minus subtotal. A negative difference is presented as a recorded adjustment with unknown delivery. The 3 JOD rule still applies when creating new orders. Cancelled records keep their recorded total and status.
- Optional images use Saif's Products data. Amani's Companies endpoint is optional and the recorded seller ID is the fallback. Without Abdallah's Firebase service, the page uses the Commerce development UID resolver. The customer check protects display in the app; MockAPI does not provide server-side authorization.

### Verification

- Desktop and mobile browser tests used isolated orders from both mock payment methods, with single- and multi-seller checkout and actual Payment navigation. Verified order numbers, dates, individual statuses, per-seller delivery and totals, combined totals, Cart review, and other navigation links.
- Verified direct links and refresh, matching checkout sibling lookup, duplicate and manipulated IDs, cross-customer access, missing/invalid/unknown IDs, bad records, and primary and sibling-load failure and retry.
- Verified historical snapshots after a catalog change, deleted-product and missing-Companies fallbacks, mixed and all-cancelled receipts, and historical fees and adjustments.
- Removed isolated carts and orders and verified pre-existing records matched their snapshots. The Angular build, TypeScript, and Git diff checks passed. The repository has no configured test command.

### Files to Create or Modify

- Modify: `src/app/pages/commerce/order-confirmation/order-confirmation.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ahmad.md` — this task’s status, criteria, and verification notes

### Completion Checklist

- [x] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [x] Only this task's scope was implemented; no other member's files or contracts changed.
- [x] Every acceptance criterion above verified.
- [x] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [x] `npm run build` run successfully (and tests, if the team has added them).
- [x] Status updated to `REVIEW` and the integration decisions and verification are documented above.

---

## AHM-06 — My Orders page

**Owner:** Ahmad (P1)
**Status:** REVIEW
**Project Brief Page(s):** 34 My Orders

### Objective

List the customer's purchase history.

> **Brief, page 34 — My Orders:** View purchase orders and their statuses.

### Prerequisites

- AHM-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ahmad.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/commerce/my-orders/` — `my-orders.ts`, `my-orders.html`, `my-orders.css` (route `/account/orders`)

### Functional Requirements

- List orders for the signed-in customer (`customerId` = Firebase uid).
- Show order number, date, total, products and quantities, seller, payment method and status badge. Search saved order numbers and product names, filter by status, sort by date and paginate eight orders at a time.
- Link each order to Order Details (35).

### Required UI Elements

- Orders list/table, status badges (shared component), empty state, loading/error states.

### MockAPI / Firebase Requirements

- Read `orders` filtered by `customerId`.

### Dependencies on Other Members

- Abdallah — uid.

### Validation Rules

- Search and filter inputs apply to the loaded history. Check exact customer ownership and deduplicate by order ID before presenting results.

### Edge Cases

- No orders yet.
- Large number of orders (pagination or sorting by date).

### Acceptance Criteria

- [x] Only the customer's orders are shown.
- [x] Statuses use the agreed values and badges.
- [x] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [x] Loading, empty and error states are handled.
- [x] Layout is responsive and uses design-system tokens only.
- [x] `npm run build` succeeds.

### Integration Requirements

- Amani's My Profile (38) can link to `/account/orders`. AHM-05 links here and each row links to `/account/orders/:id`, preserving the current Commerce development UID until Abdallah's Firebase service is available.
- The page reads the stored snapshots, keeps each seller order separate, and uses eight-row pagination. Legacy orders can appear without a checkout reference. Incomplete display fields use neutral fallback text, and records without a usable ID are skipped.
- Order Confirmation and My Orders share the same status badge and optional Companies display-name adapter. The stored seller ID remains visible while Amani's Companies endpoint is unavailable. The page performs no catalog lookups or order writes. Customer filtering is an app display check; MockAPI does not enforce backend authorization.

### Verification

- Desktop (1440 px) and mobile (390 px) browser tests loaded isolated orders through live MockAPI. They verified all five statuses, separate seller orders, exact ownership, deduplication, saved historical amounts and missing catalog/company data.
- Verified name and order-number search, status filtering, oldest/newest sorting, pagination and reset. Searched for a product beyond the first three and verified it appeared in the product preview.
- Verified keyboard use, missing identity, empty results and histories, loading, an injected 503 and retry, plus Order Confirmation, Products, and Order Details navigation. Browser requests performed reads only.
- Removed all isolated orders and confirmed pre-existing orders matched their snapshots. Angular build, TypeScript and Git diff checks passed. The repository has no configured test command.

### Files to Create or Modify

- Modify: `src/app/pages/commerce/my-orders/my-orders.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ahmad.md` — this task’s status, criteria, and verification notes

### Completion Checklist

- [x] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [x] Only this task's scope was implemented; no other member's files or contracts changed.
- [x] Every acceptance criterion above verified.
- [x] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [x] `npm run build` run successfully (and tests, if the team has added them).
- [x] Status updated to `REVIEW` and the integration and verification notes are documented above.

---

## AHM-07 — Order Details page

**Owner:** Ahmad (P1)
**Status:** REVIEW
**Project Brief Page(s):** 35 Order Details

### Objective

Show full details of one order.

> **Brief, page 35 — Order Details:** Products, quantities, prices, selling company, payment, and delivery details.

### Prerequisites

- AHM-01.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ahmad.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/commerce/order-details/` — `order-details.ts`, `order-details.html`, `order-details.css` (route `/account/orders/:id`)

### Functional Requirements

- Products, quantities, prices and selling company.
- Mock payment summary and delivery details.
- Order number and creation date, current status and progress, and the linked event reference when present.

### Required UI Elements

- Details sections, items table, status badge, back link to My Orders.

### MockAPI / Firebase Requirements

- Read `orders` by id; read `products`, `companies`.

### Dependencies on Other Members

- Saif — `products`; Amani — `companies`.

### Validation Rules

- No user input on this task beyond the shared rules in docs/shared-contracts.md.

### Edge Cases

- Unknown id; product deleted since purchase (show stored item data).

### Acceptance Criteria

- [x] All required details display correctly for a valid order.
- [x] Not-found state for invalid ids.
- [x] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [x] Loading, empty and error states are handled.
- [x] Layout is responsive and uses design-system tokens only.
- [x] `npm run build` succeeds.

### Integration Requirements

- My Orders opens `/account/orders/:id` with the current development UID. Back to My Orders preserves that UID. The base `/account/orders` route remains the history page for URLs without an ID.
- Order Details uses `OrdersApi.getById`, the shared order reader and receipt arithmetic, the purchased-items list also used by Order Confirmation, and the shared OrderStatusBadge. It renders the requested seller order alone. Past product names, quantities and prices come from the order snapshots, and totals use fils. Delivery uses the recorded total less the subtotal when non-negative. A negative difference is a recorded adjustment with unknown delivery.
- Progress uses the authorized linear stages and displays a separate cancelled state. The linked event is shown by its stored ID. Images and seller names are optional reads. With no configured Companies API, the stored seller ID is shown. The app checks exact ownership before display using the Commerce development UID until Abdallah’s auth service lands. MockAPI does not provide backend authorization.

### Verification

- Desktop and mobile live MockAPI checks verified all five statuses, current-step accessibility, the cancelled state, both mock payment methods, historic prices, delivery, seller and event details, and legacy and multi-seller compatibility.
- Verified My Orders navigation in both directions, direct access and refresh, missing identity, cross-customer display checks, unknown and invalid IDs, malformed records, missing product and company enrichment, loading, a simulated network failure and retry.
- Rechecked the shared reader and item list on multi-seller Order Confirmation. Browser requests were read-only. Removed the isolated fixture orders and confirmed existing records matched their pre-test snapshots.
- Angular build, TypeScript and Git diff checks passed. The repository has no configured test command.

### Files to Create or Modify

- Modify: `src/app/pages/commerce/order-details/order-details.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ahmad.md` — this task’s status, criteria, and verification notes

### Completion Checklist

- [x] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [x] Only this task's scope was implemented; no other member's files or contracts changed.
- [x] Every acceptance criterion above verified.
- [x] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [x] `npm run build` run successfully (and tests, if the team has added them).
- [x] Status updated to `REVIEW` and integration and verification notes are documented above.

---

## AHM-08 — Inventory Management page

**Owner:** Ahmad (P1)
**Status:** REVIEW
**Project Brief Page(s):** 44 Inventory Management

### Objective

Show and protect each company's stock levels.

> **Brief, page 44 — Inventory Management:** View available, sold, and rented quantities, and ensure approved orders do not exceed available stock.

### Prerequisites

- AHM-01.
- The [baseline and allocation rules](../AGENTS.md#inventory-contract-ahm-08-authorized-by-ahmad-on-2026-12-08) authorized by Ahmad.
- Ghaith's rental statuses.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ahmad.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/company/company-inventory-management/` — `company-inventory-management.ts`, `company-inventory-management.html`, `company-inventory-management.css` (route `/company/inventory`)

### Functional Requirements

- For each of the company's products show available, sold and rented quantities.
- Derive current, sale-ready and date-range availability. Expose fresh, read-only validation for order and rental approvals.
- Use `products.quantity` from Saif's resource — no separate inventory copy.

### Required UI Elements

- Dense dashboard table with per-product quantities, low/zero stock indication, filters.

### MockAPI / Firebase Requirements

- Read `products` (by `companyId`), `orders`, `rentals`.

### Dependencies on Other Members

- Saif — `products`; Ghaith — `rentals` and approval flow (prerequisite for rented counts).

### Validation Rules

- Quantities are non-negative integers.

### Edge Cases

- Rental returned early (stock released).
- Product with zero quantity.
- Simultaneous approvals (MockAPI is not atomic).

### Acceptance Criteria

- [x] Counts match the underlying orders and rentals.
- [x] Fresh availability checks reject invalid requests that would exceed stock under the authorized rule.
- [x] Only the current company's products appear.
- [x] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [x] Loading, empty and error states are handled.
- [x] Layout is responsive and uses design-system tokens only.
- [x] `npm run build` succeeds.

### Integration Requirements

- **Saif (Manage Products 42):** Keep `products.quantity` as total baseline stock. Maintain it for actual inventory changes, and keep all quantities whole and non-negative. This definition keeps catalog and transaction counts from subtracting the same allocation twice.
- **Ghaith (Manage Rentals 43):** Call `InventoryApi.validateRental({ companyId, productId, quantity, startDate, endDate, rentalId })` immediately before approval with the exact values to be saved. Use the MockAPI rental ID for existing requests so its current hold is excluded. Require `approved === true` and show `issues` on failure. Keep stock allocation in rental statuses and dates. Completing a return or early return releases occupancy.
- **AHM-09:** Call `InventoryApi.validatePurchase(companyId, orderId)` immediately before confirming an order. It reads the persisted candidate and verifies all product quantities against committed sales and peaks in rental demand. Confirm only when `approved === true`. Neither approval page was implemented by AHM-08. MockAPI supports no atomic check-and-write.
- The dashboard, Cart, Checkout and Payment read the same derived balances. Payment creates pending orders, which consume no stock until confirmation. The catalog and rental adapters are read-only until their owners’ services land on this branch.
- Until company auth is available, open `/company/inventory?inventoryTestCompany=<company-id>` in an Angular development build. The value is the selected company’s MockAPI company ID. The page loads nothing without a company. If Companies is unavailable, an unknown ID and a company with no products share the empty inventory state. Company filtering limits display in the app; MockAPI supplies no server-side authorization.

### Verification

- Verified live Products, Orders and Rentals with isolated company fixtures, exact ownership filtering, all three offer types, committed and pending sales, rental date overlaps, overdue and returned rentals, zero/low stock, existing over-allocation and malformed records.
- Tested both fresh approval validators, including candidate exclusion, shared sale/rental capacity and fail-closed behavior under a Rentals outage. Compared the reservation sweep with a day-by-day calculation for 36 ranges and tested the Amman day boundary.
- Desktop and mobile browser checks covered summary and table values, scrolling and keyboard focus, search, filters, sorting, refresh, empty and missing identity, and error recovery.
- Verified Cart, Checkout and Payment against live inventory. Payment blocked a newly conflicting reservation and later created a pending purchase with the same baseline stock and rental allocations. The browser sent no write requests to Products or Rentals.
- Removed all isolated Products, Orders, Rentals and Cart fixtures and verified the original records matched their snapshots. Angular build, TypeScript and Git diff checks passed.

### Files to Create or Modify

- Modify: `src/app/pages/company/company-inventory-management/company-inventory-management.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ahmad.md` — this task’s status, criteria, and integration notes

### Completion Checklist

- [x] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [x] Only this task's scope was implemented; no other member's files or contracts changed.
- [x] Every acceptance criterion above verified.
- [x] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [x] `npm run build` run successfully (and tests, if the team has added them).
- [x] Status updated to `REVIEW`. Coordination notes for Saif, Ghaith and AHM-09 are documented above.

---

## AHM-09 — Manage Orders page (company)

**Owner:** Ahmad (P1)
**Status:** REVIEW
**Project Brief Page(s):** 48 Manage Orders

### Objective

Let a company track its sales orders and update order and delivery status.

> **Brief, page 48 — Manage Orders:** Track sales orders and update order and delivery status.

### Prerequisites

- AHM-01.
- AHM-08 stock validation and the authorized one-order-per-seller contract.

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ahmad.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `docs/page-registry.md`
- `design-system/USAGE.md`, `design-system/DESIGN.md`, `design-system/tokens.css`, `design-system/components.html`, `design-system/components.manifest.json`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirement quoted below

### Relevant Components and Files

- `src/app/pages/company/company-manage-orders/` — `company-manage-orders.ts`, `company-manage-orders.html`, `company-manage-orders.css` (route `/company/orders`)

### Functional Requirements

- List orders containing the company's products.
- Show order details (products, quantities, customer, delivery address).
- Update order and delivery status using the agreed values.

### Required UI Elements

- Dense table with filters by status/date, status badges, status update control.

### MockAPI / Firebase Requirements

- Read/update `orders`; read `products`, `users`.

### Dependencies on Other Members

- Saif — `products`; Abdallah — `users`; Amani — `companies`.

### Validation Rules

- Use the allowed transitions in AGENTS.md. Seller scope, current status and matching approved demand are verified before a confirmation write.

### Edge Cases

- Order with items from several companies.
- Cancelled order.

### Acceptance Criteria

- [x] Company sees only relevant orders.
- [x] Status updates persist and appear on the customer's My Orders.
- [x] The page placeholder (`<app-page-placeholder>` and `assignment`) is removed from the page.
- [x] Loading, empty and error states are handled.
- [x] Layout is responsive and uses design-system tokens only.
- [x] `npm run build` succeeds.

### Integration Requirements

- Uses OrdersApi and InventoryApi with the existing purchase rules. Confirmation validates current products, orders and rentals, then checks the approved order quantities again against a fresh order read. Cancelling requires explicit confirmation. Shipment and delivery keep committed stock derived from the order status. No catalog, rental or profile writes are part of this flow.
- A missing or changed seller, stale status or unverified inventory blocks the action. After an interrupted write the page reads the persisted status before reporting whether the action took effect. A retry starts with fresh ownership, status and, for confirmation, stock checks. MockAPI provides no atomic inventory check and write.
- Uses the shared OrderStatusBadge, stored purchase receipt lines and optional product/company display data. Customer names, email and phone come from exact UID matches. The order’s saved address remains the delivery record. Ruaa’s Manage Orders & Rentals (57) reads the same orders.
- The company dashboard preserves `inventoryTestCompany` across Inventory and Manage Orders in development. Replace this resolver with the authenticated company record ID when the company identity service is available. Client-side checks control the UI and app requests; MockAPI provides no backend authorization.

### Verification

- Live MockAPI checks verified exact company isolation, independent seller orders within one checkout, exclusion of legacy mixed-seller orders, exact Firebase UID matching, missing profile fallback, and saved delivery and pricing details.
- Verified every allowed transition, stale and forbidden changes, repeat clicks, and both outcomes of an uncertain write. Stock checks blocked confirmation when sales or current or future rentals consumed available stock, and when Rentals could not be read. Confirmed cancellation released stock. Shipment and delivery kept the original allocation.
- Desktop and mobile browser checks covered search, date and status filters, sorting, pagination, loading, empty states, missing identity, retry, and navigation to Inventory Management. Saved status appeared in My Orders, Order Details after reload, and Order Confirmation.
- Removed all temporary fixtures and compared Commerce, Products, Rentals and Users with their original snapshots. The page only wrote order status.
- Angular build, TypeScript and Git diff checks passed. The package has no test script. The browser verification ran separately against isolated fixtures.

### Files to Create or Modify

- Modify: `src/app/pages/company/company-manage-orders/company-manage-orders.html`, `.ts`, `.css` (replace the placeholder)
- Create (only if needed and agreed): child components inside your own page folder; shared UI in `src/app/shared/` after team agreement
- Modify: `tasks/ahmad.md` — this task’s status, criteria, and verification notes

### Completion Checklist

- [x] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [x] Only this task's scope was implemented; no other member's files or contracts changed.
- [x] Every acceptance criterion above verified.
- [x] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [x] `npm run build` run successfully (and tests, if the team has added them).
- [x] Status updated to `REVIEW`. Coordination notes for Amani, Abdallah, Ghaith and Ruaa are documented above and in the shared contracts.

---

## AHM-10 — Purchase flow integration check

**Owner:** Ahmad (P1)
**Status:** REVIEW

Unblocked 2026-12-09 (Integration Mode): Manage Companies now approves through `AuthService.updateAccountStatus()`. The browser run registered a company, approved it on the admin page, published a product, and completed cart → checkout (saved address, mock card) → My Orders → Manage Orders confirm → Inventory → admin monitoring (checks B1–B6, C2–C4, D0–D6 in [the integration test report](../docs/integration-test-report.md)). Stripe Sandbox: server tests 5/5. The hosted browser payment wasn't re-run in this pass.

**Project Brief Page(s):** 30 Shopping Cart, 31 Checkout, 32 Payment, 33 Order Confirmation, 34 My Orders, 35 Order Details, 44 Inventory Management, 48 Manage Orders (supporting task)

### Objective

Verify the purchase cycle end to end with teammates' real pieces.

### Prerequisites

- AHM-02 to AHM-09.
- Abdallah Register/Login (ABD-03, ABD-04), Ruaa approval (RUA-05), Saif products (SAI-02, SAI-04).

### Required Reading

- `AGENTS.md`
- `tasks/README.md`
- `tasks/ahmad.md` (this task)
- `docs/shared-contracts.md`
- `docs/ai-workflow.md`
- `docs/mockapi-resources.md`
- `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` — requirements of the related pages

### Relevant Components and Files

- See "Files to Create or Modify".

### Functional Requirements

- Walk the flow: Abdallah registers → Ruaa approves → Saif adds/browses product → Ahmad cart, payment, inventory and order management → Ruaa monitors.
- Record any contract mismatch and agree fixes with the owner.

### Required UI Elements

- None new.

### MockAPI / Firebase Requirements

- All shared resources involved; no new resources.

### Dependencies on Other Members

- Abdallah, Ruaa, Saif.

### Validation Rules

- All validation rules from AHM-02 to AHM-09 hold in the full flow.

### Edge Cases

- Pending company tries to sell; suspended customer tries to buy.

### Acceptance Criteria

- [ ] A test purchase passes through every step using shared endpoints only.
- [x] Issues found are fixed or recorded with the responsible member.
- [x] `npm run build` succeeds.

### Integration Requirements

- Use test data only; never run destructive tests on shared data.
- Seller display names are read from Amani's Companies API using the MockAPI company ID. The owner lookup matches exactly one `companies.userId` to the authenticated owner's Firebase UID. Missing or ambiguous owner records yield no company. Listing visibility does not grant seller access.
- The six customer routes run Abdallah's `customerGuard` and resolve their owner from `AuthService`. Payment also requires a checkout or recovery attempt for that UID. Inventory and Manage Orders use the shared `companyGuard` and `CurrentCompany`. Checkout and Manage Orders use the published Users API.
- Ahmad's pages ignore `cartTestUid` and `inventoryTestCompany` in every build. Cart, Payment and order status writes also check the current session and account status. These are frontend checks. MockAPI endpoints are public, and stock checks and writes remain separate requests.

### Files to Create or Modify

- Modify: `src/environments/environment.ts`, API configuration documentation, Ahmad-owned Commerce pages and readers, and this task's status and integration notes.

### Verification before the shared auth integration

- All sixteen resources across nine configured projects returned HTTP 200 and JSON collections. Both `booking` and `event` records were present in Abdallah's combined `booking-events` resource.
- A single live fixture run used CartsApi to start a two-seller purchase and visited all eight Ahmad pages. Verified cart validation and removal, separate rental handoff, saved delivery address, 3 JOD delivery per seller, cash on delivery, cart cleanup, independent seller receipts, seller confirmation through delivery, and customer status after reload.
- Commerce regression checks covered manual addresses, mock card failure and success, repeat submission, partial and uncertain order creation, loading/empty/error states, historical order data, search and pagination, inventory conflicts, rental occupancy and future reservations, both stock validators, cancellation and uncertain seller status writes. Baseline stock stayed constant. Temporary records were removed and the original datasets matched their snapshots.
- Company names appeared in Cart, Checkout, Payment, Confirmation, My Orders, Order Details, Inventory and Manage Orders. An exact owner UID returned its company record ID. Missing and duplicate owners returned no company. Receipt and order history checks verified the fallback for missing names.
- Exercised all eight pages at 1440px, 768px and 390px, including keyboard expansion of seller order details. Adjusted Inventory filter widths and verified full labels from 390px to 1440px. The eight page components have no scaffold placeholders. The shared layout still contains the team's development navigation and footer.
- The optimized production build ignored development identity parameters on all eight routes and made zero MockAPI calls. Development browser checks covered missing identity, manipulated routes, cross-customer reads, cross-company writes and invalid order transitions.
- Angular build, TypeScript and Git diff checks passed. The package defines no test script. The live browser suites ran separately.

### Firebase verification

- Firebase Console showed the `eventory-jo` project, the registered Eventory Web app, Email/Password as the enabled sign-in provider, and Realtime Database in `europe-west1`. The live data contained one `users/{uid}` record with `customer` and `active`, plus one `admins/{uid}: true` entry. Both keys corresponded to registered Auth users.
- Compared the existing Firebase Auth UIDs with the MockAPI records. Both MockAPI user profiles matched Auth users by `firebaseUid`. The five existing Companies records had no `userId` matching a registered Auth UID.
- Two isolated accounts signed up and signed in through Firebase Auth with stable UIDs. The live database allowed each account to read its own `users/{uid}` and `admins/{uid}` paths. Anonymous and cross-account reads were denied. The deployed rules were inspected without publishing changes. No live RTDB records were written.
- The test linked the temporary buyer to a MockAPI profile and the temporary seller to a MockAPI company record through their exact Firebase UIDs. Both accounts and both MockAPI fixtures were removed, and the original MockAPI records matched their snapshots.

### Controlled integration and authenticated browser verification

- Fast-forwarded `ahmad` to published core integration checkpoint `660f8e1` from `develop`, which contains the fetched `main` and the earlier Ahmad commits. Later AI work is outside this integration.
- Registered customer and company accounts through Abdallah's forms. Company registration created a hidden Amani listing linked by exact Firebase UID. The pending seller could neither sign in nor approve itself. An admin-authenticated update in the local Firebase emulator activated the seller.
- Created a product in Saif's dashboard, opened it through the product listing, and used Buy to populate the customer's cart. Updated the quantity, selected a published profile delivery address, paid cash on delivery, and verified the cart, checkout, payment, confirmation, My Orders, and Order Details at desktop, tablet, and mobile widths.
- The seller's Inventory and Manage Orders pages ignored a forged company parameter. Confirmation, shipment, and delivery persisted. Inventory reflected the sale once and baseline stock stayed constant. The customer saw the delivered status after reload. A different customer could not open the order, and a duplicate company link blocked seller pages.
- Revoking the buyer or seller's active status blocked protected navigation and attempts to submit payment or confirm an order from an already open page. The optimized production build also redirected signed-out requests to login on all eight routes and issued zero MockAPI requests.
- Ruaa's Admin Orders & Rentals page displayed the persisted order. The Manage Companies approval and suspension controls are disabled. RUA-05 still owns wiring these actions to the published admin-only RTDB status update.
- The authenticated whole-flow test used local Firebase Auth and Realtime Database emulators with isolated live MockAPI records. The temporary emulator rules copy used a compatible email validation pattern because the emulator rejected the deployed pattern's whitespace escape. Account and permission rules stayed the same. Fixtures were removed and the original MockAPI datasets matched their snapshots.
- Angular build, TypeScript, six available Node tests, and Git diff checks passed. The published dashboard and public-layout styles exceed the Angular warning budgets.

### Completion Checklist

- [x] Required reading done and prerequisites confirmed (or task set to `BLOCKED` with the reason).
- [x] Changes are scoped to Ahmad's integration and the shared API configuration authorized for AHM-10.
- [ ] Every acceptance criterion above verified.
- [x] Shared services, models and components reused; no duplicate resources or hard-coded URLs.
- [x] `npm run build` run successfully (and tests, if the team has added them).
- [x] Status set to `BLOCKED` and owner-specific integration notes recorded above.

## G. Development Order

1. **Start now (independent):** AHM-01 (create the Commerce API using the Commerce contract authorized by Ahmad), then AHM-02 → AHM-03 → AHM-04 → AHM-05 → AHM-06 → AHM-07 using in-component samples for products until SAI-01 exists.
2. **Needs teammates:** AHM-08 needs Ghaith's rentals (GHA-01) and the agreed stock rule; AHM-09 needs the multi-company order decision.
3. **Last:** AHM-10 after Abdallah (ABD-03/04), Ruaa (RUA-05) and Saif (SAI-02/04) are ready.

You can start without waiting for others: build against the documented contracts and integrate when the owner's service is published. Mark a task `BLOCKED` only when it truly cannot progress.

## H. Final Completion Checklist

- [ ] All 8 assigned pages implemented and placeholders removed.
- [ ] All required functionality in tasks AHM-01 … AHM-10 completed.
- [ ] Shared APIs used correctly through the owners' services; no duplicate resources; no hard-coded MockAPI URLs.
- [ ] Email, date and quantity validation (and the other task validation rules) implemented with the design-system error state.
- [ ] Design system followed: tokens only, pill buttons, card/input radii, logical CSS properties (RTL-ready).
- [ ] Responsive layout (desktop, tablet, mobile).
- [ ] Loading, empty and error states on every page.
- [ ] Correct user permissions with Abdallah's guards where applicable.
- [ ] Integration with teammates verified (AHM-10).
- [ ] `npm run build` succeeds (and tests, if added).
- [ ] No unrelated files modified; other members' work preserved.
- [ ] Every task's status is correct in this file.
