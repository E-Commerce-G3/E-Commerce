# MockAPI projects and resources

**MockAPI resource registry.** Eventory Auth hosts the shared `booking-events` resource alongside `users`. Base URLs below record the teammate endpoints verified by read-only requests.

- **Field names** come from the PDF (pages 2–4) with the `AGENTS.md` overrides applied (notably: `users` has no `password`, `role` or `status`). They are **approved**.
- **Field types** are proposed unless a decision is recorded in `AGENTS.md`. Ahmad authorized the Commerce contract on 2026-12-08. Values marked "TBD (team decision)" remain open.

## Projects and base URL checklist

All base URLs live in one file: `src/environments/environment.ts` (`environment.api.<key>`). Fill in your own row, then update the table in `AGENTS.md` and tell the team. Never hard-code a MockAPI URL in a component.

| Done | Owner | Project | Environment key | Resources | Setup task | Base URL |
|:---:|---|---|---|---|---|---|
| [ ] | P1 Ahmad | Commerce API | `commerce` | `carts`, `orders` | AHM-01 | `https://6b183053130972d84bdd1bcd.mockapi.io` |
| [ ] | P2 Ghaith | Rental API | `rentals` | `rentals` | GHA-01 | `https://6b18246b130972d84bdd0bb0.mockapi.io` |
| [x] | P3 Abdallah | Booking & Events API (shared project) | `events` | `booking-events` | ABD-07 | `https://6b1831ff130972d84bdd1e43.mockapi.io/auth` |
| [ ] | P3 Abdallah | Auth API (profiles only) | `auth` | `users` | ABD-01 | `https://6b1831ff130972d84bdd1e43.mockapi.io/auth` |
| [ ] | P4 Saif | Products API | `products` | `products`, `reviews` | SAI-01 | `https://6b18257e130972d84bdd0d83.mockapi.io` |
| [ ] | P4 Saif | Engagement API | `engagement` | `wishlists`, `comments` | SAI-01 | `https://6b182626130972d84bdd0e1f.mockapi.io` |
| [ ] | P5 Lujain | Services API | `services` | `services`, `packages` | LUJ-01 | `https://6b184561024dcaf4a4c13399.mockapi.io/api/v1` |
| [ ] | P5 Lujain | Venues & Catering API | `venuesCatering` | `venues`, `catering` | LUJ-01 | `https://6b184c73024dcaf4a4c13cb2.mockapi.io/api/v1` |
| [x] | P6 Amani | Companies API | `companies` | `companies` | AMA-01 | `https://6b184949024dcaf4a4c13861.mockapi.io` |
| [ ] | P7 Ruaa | Administration API | `admin` | `categories`, `contactMessages` | RUA-01 | `https://6b1837b4130972d84bdd260d.mockapi.io` |
| [x] | P2 Ghaith | Advanced API | `advanced` | `advanced` (`recordType`: `rfq`, `contract`, `equipment-unit`) | — | `https://6b15e41e4dc1db2e1e16ff52.mockapi.io/api/v1` |

AHM-10 verified HTTP 200 and JSON arrays for all sixteen collection endpoints using read-only GET requests. Four collections (`reviews`, `wishlists`, `comments`, `contactMessages`) were empty during verification.

A MockAPI base URL normally looks like `https://<project-id>.mockapi.io/<prefix>`; resources are appended as `/<resource>`. Before starting, check that each MockAPI account supports the number of projects assigned to it.

## Suggested creation order

Dependency order, not a requirement to work one after another (agree on field names and IDs first, then work in parallel):

1. Abdallah — Auth (`users`) + Amani — Companies (`companies`)
2. Ruaa — Administration (`categories`, `contactMessages`)
3. Saif — Products (`products`, `reviews`) and Engagement (`wishlists`, `comments`)
4. Lujain — Services (`services`, `packages`) and Venues & Catering (`venues`, `catering`)
5. Ahmad — Commerce (`carts`, `orders`)
6. Ghaith — Rentals (`rentals`)
7. Abdallah — Booking & Events (`booking-events` in the Auth project)

## Resources

### Commerce API — P1 Ahmad (`api.commerce`)

Ahmad authorized the Commerce decisions for AHM-01 on 2026-12-08. See the [Commerce contract in AGENTS.md](../AGENTS.md#commerce-contract-ahm-01-authorized-by-ahmad-on-2026-12-08). Resource URLs are `{environment.api.commerce}/carts` and `{environment.api.commerce}/orders`, with `/:id` for item requests.

#### `carts`

| Field | Type and meaning |
|---|---|
| `id` | MockAPI-generated string |
| `createdAt` | MockAPI-generated ISO date-time |
| `customerId` | Firebase uid |
| `items` | Non-empty array of `{ productId, quantity }`; quantities are positive integers and product IDs are unique per record |
| `quantity` | Positive integer, calculated by the service as the sum of item quantities |
| `type` | `sale` or `rent` |
| `rentalDates` | Null for sales. For rentals, `{ startDate, endDate }` in `YYYY-MM-DD` with end after start |

Product Details (07) and Shopping Cart (30) use [CartsApi](../src/app/services/carts-api.ts). Call `listByCustomer(customerId)`, `getById(id)`, `create(draft)`, `update(id, selection)`, or `delete(id)`. Create takes the customer ID and selection. Update replaces the selection and preserves the customer ID. Delete the cart record when its last line is removed. Rental selections use one date range per record and go through Rental Checkout (12). Callers read Saif's products to validate stock.

#### `orders`

| Field | Type and meaning |
|---|---|
| `id` | MockAPI-generated string |
| `createdAt` | MockAPI-generated ISO date-time |
| `customerId` | Firebase uid |
| `items` | Non-empty array of `{ productId, companyId, productName, quantity, unitPrice }`. Product and company IDs are MockAPI IDs. All items belong to the same company. Quantities are positive integers and unit prices are non-negative JOD amounts |
| `totalPrice` | Non-negative JOD total for this seller |
| `address` | Checkout snapshot `{ line1: string, city: string, line2?: string }` |
| `payment` | Mock summary `{ method: 'mockCard' | 'cashOnDelivery' }`, or the paid `stripeSandbox` summary in [Stripe Sandbox](stripe-sandbox.md#order-and-reporting-contract) |
| `status` | `pending`, `confirmed`, `shipped`, `delivered`, or `cancelled` |
| `eventId` | Optional MockAPI event ID; absent links are stored as null |
| `checkoutRef` | Optional purchase-attempt reference (UUID from AHM-04). One shared reference for all sellers in the attempt. Older orders may omit it |

Payment (32) calls `OrdersApi.create(draft)` after a successful simulated payment. It starts each order at `pending` and creates one order per seller and assigned delivery provider. Use `OrdersApi.listByCheckout(customerId, checkoutRef)` to reconcile the exact reference within one customer’s orders after an interrupted response. The reference is a lookup aid. MockAPI provides no uniqueness constraint or transactional behavior. `updateStatus(id, status, { companyId, expectedStatus, approval })` re-fetches before writing and requires exact seller ownership and an allowed transition. A pending-to-confirmed change also requires the matching approval returned by `InventoryApi.validatePurchase`. Reapplying the current status returns the saved order. The same write moves the delivery to `requested` on approval or `cancelled` on cancellation.

The Sandbox server creates Stripe orders after verifying the stored Checkout Session and PaymentIntent against the original amount and currency. It uses the same seller/provider grouping and `checkoutRef` contracts. Reporting should group repeated Stripe transaction totals by Checkout Session ID.

- **Amani and Ghaith** use `OrdersApi.listByCompany(companyId)` for reports and inventory. It reads the shared orders and checks the nested item company IDs.
- **Ruaa** uses `OrdersApi.list()` for monitoring, and **Abdallah** uses `listByEvent(eventId)` for Event Details. Customer pages use `listByCustomer(customerId)` and `getById(id)`. See [OrdersApi](../src/app/services/orders-api.ts).

Order Confirmation (33) uses the route order's customer and persisted `checkoutRef` to load the matching receipt. The repeated `orderIds` parameters are hints, and a legacy order without a reference is shown on its own. The receipt uses stored item names, quantities, prices, and order totals. It uses the delivery fee snapshot when present. It derives historical delivery from the recorded total less the subtotal when non-negative and shows a negative difference as a recorded adjustment. Product images and company names enrich this read-only view when available.

My Orders (34) reads `OrdersApi.listByCustomer(customerId)` and keeps each persisted seller order separate. It uses the stored snapshots for product names, quantities and totals. The page sorts by creation date and applies search, status filtering and eight-row pagination to the customer’s loaded history. Company names use optional enrichment, with the stored seller ID as fallback.

Order Details (35) reads one customer-owned order by ID with `OrdersApi.getById`. It uses the same receipt calculation and optional product/seller enrichment as Order Confirmation. The order ID determines the page contents even when the order has a `checkoutRef`. Progress represents the saved current status and cancelled orders show a separate state. A linked event, when stored, is displayed by its reference.

Inventory Management (44) derives availability through the read-only `InventoryApi`. It reads catalog stock from Products, filters seller references within Orders, and reads Rentals by the exact company ID. Cart, Checkout and Payment use this same inventory calculation. See the [Inventory contract](../AGENTS.md#inventory-contract-ahm-08-authorized-by-ahmad-on-2026-12-08) for status, date and approval rules.

Manage Orders (48) reads `OrdersApi.listByCompany(companyId)` and keeps the order for that seller separate from other orders in the same checkout. Mixed-seller records are excluded from this workflow. It reads customer contact information through exact `users.firebaseUid` matching and uses the delivery address stored on the order.

Both services return observables. Customer and event lookups check exact IDs and convert MockAPI's no-match 404 to an empty list. Missing record IDs keep their HTTP 404. Lists skip the existing empty-item test fixtures, and loading one by ID reports that it has no items. An empty Commerce URL raises a configuration error on subscription.

### Rental API — P2 Ghaith (`api.rentals`)

#### `rentals`

Equipment rental transactions from request to return.

- **Endpoints:** `{environment.api.rentals}/rentals` and `{environment.api.rentals}/rentals/:id`
- **Relationships:** `productId` → `products`; `companyId` → `companies`; `customerId` → Firebase uid; `eventId` → `events`.
- **CRUD:** Create: Rental Checkout (12). Read: 13, 14, 15, 43, 47 (Ghaith), 44 (Ahmad), 28 (Abdallah), 38, 41, 49 (Amani), 51, 57, 59 (Ruaa). Update status/dates: Manage Rentals (43). Delete: none (cancel through status).
- **Validation:** Dates valid, end after start, not in the past; quantity ≤ available quantity for the whole period (no overlap beyond stock); totals non-negative.
- **Used by:** Ahmad, Abdallah, Saif, Amani, Ruaa
- **Notes:** Proposed statuses: `pending`, `approved`, `rejected`, `delivered`, `returned`, `returnedEarly`, `cancelled`. AHM-08 uses these existing values for stock calculations. Approved reservations hold stock through the end date. Delivered rentals keep occupying stock until their status is changed to a return or cancellation. No rental writes are made by Inventory Management.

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

### Booking & Events API — P3 Abdallah (`api.events`)

Both record types use `booking-events` in the existing Eventory Auth project. Include
`recordType=booking` or `recordType=event` when listing records. Each record has a
MockAPI-generated ID. `BookingsApi` and `EventsApi` apply the discriminator and the
respective filters for Angular callers.

#### `bookings`

Service, venue and catering booking requests.

- **Endpoints:** `{environment.api.events}/booking-events?recordType=booking` and `{environment.api.events}/booking-events/:id`
- **Relationships:** `providerId` → `companies`; `itemId` → `services`, `venues` or `catering` (per `bookingType`); `packageId` → `packages`; `eventId` → `events`.
- **CRUD:** Create: 18, 22, 25. Read: 19, 28, 46 (Abdallah), 47 (Ghaith), 38, 41, 49 (Amani), 51, 58, 59 (Ruaa). Update status: Manage Bookings (46). Delete: none (cancel through status).
- **Validation:** Date not in the past and within the item's available dates; guests ≥ 1, ≤ venue capacity, ≥ catering minimum order; price non-negative.
- **Used by:** Ghaith, Lujain, Amani, Ruaa
- **Notes:** `bookingType` values (service / venue / catering) are a team decision. Proposed statuses: `pending`, `approved`, `rejected`, `completed`, `cancelled`.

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
| `details` | optional booking form metadata: `eventType`, `location`, `notes`, and `menuItems` |

#### Event records

Customer events that group requirements, orders, rentals and bookings.

- **Endpoints:** `{environment.api.events}/booking-events?recordType=event` and `{environment.api.events}/booking-events/:id`
- **Relationships:** `customerId` → Firebase uid; referenced by `orders.eventId`, `rentals.eventId`, `bookings.eventId`.
- **CRUD:** Create: 26. Read: 27, 28, 29. Update: 27/28 (edit), 29 (requirements). Delete: 27.
- **Validation:** Name required; date valid; attendees positive integer; budget non-negative number.
- **Used by:** Amani (as relevant)
- **Notes:** Shape of `requirements` is a team decision.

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
| `requirements` | array — checklist entries with `id`, `label`, `quantity`, `fulfilled`, and optional catalog links in the provisional shape documented in AGENTS.md |

### Auth API (profiles only) — P3 Abdallah (`api.auth`)

#### `users`

MockAPI profile data linked to a Firebase account. **No `password`, `role` or `status`** (AGENTS.md).

- **Endpoints:** `{environment.api.auth}/users` and `{environment.api.auth}/users/:id`. The configured base already includes the `/auth` prefix.
- **Checkout (31):** Read by exact `firebaseUid`. MockAPI may return HTTP 404 when the filter has no match. Checkout validates the returned uid and reads compatible address entries with `line1`, `city`, optional `line2` and optional display `label`. Manual checkout details stay in memory and are never written to `users`.
- **Relationships:** `firebaseUid` is the join key to Firebase Auth and RTDB `users/{uid}`. Every `customerId` / `userId` elsewhere holds this uid.
- **CRUD:** Create: Register (37). Read: lookup `GET /users?firebaseUid=<uid>` (check filter), used by most members. Update: My Profile (38), My Addresses (39). Delete: none agreed.
- **Validation:** Valid email; phone pattern; name required; never store passwords, roles or approval status here.
- **Used by:** Ahmad, Ghaith, Saif, Amani, Ruaa
- **Notes:** **Profile data only** (AGENTS.md override): no `password`, `role` or `status`. Look up with `GET /users?firebaseUid=<uid>` (check the filter works when the API is created).

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `firebaseUid` | string — Firebase uid |
| `name` | string |
| `email` | string — email |
| `phone` | string — phone (RTDB rule pattern: optional `+`, 7–15 digits) |
| `addresses` | `UserAddress[]` — provisional shape documented in AGENTS.md for AMA-06 review |

### Products API — P4 Saif (`api.products`)

#### `products`

Equipment and products listed for sale, rent or both.

- **Endpoints:** `{environment.api.products}/products` and `{environment.api.products}/products/:id`
- **Relationships:** `companyId` → `companies`; `categoryId` → `categories`; referenced by carts, orders, rentals, reviews, wishlists, comments.
- **CRUD:** Create/Update/Delete: Manage Products (42). Read: almost every member. Admin review/update/delete: Manage Products (54, Ruaa).
- **Validation:** Name required; prices non-negative and present for the chosen offer type; quantity non-negative integer.
- **Used by:** Ahmad, Ghaith, Abdallah, Amani, Ruaa
- **Notes:** `offerType` values (sale / rent / both) and the shape of `specifications` / `availability` are team decisions.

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

#### `reviews`

Ratings and written reviews for products, services and companies.

- **Endpoints:** `{environment.api.products}/reviews` and `{environment.api.products}/reviews/:id`
- **Relationships:** `targetId` + `targetType` point to `products`, `services`, `venues`, `catering` or `companies`.
- **CRUD:** Create: 07 (Saif), 17/21/24 (Lujain). Read: listings and detail pages, 05, 40, 41. Update/Delete own: My Reviews (40).
- **Validation:** Rating within the agreed range; review text length limits (team decision); one customer per target rule is a team decision.
- **Used by:** Lujain, Amani
- **Notes:** `targetType` values (product, company, service, venue, catering, ...) are a team decision.

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `customerId` | string — Firebase uid |
| `targetId` | string — MockAPI id of the reviewed record |
| `targetType` | string — values TBD (team decision) |
| `rating` | number — range TBD (team decision) |
| `review` | string |

### Engagement API — P4 Saif (`api.engagement`)

#### `wishlists`

Products and services a customer saved for later.

- **Endpoints:** `{environment.api.engagement}/wishlists` and `{environment.api.engagement}/wishlists/:id`
- **Relationships:** `itemId` + `itemType` point to `products`, `services`, `venues` or `catering`.
- **CRUD:** Create/Delete: save buttons on 07 (Saif) and 17/21/24 (Lujain), Wishlist page (09). Read: 09.
- **Validation:** No duplicate entry for the same customer + item.
- **Used by:** Lujain
- **Notes:** `itemType` values are a team decision.

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `customerId` | string — Firebase uid |
| `itemId` | string — MockAPI id of the saved record |
| `itemType` | string — values TBD (team decision) |

#### `comments`

Social-style comments, replies and reactions on products.

- **Endpoints:** `{environment.api.engagement}/comments` and `{environment.api.engagement}/comments/:id`
- **Relationships:** `productId` → `products`; `parentCommentId` → another `comments` record (replies).
- **CRUD:** Create: 07. Read: 07. Update: reactions on 07. Delete: own comment (rule is a team decision).
- **Validation:** Non-empty comment with a length limit; reply parent must exist.
- **Used by:** Saif only
- **Notes:** `parentCommentId` enables replies; shape of `reactions` is a team decision.

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `productId` | string — `products` MockAPI id |
| `customerId` | string — Firebase uid |
| `comment` | string |
| `parentCommentId` | string — `comments` MockAPI id or empty for top-level |
| `reactions` | object/array — TBD (team decision) |

### Services API — P5 Lujain (`api.services`)

#### `services`

Event services offered by providers (planning, decoration, photography, sound, delivery, ...).

- **Endpoints:** `{environment.api.services}/services` and `{environment.api.services}/services/:id`
- **Relationships:** `companyId` → `companies`; `categoryId` → `categories`; referenced by `bookings.itemId`, reviews, wishlists.
- **CRUD:** Create/Update/Delete: Manage Services (45). Read: 16, 17, 05, 10, 18, 47, 55. Admin manage: 55 (Ruaa).
- **Validation:** Name required; price non-negative; available dates valid.
- **Used by:** Ghaith, Abdallah, Saif, Amani, Ruaa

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

#### `packages`

Bundles of services/items sold at one price.

- **Endpoints:** `{environment.api.services}/packages` and `{environment.api.services}/packages/:id`
- **Relationships:** `companyId` → `companies`; referenced by `bookings.packageId`.
- **CRUD:** Create/Update/Delete: Manage Services (45). Read: 17, 24, 05, 18, 25.
- **Validation:** Name required; price non-negative; at least one item.
- **Used by:** Abdallah, Saif, Amani
- **Notes:** Shape of `items` is a team decision.

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `companyId` | string — `companies` MockAPI id |
| `name` | string |
| `description` | string |
| `items` | array — TBD (team decision) |
| `price` | number — JOD |

### Venues & Catering API — P5 Lujain (`api.venuesCatering`)

#### `venues`

Halls and spaces available for booking.

- **Endpoints:** `{environment.api.venuesCatering}/venues` and `{environment.api.venuesCatering}/venues/:id`
- **Relationships:** `companyId` → `companies`; referenced by `bookings.itemId`.
- **CRUD:** Create/Update/Delete: Manage Services (45). Read: 20, 21, 05, 10, 22, 47, 55.
- **Validation:** Capacity positive integer; price non-negative; dates valid.
- **Used by:** Ghaith, Abdallah, Saif, Amani, Ruaa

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

#### `catering`

Food and hospitality offers.

- **Endpoints:** `{environment.api.venuesCatering}/catering` and `{environment.api.venuesCatering}/catering/:id`
- **Relationships:** `companyId` → `companies`; referenced by `bookings.itemId`.
- **CRUD:** Create/Update/Delete: Manage Services (45). Read: 23, 24, 05, 10, 25, 47, 55.
- **Validation:** Price per person non-negative; minimum order positive integer.
- **Used by:** Ghaith, Abdallah, Saif, Amani, Ruaa
- **Notes:** Shape of `menu` is a team decision.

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

### Companies API — P6 Amani (`api.companies`)

#### `companies`

Public company / service provider profiles.

- **Endpoints:** `{environment.api.companies}/companies` and `{environment.api.companies}/companies/:id`
- **Relationships:** `userId` → owner's Firebase uid. `companyId` / `providerId` everywhere hold this record's `id`.
- **Commerce reads:** Look up display names by company record ID. For authenticated seller integration, query `/companies?userId=<uid>` and require exactly one record with the exact owner UID before using its MockAPI `id`. A missing match returns HTTP 404 in the current API. Account approval remains in Firebase RTDB.
- **CRUD:** Create: during company/provider registration (37, contract owned by Amani). Read: nearly every member. Update: Company Profile Management (50). Admin manage: Manage Companies (53).
- **Validation:** Name required; valid contact email/phone; status only `visible` or `hidden`.
- **Used by:** Ahmad, Ghaith, Abdallah, Saif, Lujain, Ruaa
- **Notes:** `status` is **listing visibility only** (`visible` | `hidden`), not account approval. `userId` is the owner's Firebase uid.

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `userId` | string — Firebase uid |
| `name` | string |
| `type` | string — business category; empty on signup |
| `logo` | string — image URL |
| `coverImage` | string — image URL |
| `description` | string |
| `location` | string |
| `contactInfo` | JSON string encoding an object with `email` and optional `phone` |
| `status` | string — `visible` or `hidden` (listing visibility only) |
| `gallery` | JSON string encoding an array of image URLs |

Use `JSON.parse()` when reading `contactInfo` or `gallery` and `JSON.stringify()` when saving them.

### Administration API — P7 Ruaa (`api.admin`)

#### `categories`

Product and service categories used for browsing and filtering.

- **Endpoints:** `{environment.api.admin}/categories` and `{environment.api.admin}/categories/:id`
- **Relationships:** Referenced by `products.categoryId` and `services.categoryId`.
- **CRUD:** Create/Update/Delete: Manage Categories (56). Read: Saif and Lujain listings/filters, 42, 45.
- **Validation:** Name required and unique within a type; deletion is blocked while any product or service references the category.
- **Used by:** Saif, Lujain
- **Notes:** `type` is `product` or `service` (P7 decision recorded in AGENTS.md, 2026-12-09). The original 32 unrecognized sample records remain unchanged and are excluded by the admin category page.

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `name` | string |
| `type` | string — `product` or `service` |
| `image` | string — image URL |
| `description` | string |

#### `contactMessages`

Messages submitted through Contact Us.

- **Endpoints:** `{environment.api.admin}/contactMessages` and `{environment.api.admin}/contactMessages/:id`
- **Relationships:** None.
- **CRUD:** Create: Contact Us (03, Saif). Read: no admin page (the PDF says not to add one).
- **Validation:** All fields required; valid email.
- **Used by:** Saif (Contact Us writes here)
- **Notes:** Stored only; the PDF says not to add an extra admin page for them.

| Field | Proposed type |
|---|---|
| `id` | string — generated by MockAPI |
| `name` | string |
| `email` | string — email |
| `subject` | string |
| `message` | string |
| `date` | string — date-time (format proposed: ISO 8601) |

### Advanced API — P2 Ghaith (`api.advanced`)

One resource, `/advanced`, holds the records of the advanced features (brief 22 RFQs and bids, 24 rental contracts, 23 equipment units), because the free MockAPI plan allows only two resources per project. Each record has a `recordType`: `rfq`, `contract` or `equipment-unit`. The three kinds share one id sequence. `AdvancedStore` (`src/app/pages/ai/b/advanced/advanced-store.ts`) is the only client: it adds `recordType` on create and update, filters lists by it (exactly, since MockAPI matches substrings), and treats an id of another kind as not found. Field lists are the `Rfq`, `Contract` and `EquipmentUnit` interfaces in `advanced-models.ts`; nested arrays and objects (`items`, `bids`, `lines`, `deposit`, `signatures`, `conditionReports`, `history`) are stored as JSON. The schema has only `id`, so MockAPI generates no sample data.

## Shared rules

- **One resource, one owner, one endpoint.** Every member uses the same endpoint for a resource, whichever dashboard reads it. No `adminProducts`, `sellerOrders`, duplicate `users` or local copies pretending to be separate databases.
- **Reuse the owner's service** in `src/app/services/` and model in `src/app/models/`. While waiting for one, build the UI against the documented fields with temporary in-component sample objects and delete them when integrating. Never create a substitute MockAPI resource or a different contract.
- **IDs:** `customerId` and `userId` hold the **Firebase uid**. `companyId` and `providerId` hold the `companies` record's MockAPI `id`. Every other reference holds the target record's MockAPI `id`. `users.firebaseUid` links a MockAPI profile to its Firebase account.
- **Accounts:** account type and approval status live only in Firebase RTDB `users/{uid}`, never in MockAPI. `companies.status` is listing visibility (`visible` | `hidden`).
- **Never store** passwords, card details or payment credentials in MockAPI. Payments are test only. Base currency is **JOD**.
- **Validate** every email, date and quantity field before sending it.
- **Test safely:** use clearly fake test records; never run destructive tests against shared data other members rely on.
- **Limitations:** MockAPI is shared remote mock data, not an authenticated or transactional backend. Other devices see changes only after re-fetching, and concurrent updates are not atomic.

## Dependencies (who reads whose data)

| Member | Shared data required from other members |
|---|---|
| Ahmad | products (Saif), rentals (Ghaith), users (Abdallah), companies (Amani) |
| Ghaith | products (Saif), orders (Ahmad), bookings/users (Abdallah), companies (Amani); service/venue catalog (Lujain) for the availability calendar |
| Abdallah | services/venues/catering/packages (Lujain), orders (Ahmad), rentals (Ghaith), products (Saif), companies (Amani); coordinates approval with Ruaa |
| Saif | categories/contactMessages (Ruaa), companies (Amani), users (Abdallah), carts (Ahmad), rentals (Ghaith), services/venues/catering/packages (Lujain) |
| Lujain | companies (Amani), categories (Ruaa), reviews/wishlists (Saif), bookings (Abdallah) |
| Amani | users/bookings/events as relevant (Abdallah), products/reviews (Saif), orders (Ahmad), rentals (Ghaith), services/venues/catering/packages (Lujain) |
| Ruaa | users and Firebase account status (Abdallah), companies (Amani), products (Saif), services/venues/catering (Lujain), orders (Ahmad), rentals (Ghaith), bookings (Abdallah) |

### Delivery integration fields

| Resource | Delivery fields |
|---|---|
| `companies` | `deliveryPartner` JSON array of provider requests and decisions. The existing single-object value is also readable. |
| `products` | `deliveryProviderId` points to the product's default delivery provider. |
| `orders` | `delivery` snapshots the address, contact, provider, subtotal, fee, lifecycle and rejection history. |
| `rentals` | The same `delivery` snapshot, with `payment`, `checkoutRef`, `productName` and `rentalRates` for new rental checkouts. `totalPrice` includes the delivery fee and excludes the refundable deposit. |

See the [delivery workflow contract](../AGENTS.md#delivery-workflow-contract) for status transitions and legacy behavior.
