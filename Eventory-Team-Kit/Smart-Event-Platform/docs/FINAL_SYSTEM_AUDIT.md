# Eventory: final system audit (2026-12-09)

Requested by Ahmad (P1, coordinator). This audit compares the project brief (`Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx`, AI features excluded) and the later business rules (roles, delivery partnerships, 15% delivery fee) with the running application. Results come from browser tests of the real Angular app. A build or unit test alone isn't counted as proof.

Nothing in this audit has been committed, pushed or deployed.

## 1. How it was tested

- **App:** `ng serve` with a temporary test configuration that only swaps Firebase for the local emulator (removed afterwards). All other data went to the team's live MockAPI projects.
- **Accounts:** disposable emulator accounts, registered through the app's own register page and approved through the admin page:
  - 1 admin
  - Company A and Company B
  - Delivery A and Delivery B
  - 11 service providers, one for every non-delivery service category (Event Planning & Coordination plus 41–50)
  - Customer A and Customer B
- **Tools:** Playwright scripts drove Microsoft Edge (headless). They clicked through the same pages a user would. Each saved result was then re-read from MockAPI or Firebase.
- **Test data:** tagged `AUD701C40`. All of it (15 companies, 17 profiles, 1 product, 2 orders, 2 rentals, 16 bookings/events, 12 services, a package, a venue, a catering offer, 5 reviews, a wishlist entry, a cart and a contact message) was deleted afterwards. A backup was saved first. No other team member's records were changed.
- **Persistence:** checked by reloading pages, signing out and back in, and opening the same record from the other role's dashboard.
- **Test scripts:** kept in the session scratchpad (`e2e/a1-setup.mjs` … `a6b.mjs`). They aren't part of the repository.

## 2. Requirements verification matrix

Status values:
- **Verified:** fully implemented and verified in the browser.
- **Fixed:** fixed and verified.
- **Earlier pass:** verified in the earlier pass the same day and not repeated here.
- **Not browser-tested:** implemented, not browser-tested in either pass.
- **Partial:** partially implemented.
- **Excluded:** not applicable or excluded.

### 2.1 User types (brief section 3)

| Requirement | Role | Where | Status | Browser result / notes |
|---|---|---|---|---|
| Company account, profile and contact details | Company | `/register`, `/company/profile` | Verified | Registered, approved by admin, listing published |
| Sell, rent or both; sale, daily and weekly prices | Company | `product-form` | Verified | Product saved as "both", 100 / 10 / 50 JOD |
| Quantities and availability periods | Company | `product-form` | Verified | Quantity 10, available until +60 days. A negative quantity is refused |
| Rental, delivery and return terms; deposit; additional fees | Company | `product-form`, `product-details`, `rental-details` | Verified | All saved and shown. The deposit is 20% of the rental subtotal, refundable |
| Manage purchase and rental orders; track revenue | Company | `/company/orders`, `/company/rentals`, `/company/reports` | Verified | Confirm, reject, return. Report 200 sales + 40 rentals; delivery 48 shown separately |
| Business profile with specialised services | Service provider | `/provider/services` | Verified | One service per category for all 11 categories |
| Descriptions, photos, prices, packages | Service provider | `/provider/services` | Verified | Package "Full Wedding Package" shown on the service page and selectable when booking |
| Service scope, covered locations, available dates | Service provider | `/provider/services`, `/services/:id` | Verified | Scope and "Amman, Irbid" shown. Only the listed dates can be booked |
| Receive, accept and reject booking requests; update status | Service provider | `/provider/bookings` | Verified | 11 accepted, 1 rejected, 1 completed. Each provider saw only its own bookings |
| Portfolio, gallery and customer reviews | Service provider | `/provider/profile`, `/provider/portfolio`, `/companies/:id` | Verified | Gallery image saved and shown on the portfolio and public profile. Service review shown |
| Browse products, services and companies | Customer | public pages | Verified | |
| Search, filter and compare offers and prices | Customer | `/search`, `/products`, `/products/compare` | Verified | Company filter, text search, compare table with prices and availability |
| Buy or rent for a period | Customer | cart, checkout, rentals | Verified | See sections 3 and 4 |
| Book venues and services; order catering | Customer | `/services|venues|catering/:id/book` | Verified | |
| Create events; manage requirements and budget | Customer | `/events/*` | Verified | Past date and 0 attendees refused. Requirement linked to the product. Budget 3,000, committed 142, remaining 2,858 |
| Mock payments; track orders and bookings | Customer | `/payment`, `/account/*` | Verified | Mock card. A simulated failure creates no order |
| Wishlist; rate and review products and services | Customer | `/wishlist`, review sections, `/account/reviews` | Verified | Product, service and company reviews all listed in My Reviews |
| Manage users, companies and providers; approve or suspend | Admin | `/admin/users`, `/admin/companies` | Verified | Suspended customer and company blocked at login; company listing hidden; reactivation restores both |
| Manage products, services, venues and categories | Admin | `/admin/products`, `/admin/services-venues`, `/admin/categories` | Verified | Category add, rename, delete. Deleting a category in use is refused (checked in code, see §6) |
| Monitor orders, rentals and bookings | Admin | `/admin/orders-rentals`, `/admin/bookings` | Verified | Live totals (20 orders, 19 rentals, 24 bookings) |
| Platform content, reports and statistics | Admin | `/admin/dashboard`, `/admin/reports` | Fixed | Statistics come from live API counts. **Added:** Contact Us messages now appear on the admin dashboard (they were saved but never shown) |

### 2.2 Equipment categories (brief section 4)

| Requirement | Status | Notes |
|---|---|---|
| 7 equipment categories from the brief | Verified | Administration API ids 33–39, exactly the brief's list |
| Service categories | Verified | 11 categories plus Delivery (id 51), kept as decided ("keep the 12") |

### 2.3 Sale and rental mechanism (brief section 5)

| Requirement | Status | Browser result |
|---|---|---|
| Product page shows sale price, rental price, quantity, terms and dates | Verified | 100 JOD, 10 per day, 50 per week, 10 in stock, terms |
| Rental price = quantity × daily price × days | Verified | 4 × 10 × 3 = 120 JOD |
| Weekly pricing | Verified | 1 chair × 8 days = 1 week × 50 + 1 day × 10 = 60 JOD |
| Early return handled by platform rules | Verified | Returned on day 1: charge 40 JOD + delivery fee 18 kept (58 JOD), status `returnedEarly` |
| Availability check over the period; no over-booking of overlapping dates | Verified | Customer B's 5 chairs on overlapping days refused at approval ("4 units available throughout that period") |
| Status, duration, delivery date and return date trackable by customer and company | Verified | Rental #18 shown to both with dates, delivery provider and status |

### 2.4 Pages 1–59

| # | Page | Status | Notes |
|---|---|---|---|
| 1 | Home | Earlier pass | |
| 2 | About | Not browser-tested | Static page |
| 3 | Contact | Fixed | Invalid email refused. Message saved and now visible to admins |
| 4 | Companies listing | Verified | Suspended company hidden |
| 5 | Company profile | Verified | Products, gallery, reviews; customer posted a company review |
| 6 | Products listing | Verified | Company filter |
| 7 | Product details | Verified | Prices, terms, reviews. Comments and replies verified in the earlier pass |
| 8 | Compare products | Verified | |
| 9 | Wishlist | Verified | |
| 10 | Advanced search | Verified | Finds products, services and companies |
| 11 | Rental details | Verified | Quote, validation (end before start, past start, quantity above available) |
| 12 | Rental checkout | Verified | Address fields, delivery 15%, deposit, "Confirm and pay" |
| 13 | Rental confirmation | Verified | Shows Pending |
| 14 | My rentals | Verified | Rejected and returned rentals under Past |
| 15 | Rental order details | Verified | Company, period, delivery provider, status, receipt confirmation |
| 16 | Services listing | Verified | |
| 17 | Service details | Verified | Scope, locations, packages, book button |
| 18 | Service booking | Verified | Unlisted dates not offered; 0 guests refused; slot conflict refused |
| 19 | My bookings | Verified | Approved, completed, rejected |
| 20–22 | Venues listing, details, booking | Verified | Same-day second request refused; booked dates shown |
| 23–25 | Catering listing, details, booking | Verified | Below-minimum guest count refused; menu selection |
| 26 | Create event | Verified | |
| 27 | My events | Verified | Edit form prefilled; delete offered |
| 28 | Event details | Verified | Linked bookings and budget |
| 29 | Event requirements | Verified | Checklist linked to a catalog product |
| 30 | Shopping cart | Verified | Quantity above stock refused ("Only 10 available") |
| 31 | Checkout | Verified | Subtotal 200 + delivery (15%) 30 = 230 JOD. Missing building number refused. Saved address offered |
| 32 | Payment | Verified | Mock card. Simulated failure: no order |
| 33 | Order confirmation | Verified | |
| 34 | My orders | Verified | Persists after sign-out and sign-in |
| 35 | Order details | Verified | Status timeline, provider, fee, receipt confirmation. Another customer can't open it |
| 36 | Login | Verified | Pending, suspended and rejected accounts blocked. Fingerprint/Face ID and Google sign-in were not tested (they need a real device or Google account) |
| 37 | Register | Verified | Invalid email and mismatched password refused. Businesses start pending |
| 38 | My profile | Verified | Invalid phone refused. Edit persists after reload. Password change not tested |
| 39 | My addresses | Verified | Invalid postal code refused. Address offered at checkout |
| 40 | My reviews | Verified | |
| 41 | Company dashboard home | Earlier pass | |
| 42 | Manage products | Fixed | Long product names overlapped the next column (fixed) |
| 43 | Manage rentals | Verified | Approve, refuse over-allocation, reject, record early return |
| 44 | Inventory | Verified | 10 total, 2 sold, 8 available; a cancelled order releases its unit |
| 45 | Manage services | Verified | Each provider is offered only its own category |
| 46 | Manage bookings | Verified | |
| 47 | Availability calendar | Not browser-tested | Not exercised in either pass |
| 48 | Manage orders | Verified | Confirm, reject, reassign delivery |
| 49 | Financial reports | Verified | Base amounts; delivery share separate; cancelled and rejected excluded |
| 50 | Company profile management | Verified | Gallery edit through the provider profile page |
| 51 | Admin dashboard | Fixed | Live counts; contact messages added |
| 52 | Manage users | Verified | Suspend and reactivate |
| 53 | Manage companies | Verified | Approve, suspend, reactivate, listing visibility |
| 54 | Manage products | Verified (list) | Admin edit and delete not repeated (earlier pass) |
| 55 | Manage services & venues | Verified (list) | |
| 56 | Manage categories | Verified | Add, rename, delete |
| 57 | Manage orders & rentals | Verified | |
| 58 | Manage bookings | Verified | |
| 59 | Reports & analytics | Verified | Loads live totals |
| AI 1–21, advanced 22–31 | — | Excluded | Out of scope by request |

### 2.5 Business rules added after the brief

| Rule | Status | Browser result |
|---|---|---|
| Five separate roles, dashboards and guards | Verified | Customer, company, provider and delivery each refused the other dashboards (13 forbidden routes tried) |
| A company requests a partnership; the provider accepts or rejects | Verified | A → Delivery A and B; B → Delivery A. Delivery A approved A and rejected B; Delivery B approved A |
| An approval doesn't extend to other companies | Verified | Company B still had 0 approved partners and couldn't add products. Delivery B's partner list showed only Company A |
| At least one approved partner before creating a product | Verified | "Add product" disabled with "Get an approved delivery partner before adding a product" |
| Only approved partners can be assigned | Verified | The product form lists approved partners only. Reassignment offered only Delivery B after Delivery A rejected |
| No admin approval for partnerships | Verified | |
| The assigned provider receives the request only after company approval | Verified | Not visible before; visible after confirmation; not visible to Delivery B |
| The provider accepts or rejects a delivery; the company reassigns after a rejection | Verified | Rejected by A → reassigned to B → accepted, shipped, delivered → customer confirmed receipt → `completed` |
| 15% fee on the equipment subtotal, shown at checkout | Verified | 200 + 30 = 230 (purchase); 120 + 18 (rental) |
| Company gets 100%, delivery provider gets the 15% | Verified | Company report 200 / 40. Delivery B earned 30 (purchase); Delivery A earned 18 (rental); Delivery A earned 0 for the purchase it rejected |
| Fee never applied twice; not applied to service bookings | Verified | Booking estimate 142 JOD for a 142 JOD service (no fee) |
| Rejected or cancelled transactions generate no revenue | Verified | Customer B's cancelled order (115 JOD) and rejected rental excluded |
| Stock never negative; overlapping rentals limited | Verified | See §2.3 |

## 3. Features that already existed and worked

Every row marked **Verified** in §2. This includes Codex's delivery workflow, which was completed in the hour before this audit:
- partnership requests
- delivery assignment, rejection and reassignment
- the separate 15% fee line
- rental payment
- customer receipt confirmation

Its browser behaviour matched the business rules. It also kept the stock rule from the previous pass (an approved rental holds only its quantity on its own days).

## 4. Missing features implemented in this audit

| Feature | Files | Responsible |
|---|---|---|
| Admin inbox for Contact Us messages (brief 3.4 "manage platform content"). Messages were stored in `contactMessages` but no page showed them | `pages/admin/admin-dashboard-home/admin-dashboard-home.html`, `.ts` | Ruaa (P7) |

## 5. Bugs fixed in this audit

| Bug | Fix | Files | Responsible |
|---|---|---|---|
| Company products table: long product names ran over the Offer column, and the Delete button was clipped | The name and thumbnail now sit in one flex wrapper inside the cell; the actions cell stays a normal table cell | `company-manage-products.html`, `.css` | Saif (P4) |
| A slow MockAPI booking request showed the raw browser text "signal timed out" | Timeouts and network errors now say the service didn't answer in time, and (for a write) to check My Bookings before retrying, because a slow write may still have been saved | `services/booking-events-client.ts`, new `booking-events-client.spec.ts` | Abdallah (P3) |

## 6. Test results

| Suite | Result |
|---|---|
| `npm run build` (production) | Pass. Existing size-budget warnings only |
| Angular unit tests (`ng test`) | 40 / 40 pass (7 files, including the 2 new regression tests) |
| Node tests (inventory, pricing, company DTO, P6 data, date range, Stripe checkout, passkey service) | 28 / 28 pass |
| Firebase rules tests (emulator) | "All rule checks passed" |
| Passkey browser test (`server/passkeys/browser.test.mjs`) | Not run: needs the passkey server on port 4306 |
| Browser tests: accounts, guards, partnerships | 22 checks pass (after correcting test selectors) |
| Browser tests: purchase lifecycle | 15 checks pass |
| Browser tests: rental lifecycle | 13 checks pass |
| Browser tests: bookings across 11 categories | 37 / 40 on the final run. The 3 misses: one MockAPI timeout (that booking flow passed later in the event test) and two test-script issues; no app defects |
| Browser tests: customer features and events | 18 checks pass |
| Browser tests: admin | 9 checks pass |

Category deletion protection was checked in code instead of the browser. `confirmDelete` reads current product and service usage and refuses deletion while the category is in use. The browser test was dropped because, had the guard failed, it would have deleted a real shared category.

## 7. Firebase and MockAPI changes

- **Firebase:** no rule or configuration changes. Nothing deployed.
- **MockAPI:** no schema changes. Test records were created and then deleted, and no other records were changed.

## 8. Remaining limitations

- **MockAPI isn't a secure or transactional backend.** Role and ownership checks for orders, rentals, bookings and partnerships run in the Angular services. Anyone calling MockAPI directly can bypass them. Only accounts, roles and approval status are protected by Firebase rules.
- **MockAPI is sometimes slow.** One booking request timed out during the run. Lists can lag a few seconds behind a write, so a page opened right after a change may show the old status until refreshed.
- **Mixed languages.** These pages are in Arabic while the rest of the app is English:
  - My Profile and My Addresses (Amani)
  - the public Companies page
  - company and provider reports and dashboards

  AGENTS.md asks to keep each member's language, so they were not translated.
- **Admin tables show IDs instead of names.** The orders table shows the customer's Firebase uid.
- **Delivery fee on early return.** The fee stays at the original amount after an early return (contract decision).
- **Duplicate booking edge case (fixed 2026-12-10).** A customer could request a slot that already had a *completed* booking (seen once on a future date marked completed early). Completed bookings now hold their slot like approved ones (`holdsSlot` in `bookings-api.ts`, also used for the booked dates in the catalog), and a booking can be marked complete only on or after its date (Asia/Amman). Covered by `bookings-api.spec.ts`.

## 9. Not verified

- Fingerprint and Face ID unlock, Google sign-in, and password change.
- Availability calendar (page 47) and About page (page 2).
- Admin product edit and delete, and the Stripe Sandbox hosted checkout. Both were covered in earlier passes or server tests, not repeated here.
- Comments with replies, the home page and the company dashboard home: verified in the earlier pass the same day, not repeated.

## 10. Open business questions

1. **Customer cancellation.** Customers can't cancel their own pending order, rental or booking. Only the company or provider can reject or cancel. The brief doesn't require it, and adding it raises refund rules for paid orders, so it was not added.
2. **Re-requesting a partnership.** After a delivery provider rejects a request, the company can't send another one to the same provider. Should it be allowed?
3. **Payment for bookings.** Service, venue and catering bookings are requests with no mock payment step; only orders and rentals are paid. Is a booking payment wanted?
4. **Venue and catering listings.** Any approved service provider can add venues and catering, whatever their category, because there are no Venue or Catering categories (the 12 categories were kept by decision).

## 11. Readiness assessment

The core flows the brief and the later rules require work end to end in the browser:
- purchase, with delivery assignment, rejection and reassignment
- rental, with overlap control and early return
- bookings in every service category
- events with requirements and budget
- reviews, wishlist and search
- the admin approval, suspension, catalog and monitoring pages

Revenue splits are correct and counted once. The platform is ready to demonstrate.

Before the demo, decide the four questions in §10. Also remember that MockAPI can be slow, so refresh a page if a status looks stale.
