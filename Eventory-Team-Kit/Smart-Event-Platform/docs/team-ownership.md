# Team ownership

Approved allocation from `Event_Planning_Team_Distribution.pdf`, with the spellings and overrides in `AGENTS.md`. Do not reassign pages, features or resources without a team decision recorded in `AGENTS.md`. Detailed tasks: [`tasks/README.md`](../tasks/README.md).

| Member | Responsibility | Pages | Count | MockAPI projects (environment key) | Projects | Task file |
|---|---|---|---:|---|---:|---|
| P1 — Ahmad | Purchase, Cart & Inventory | 30–35, 44, 48 | 8 | Commerce API (`commerce`) | 1 | [`tasks/ahmad.md`](../tasks/ahmad.md) |
| P2 — Ghaith | Rental Management | 11–15, 43, 47 | 7 | Rental API (`rentals`) | 1 | [`tasks/ghaith.md`](../tasks/ghaith.md) |
| P3 — Abdallah | Booking, Events & Authentication | 18, 19, 22, 25–29, 36, 37, 46 | 11 | Booking & Events API (`events`), Auth API (profiles only) (`auth`) | 2 | [`tasks/abdallah.md`](../tasks/abdallah.md) |
| P4 — Saif | Products & Public Pages | 1–3, 6–10, 42 | 9 | Products API (`products`), Engagement API (`engagement`) | 2 | [`tasks/saif.md`](../tasks/saif.md) |
| P5 — Lujain | Services, Venues & Catering | 16, 17, 20, 21, 23, 24, 45 | 7 | Services API (`services`), Venues & Catering API (`venuesCatering`) | 2 | [`tasks/lujain.md`](../tasks/lujain.md) |
| P6 — Amani | Profiles & Companies | 4, 5, 38–41, 49, 50 | 8 | Companies API (`companies`) | 1 | [`tasks/amani.md`](../tasks/amani.md) |
| P7 — Ruaa | Admin Dashboard | 51–59 | 9 | Administration API (`admin`) | 1 | [`tasks/ruaa.md`](../tasks/ruaa.md) |
| **Total** | | **01–59, no duplicates** | **59** | | **10** | |

Every member both designs and builds their own pages (there are no separate designer/developer roles).

## Ownership boundaries

- **Pages:** each page belongs to exactly one member (`docs/page-registry.md`). Only the owner (or their AI agent) changes that page's component files.
- **Resources:** each MockAPI resource has one owner (`docs/mockapi-resources.md`). The owner creates the project, model and data-access service. Others **consume** it through the owner's service and endpoint; consuming does not grant permission to change its implementation or contract.
- **Authentication:** Abdallah (P3) owns Login (36), Register (37), Firebase Authentication, the RTDB account records, the authentication service and route guards. Ruaa (P7) changes account status from pages 52/53 through Abdallah's service. Amani (P6) owns the profile and address pages (38, 39), which edit Abdallah's `users` profile.
- **Admin dashboard:** all nine admin pages belong to Ruaa (P7); they use the other members' resources directly, never copies.
- **Changes to someone else's work:** report the need and coordinate with the owner; don't edit it yourself.

## Pages per member

### P1 — Ahmad: Purchase, Cart & Inventory

- 30 Shopping Cart — `/cart`
- 31 Checkout — `/checkout`
- 32 Payment — `/payment`
- 33 Order Confirmation — `/orders/confirmation/:id`
- 34 My Orders — `/account/orders`
- 35 Order Details — `/account/orders/:id`
- 44 Inventory Management — `/company/inventory`
- 48 Manage Orders — `/company/orders`

### P2 — Ghaith: Rental Management

- 11 Rental Details — `/rentals/details/:productId`
- 12 Rental Checkout — `/rentals/checkout`
- 13 Rental Confirmation — `/rentals/confirmation/:id`
- 14 My Rentals — `/account/rentals`
- 15 Rental Order Details — `/account/rentals/:id`
- 43 Manage Rentals — `/company/rentals`
- 47 Availability Calendar — `/company/availability`

### P3 — Abdallah: Booking, Events & Authentication

- 18 Service Booking — `/services/:id/book`
- 19 My Bookings — `/account/bookings`
- 22 Venue Booking — `/venues/:id/book`
- 25 Catering Booking — `/catering/:id/book`
- 26 Create Event — `/events/create`
- 27 My Events — `/events`
- 28 Event Details — `/events/:id`
- 29 Event Requirements — `/events/:id/requirements`
- 36 Login — `/login`
- 37 Register — `/register`
- 46 Manage Bookings — `/company/bookings`

### P4 — Saif: Products & Public Pages

- 01 Home Page — `/`
- 02 About Us — `/about`
- 03 Contact Us — `/contact`
- 06 Products Listing — `/products`
- 07 Product Details — `/products/:id`
- 08 Compare Products — `/products/compare`
- 09 Wishlist — `/wishlist`
- 10 Advanced Search — `/search`
- 42 Manage Products — `/company/products`

### P5 — Lujain: Services, Venues & Catering

- 16 Services Listing — `/services`
- 17 Service Details — `/services/:id`
- 20 Venues Listing — `/venues`
- 21 Venue Details — `/venues/:id`
- 23 Catering Listing — `/catering`
- 24 Catering Details — `/catering/:id`
- 45 Manage Services — `/company/services`

### P6 — Amani: Profiles & Companies

- 04 Companies Listing — `/companies`
- 05 Company Profile — `/companies/:id`
- 38 My Profile — `/account/profile`
- 39 My Addresses — `/account/addresses`
- 40 My Reviews — `/account/reviews`
- 41 Dashboard Home (Company) — `/company/dashboard`
- 49 Financial Reports — `/company/reports`
- 50 Company Profile Management — `/company/profile`

### P7 — Ruaa: Admin Dashboard

- 51 Admin Dashboard Home — `/admin/dashboard`
- 52 Manage Users — `/admin/users`
- 53 Manage Companies — `/admin/companies`
- 54 Manage Products — `/admin/products`
- 55 Manage Services & Venues — `/admin/services-venues`
- 56 Manage Categories — `/admin/categories`
- 57 Manage Orders & Rentals — `/admin/orders-rentals`
- 58 Manage Bookings — `/admin/bookings`
- 59 Reports & Analytics — `/admin/reports`

## Company dashboard (pages 41–50): shared by function

The company dashboard is **not** owned by one person. Each page belongs to the member whose data and workflow it manages:

| # | Page | Owner | Route |
|---:|---|---|---|
| 41 | Dashboard Home (Company) | P6 Amani | `/company/dashboard` |
| 42 | Manage Products | P4 Saif | `/company/products` |
| 43 | Manage Rentals | P2 Ghaith | `/company/rentals` |
| 44 | Inventory Management | P1 Ahmad | `/company/inventory` |
| 45 | Manage Services | P5 Lujain | `/company/services` |
| 46 | Manage Bookings | P3 Abdallah | `/company/bookings` |
| 47 | Availability Calendar | P2 Ghaith | `/company/availability` |
| 48 | Manage Orders | P1 Ahmad | `/company/orders` |
| 49 | Financial Reports | P6 Amani | `/company/reports` |
| 50 | Company Profile Management | P6 Amani | `/company/profile` |

## Shared files (no single owner)

Used by everyone. Change them in small, separate commits and tell the team first:

| Path | Purpose |
|---|---|
| `src/app/app.routes.ts` | All 59 routes. Already complete; Abdallah adds guards (ABD-05) after the team agrees the guard table. |
| `src/app/app.config.ts` | App providers. The first member who needs HTTP adds `provideHttpClient()`; Abdallah adds Firebase providers (ABD-02). |
| `src/app/layouts/` | Temporary development navigation and the three layouts. Who builds the real header, footer and sidebars is an open team decision. |
| `src/app/shared/` | Shared UI (buttons, cards, booking card, status badges). Build once, reuse everywhere (`AGENTS.md`). |
| `src/app/services/`, `src/app/models/` | One service/model per resource, written by the resource owner. |
| `src/environments/environment.ts` | One row per MockAPI project; each owner fills in only their own URL. |
| `src/styles.css` | Global base styles on top of `design-system/tokens.css`. |
| `AGENTS.md`, `docs/`, `tasks/README.md` | Team rules and shared documentation. Change a rule, field or status in `AGENTS.md` first. |

## Deferred scope (brief items 22–31)

Not part of the 59 pages. Built only if the instructor confirms they are required now. No routes, resources, tasks or code exist for them.

| Item | Feature | Suggested owner (PDF page 1) | Status |
|---:|---|---|---|
| 22 | RFQ & Vendor Bidding System | Abdallah | Deferred — Instructor Confirmation Required |
| 23 | Smart Inventory & Equipment Tracking | Ghaith + Ahmad | Deferred — Instructor Confirmation Required |
| 24 | Digital Contracts & Rental Deposits | Ghaith | Deferred — Instructor Confirmation Required |
| 25 | Event Management Dashboard | Abdallah | Deferred — Instructor Confirmation Required |
| 26 | Event Collaboration & Team Management | Abdallah | Deferred — Instructor Confirmation Required |
| 27 | Multi-Event Management | Abdallah | Deferred — Instructor Confirmation Required |
| 28 | Real-Time Notifications & Alerts | Ruaa | Deferred — Instructor Confirmation Required |
| 29 | Supplier Performance & Quality Score | Amani | Deferred — Instructor Confirmation Required |
| 30 | Post-Event Analytics & Performance Reports | Ruaa + Abdallah | Deferred — Instructor Confirmation Required |
| 31 | Multi-Language & Multi-Currency Support | Ruaa + whole team | Deferred — Instructor Confirmation Required |

If confirmed, the PDF adds two projects: **Amani** creates a Quotations API (`rfqs`, `vendorOffers`) for Abdallah, and **Ruaa** creates a Notifications API (`notifications`), for 12 projects and 20 resources in total, still at most two projects per member.

AI features (brief items 1–21) are out of scope.
