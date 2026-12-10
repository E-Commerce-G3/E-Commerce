# Integration report (stabilization phase)

Branch `ahmad`, 2026-12-09. Coordinator: Ahmad (P1), working in [Full Integration Mode](../AGENTS.md#full-integration-mode-permanent-authorized-by-coordinator-ahmad-p1-2026-12-09). Related: [data contracts](data-contracts.md), [data integrity report](data-integrity-report.md), [integration test report](integration-test-report.md).

## Branches inspected

All remote branches were fetched and compared with `ahmad`, read-only.

| Branch | Commits not in `ahmad` | Action |
|---|---|---|
| `main` | `ce03dd3` (merge of develop), `5eeba88` | Merged. `5eeba88` has the same content as `934017b` (admin account listing), which `ahmad` already had. No conflicts. |
| `develop` | `5eeba88` | Included through `main`. |
| `saifkhatatbeh` | `9fefd11` (home: daily price on the rent row, equipment categories only) | Merged. No conflicts. |
| `abdallah`, `feature/roaa-admin`, `lujain`, `Amani`, `ghaith`, `codex/ahmad-ahm-01` | none | Already contained in `ahmad`. |

`main`, `develop` and `saifkhatatbeh` still contain the old `getCartTestUid` test identity in the cart, checkout, payment and order pages. That is the cause of Saif's report that Buy opens an empty cart or the login page. `ahmad` replaced it with the Firebase session in `8f5b07e`. The fix reaches the team when `ahmad` is merged. Browser test D0 verifies it.

## Root causes found

1. **Account administration was disconnected.** Manage Users (52) had no data source. Manage Companies (53) listed company records only, so pending accounts without a listing were invisible. The Admin Dashboard (51) and Reports (59) showed users as unavailable. `AuthService.listAccounts()` existed but was not used.
2. **Company visibility could never change.** Registration creates a `hidden` listing, and `CompaniesApi.updateCompany` omits `status`. No page could make an approved company visible.
3. **`PATCH` is blocked by MockAPI CORS.** `CompaniesApi.updateCompany` used `PATCH`, which every browser rejects (MockAPI allows `GET`, `PUT`, `POST`, `DELETE`). No company profile edit could ever save.
4. **Six of Amani's pages were UI shells.** My Profile (38), My Addresses (39), My Reviews (40), Company Dashboard (41), Financial Reports (49) and Company Profile Management (50) showed "identity not available" notices, or local preview data, even though `AuthService`, `UsersApi`, `CurrentCompany` and `ReviewsApi` exist.
5. **Categories leaked across types and caches.** Product forms, filters and search listed service categories. The services form took a free-text "Demo category". The services catalog had its own hard-coded `/categories` reader. `MarketplaceDirectory` cached categories and companies forever, through `shareReplay` over a completed request.
6. **Unsafe deletions.** Products, services, venues, catering and packages could be deleted while orders, rentals or bookings referenced them. Category deletion gave no detail, and changing a category's type could orphan its listings.
7. **Advanced Search** showed "Service, venue and catering search is not available yet" although Lujain's services exist.
8. **Rules parity.** `firebase/database.rules.json` matches the live rules. The Firebase Emulator can't compile its `\s` email pattern, so emulator tests need a generated copy (see the test report).

## Changes by file and owner

| File | Owner | Change | Compatibility |
|---|---|---|---|
| `src/app/pages/admin/admin-manage-users/*` | Ruaa (P7) | Accounts from `AuthService.listAccounts()`, with search, type and status filters, statistics, a details dialog (MockAPI profile and company listing by exact UID), suspend, reactivate and approve through `updateAccountStatus()`. Re-reads before and after every write. No action on your own account. | New `admin-manage-users-dialog.css`. Existing classes kept. |
| `src/app/pages/admin/admin-manage-companies/*` | Ruaa (P7) | Joins listings to `listAccounts()` by UID. Shows company and provider accounts without a listing, flags duplicate owners, and adds show/hide listing (active accounts only). Account status and visibility stay separate. Re-reads before writes. Falls back to per-UID reads when the list can't be read. | Row key is now the UID. |
| `src/app/pages/admin/admin-dashboard-home/*` | Ruaa (P7) | Live user and pending-approval counts, purchase sales, and recent order and rental activity. | Styles split into `admin-dashboard-activity.css` (CSS budget). |
| `src/app/pages/admin/admin-reports-analytics/*` | Ruaa (P7) | Customer count from Firebase. Purchase sales and the payment summary for the selected period. | — |
| `src/app/pages/admin/admin-manage-categories/admin-manage-categories.ts` | Ruaa (P7) | Usage check names the referencing products and services. A category's type can't change while it is in use. Refreshes the shared directory after changes. | Same delete rules, with more detail. |
| `src/app/services/companies-api.ts` | Amani (P6) | `PATCH` → `PUT` (CORS). New additive `setVisibility(id, status)` for page 53. | `updateCompany` signature unchanged. |
| `src/app/pages/account/my-profile/*` | Amani (P6) | Loads and saves the `users` profile by Firebase UID. Recreates a missing profile without duplicating it (`UsersApi.create` returns an existing match). Email is read-only (the sign-in email). Password change (current password + new password, 8 characters minimum, same rule as registration). | — |
| `src/app/services/auth.ts` | Abdallah (P3) | Additive `changePassword(current, next)`: re-authenticates with the current password, then `updatePassword`. Used by My Profile. | Existing methods unchanged. Nothing is stored outside Firebase Auth. |
| `src/app/pages/account/my-addresses/*` | Amani (P6) | Add, edit and delete `users.addresses` (proposed `UserAddress` shape). Every write re-reads the profile first. Checkout and Rental Checkout read the same list. | — |
| `src/app/pages/account/my-reviews/*` | Amani (P6) | The customer's reviews from `ReviewsApi`, by exact UID, with edit and delete. The local preview data is removed. | — |
| `src/app/pages/company/company-profile-management/*` | Amani (P6) | Profile form on `CurrentCompany` and `updateCompany`. Recreates a missing listing through `CompanyRegistrationApi.ensureProfile` (hidden). | — |
| `src/app/pages/company/company-metrics.ts` (new), `company-dashboard-home/*`, `company-financial-reports/*` | Amani (P6) | One loader scoped to the signed-in owner's `companies.id`. Sales, rental and booking revenue, pending work, top products, and a monthly report with a period filter. | — |
| `src/app/pages/marketplace/marketplace-directory.ts` | Saif (P4) | Completing streams, a 30-second cache, `refresh()`, `freshCategories$`, `categoriesOfType()`, and failure signals. | Same `companies$` and `categories$` (still complete, so `forkJoin` keeps working). |
| `products-listing.ts`, `advanced-search.*`, `product-form/*`, `company-manage-products.ts` | Saif (P4) | Product categories only. The form validates a missing category. Services tab added to Advanced Search. Product deletion is blocked while open orders or rentals reference the product. | — |
| `src/app/pages/company/company-manage-services/*`, `src/app/pages/services/catalog/catalog.ts` | Lujain (P5) | Service category selector storing the category ID. The catalog reads categories through the shared directory (no hard-coded URL). A missing category shows as "Uncategorized", never as a raw ID. Booked listings can't be deleted. | — |
| `src/app/pages/booking-flow/*` | Abdallah (P3) | The booking date is a list of the listing's upcoming `availableDates` (free date picker removed). With no dates, submit is disabled and says why. The fresh recheck on submit is unchanged. | The same rules for service, venue and catering bookings. |
| `src/app/pages/auth/*` (Login 36, Register 37), `src/app/services/auth.ts`, `company-registration-api.ts`, `layouts/auth-layout/auth-layout.css` | Abdallah (P3), Amani (P6), Ghaith (P2) | Login and Register rebuilt: Google sign-in, forgot password, friendly error messages, safe `returnUrl`, a multi-step register with selectable account-type cards, a password strength meter and a business step. AuthService gets additive `login`, `logout`, `loginWithGoogle`, `resetPassword`, `completeRegistration` and `needsAccountSetup`, plus `profile()`, `role()` and `isAuthenticated()` signals. Customers stay signed in after registering. The registration adapter accepts optional location, description and logo. The auth layout gets a dark-mode header. | `signIn`, `register`, `sessionAccess`, `listAccounts` and `updateAccountStatus` keep their behavior. The RTDB schema is unchanged; business details go to the MockAPI listing. |
| `src/app/services/commerce-reporting.ts` (new) | Ahmad (P1) | Shared sales and payment definitions. | — |
| `firebase/rules.test.mjs`, `firebase/emulator.json`, `firebase/prepare-emulator-rules.mjs` (new) | Abdallah (P3) area, test-only | Emulator rules tests. `database.rules.json` itself is unchanged and matches the live rules. | Generated copy git-ignored. |
| `scripts/audit-data.mjs`, `scripts/seed-categories.mjs` (new) | Ahmad (P1) | Read-only audit and idempotent seed (dry run by default). | Never write without `--apply`. |
| `AGENTS.md`, `docs/*`, `tasks/ahmad.md`, `.gitignore` | shared | Integration Mode, decisions and reports. AHM-10 status. Emulator rules copy ignored. | — |

## Roles, delivery partners and pricing (2026-12-09)

Requested and decided by Ahmad (P1) as coordinator: request + accept partnerships, the 15% replaces the flat delivery fees, Delivery is added as a 12th service category, and products get an available-from/until window.

| File | Owner | Change | Compatibility |
|---|---|---|---|
| `firebase/database.rules.json`, `firebase/rules.test.mjs` | Abdallah (P3) | Admins may set `status: rejected`. One emulator test added. | **Not deployed.** Run `firebase deploy --only database` (Ahmad) before Reject works on the live project; until then the write fails and the page shows its error. |
| `src/app/services/auth.ts` | Abdallah (P3) | `AccountStatus` adds `rejected`; login and registration block it with a message. `homeForAccount` sends service providers to `/provider`. Registration passes the provider's category to the listing. | Existing methods unchanged. |
| `src/app/services/company-registration-api.ts` | Abdallah (P3) / Amani (P6) | Optional `categoryId` and `type` (category name) for provider listings. | Companies still get `type: ''`. |
| `src/app/pages/auth/register/*`, `auth-form.css` | Abdallah (P3) | Providers choose one service category on step 3 (required). | Customers and companies unchanged. |
| `src/app/pages/admin/admin-manage-companies/*`, `admin-manage-users/*` | Ruaa (P7) | Reject button for pending business applications, a Rejected filter and statistic, approve-after-reject. Manage Companies adds a role filter (company / service provider / delivery provider) and shows the provider category. | Approve, suspend and reactivate unchanged. |
| `src/app/models/company.ts`, `src/app/services/company-api-dto.ts` | Amani (P6) | Optional `categoryId` and `deliveryPartner` (JSON string in MockAPI). | `updateCompany` signature unchanged; PUT keeps fields that aren't sent, so the profile page never clears a partnership. |
| `src/app/services/delivery-partners.ts`, `delivery-pricing.ts`, `product-availability.ts`, `delivery-pricing.test.mjs` (new) | Ahmad (P1) | Partnership reads and writes (re-read before each write), price split, availability window, tests. | — |
| `src/app/services/products-api.ts` | Saif (P4) | Additive `listForCustomers()` and `getForCustomer()` (prices + 15%). | `list()` and `get()` unchanged. |
| `home.ts`, `products-listing.ts`, `advanced-search.ts`, `compare-products.ts`, `wishlist.ts`, `product-details.*` | Saif (P4) | Customer prices. Home lists the newest products first. Product details show the availability dates and count a product outside them as unavailable. | — |
| `product-form/*` | Saif (P4) | Sale price required above 0 when selling, daily price above 0 when renting, weekly optional. Shows the customer price. New Available from (required) / until (optional) dates. | Existing products get today as "from" when edited. |
| `src/app/services/p6-company-data.ts` | Amani (P6) | Public company pages show customer prices. | — |
| `company-dashboard-home/*`, `company-financial-reports/*`, `company-metrics.ts` | Amani (P6) | Serve `/company` and `/provider`: each shows only its own metrics and links. Sales and rental revenue are the company's share from 2026-12-09. | Same loader. |
| `company-manage-services.ts` | Lujain (P5) | A provider with a category can choose only that category. | Providers without one keep the full list. |
| `rental-rules.ts`, `rental-products.ts`, `rental-details.*`, `rental-checkout.*` | Ghaith (P2) | `RENTAL_DELIVERY_FEE` 5 → 0, customer prices, and the availability window in `validateRentalRequest` (optional third argument). | New error codes `beforeAvailable` and `afterAvailable`. |
| `commerce-catalog.ts`, `cart-pricing.ts`, `checkout-pricing.ts`, `checkout.html`, `payment.html`, `product-catalog.ts` | Ahmad (P1) | Customer prices in cart and checkout, 0 JOD delivery fee, cart issue for products outside their window or switched off. | `deliveryFee` stays in the checkout session (0). |
| `guards/account-access.ts`, `shared/session.ts`, `app.routes.ts`, `layouts/company-layout`, `provider-layout` (new), `delivery-layout` (new), `dashboard-layout.ts`, `public-layout.ts`, `dev-page-directory/page-directory.ts` | Ghaith (P2) shared UI, Ahmad (P1) | Separate guards and sidebars. Company sidebar: "Equipment & Products", Delivery partner; no services or bookings. `/company/services` and `/company/bookings` redirect to `/provider`. New icons. | AI routes stay under `/company`. |
| `src/app/pages/company/company-delivery-partner/*`, `src/app/pages/delivery/*` (new) | Ahmad (P1) | Company: choose, withdraw or end a delivery partner. Delivery provider: dashboard, partner requests, partner companies, deliveries (read-only), earnings. | Reads Orders, Rentals, Products and Companies through their owners' services. |
| `scripts/seed-categories.mjs` | Ahmad (P1) / Ruaa (P7) data | `['service', 'Delivery']` added. | **Applied 2026-12-09** with Ahmad's approval as coordinator: `Delivery` created as id `51`. A backup of the 18 earlier categories was saved first (`--backup`); nothing else was renamed or deleted. |

### Follow-up under Full Integration Mode (2026-12-09)

| File | Responsible | Change | Compatibility |
|---|---|---|---|
| `AGENTS.md`, `docs/ai-workflow.md`, `docs/ai-task-prompt.md`, `docs/shared-contracts.md` | shared | Permanent Full Integration Mode: ownership is responsibility, not an editing lock (decided by Ahmad). | Task files and statuses unchanged. |
| `admin-manage-categories.ts` | Ruaa (P7) | A category used by a provider listing (`companies.categoryId`) can't be deleted or change type. The Delivery category keeps its name and type. | Same flow, one more check. |
| `company-profile-management.*` | Amani (P6) | Service providers choose their service category (required); it saves `categoryId` and the name as `type`. Existing providers without a category can now set one. | Companies keep the free-text business type. |
| `company-order-updates.ts` | Ahmad (P1) | Additive `changeAsDeliveryPartner()`: the seller's accepted delivery partner moves orders confirmed → shipped → delivered with the same re-read and expected-status checks. `change()` now accepts company accounts only (providers have no orders). | `change()` signature unchanged. |
| `delivery-workspace.ts`, `delivery-deliveries.*` | Ahmad (P1) | Deliveries page: Mark shipped / Mark delivered for orders, Mark delivered for approved rentals (fresh partnership and rental reads first, sets `deliveryDate`). | Returns, confirming and cancelling stay with the seller. |
| `ai-b.routes.ts`, `ai-route-info.ts`, `ai-hub.ts`, `package-builder.*`, `app.routes.ts` | AI (Agent B) | The AI package builder moves to `/provider/ai/package-builder` (packages are services); `/company/ai/package-builder` redirects. | AI hub links follow. |
| `company-manage-services.*` | Lujain (P5) | Kept the uncommitted date-picker change for available dates (found in the working copy) together with the provider category restriction. | Same `availableDates` format. |
| `src/app/pages/commerce/cart-pricing.ts` | Ahmad (P1) | **Fix:** the availability check is inline again, with type-only imports. The value imports added earlier broke the Stripe server (`ERR_MODULE_NOT_FOUND`), which loads this file through Node's type stripping. | Same behaviour in the app. |
| `server/stripe/commerce.mts`, `server/stripe/checkout.mts` | Ahmad (P1) | **Fix:** the server quote uses customer prices (+15%), so Stripe payments match Checkout again. Orders get a real `createdAt`. | Stripe server tests 5/5. |
| `src/app/services/orders-api.ts` | Ahmad (P1) | **Fix:** orders send `createdAt` (now). MockAPI otherwise stores a random recent date, which broke the partnership date filter and the company share from 2026-12-09. Verified that MockAPI keeps the sent value. | Older orders keep their generated date. |
| `delivery-workspace.ts` | Ahmad (P1) | Open orders (confirmed, shipped) and rentals (approved, delivered) of a partner always show under Deliveries; earnings count only work since the partnership. | — |
| `server/core/data.ts`, `server/core/tools.ts`, `server/features/a-*.ts`, `b-visual-search.ts` | AI (Agents A and B) | Customer-facing AI tools read `customerProducts()` (prices + 15%); the rental fee copy is 0. Pricing advisor, package builder and RFQ keep company prices. | All server modules load. |
| `.gitignore` | shared | Kept the uncommitted `.env.local` entry (the Stripe server's secrets file). | `angular.json`'s local CLI analytics id stays uncommitted. |

**Browser verification (2026-12-09).** Playwright (Edge, headless) against the app on port 4300, with Firebase Auth and RTDB on the emulator (rules from `firebase/database.rules.json`, including `rejected`) and the live MockAPI with tagged `ITG…` fixtures. 35 checks passed: registration of a delivery provider (Delivery category), a company (no category) and a photography provider; categoryId/type stored; hidden listings; pending and rejected logins blocked with their messages; admin role filter, approve, reject, approve-after-reject and show listing; role routing and guards between `/company`, `/provider` and `/delivery`; separate sidebars and dashboards; provider service form and profile limited to its category; product form price and date validation with the customer-price hint; availability dates stored; home newest first at 115 JOD; product details and rental details prices and window errors; cart, checkout ("Delivery: Included") and mock-card payment creating a 115 JOD order; company confirms; partner request and accept; partner ships and delivers the order and delivers a rental; earnings 18 JOD (15 + 3); company report 100 sales + 20 rentals; the Delivery category can't be deleted while a provider uses it. Bugs found and fixed: the `createdAt` and Stripe issues above. All fixtures were deleted afterwards (backup kept in the session scratchpad); a second scan found none.

**Still open:** the live Firebase rules aren't deployed (the CLI on this machine isn't signed in). Until `firebase deploy --only database` runs, Reject fails on the live project; everything else works there.

Known limits: MockAPI has no transactions, so two companies' simultaneous requests can't conflict, but a company and its provider writing the same record at once can (each write re-reads first and reports a change). Existing service providers have no `categoryId`, so they stay general providers until they re-register or an owner sets it. Delivery partners ship and deliver; the selling company still confirms, cancels and records returns.

## Provider portfolio and reviews (AMA-02, 2026-12-09)

| File | Responsible | Change and compatibility |
|---|---|---|
| `src/app/app.routes.ts` | Abdallah (P3), shared routing | Added `/provider/portfolio` under the existing service provider guard. |
| `src/app/layouts/provider-layout/provider-layout.ts` | Ghaith (P2), shared UI | Added Portfolio & reviews to the service provider sidebar. |
| `src/app/pages/provider/provider-portfolio/provider-portfolio.ts` | Amani (P6) | Reads the signed-in provider's company record and matches reviews by target type and ID. For services, venues and catering, the target must belong to that provider. |
| `src/app/pages/provider/provider-portfolio/provider-portfolio.html` | Amani (P6) | Shows portfolio images, review text and ratings, and links to the existing profile editor. |
| `src/app/pages/provider/provider-portfolio/provider-portfolio.css` | Amani (P6) | Uses shared UI classes and tokens for the responsive gallery and review list. |
| `docs/page-registry.md` | Shared | Registered the new dashboard view alongside the 59 brief pages. |
| `tasks/amani.md` | Amani (P6) | Set AMA-02 to REVIEW. |

Browser checks in Edge covered sidebar navigation on desktop and mobile, saving a gallery edit through the profile and seeing it on the portfolio page, review ownership and target-type matching, broken image previews, and empty and retry states. The browser loaded two gallery images from live MockAPI using a demo identity supplied by the test. The live reviews collection was empty, so populated reviews and profile writes were verified with browser fixtures. `npm run build` passed and `npm test` passed all 33 tests.

## Admin product deletion (RUA-06, 2026-12-09)

| File | Responsible | Change and compatibility |
|---|---|---|
| `src/app/pages/admin/admin-manage-products/admin-manage-products.ts` | Ruaa (P7) | Checks fresh open orders and product-specific rental records after confirmation. Follows the company-side rule: delivered and cancelled orders retain their item snapshots, and rental records still need the product. |
| `src/app/pages/admin/admin-manage-products/admin-manage-products.html` | Ruaa (P7) | Opens a confirmation dialog from the product row and shows the blocking reason or retry action inside it. |
| `src/app/pages/admin/admin-manage-products/admin-manage-products-dialog.css` | Ruaa (P7) | Styles the native dialog backdrop and keeps the confirmation within the viewport. |
| `src/app/services/rentals-api.ts` | Ghaith (P2) | Rental list requests bypass the browser cache, so deletion checks use current records. Filters and response shapes are unchanged. |

Edge browser checks used isolated fixtures for confirmation and cancellation, an order added after the dialog opened, active and returned rentals, failed read and delete requests, and successful deletion. The build and all 33 tests passed. MockAPI checks and deletion are separate requests.

## Admin service, venue and catering management (RUA-07, 2026-12-09)

| File | Responsible | Change and compatibility |
|---|---|---|
| `src/app/pages/admin/admin-manage-services-venues/admin-manage-services-venues.ts` | Ruaa (P7) | Saves validated listing details through the corresponding catalog API. Checks bookings by item ID and type before deleting. Any matching booking blocks deletion. |
| `src/app/pages/admin/admin-manage-services-venues/admin-manage-services-venues.html` | Ruaa (P7) | Adds Edit and Delete to all three tabs, with a named confirmation and inline feedback. |
| `src/app/pages/admin/admin-manage-services-venues/admin-manage-services-venues-dialog.css` | Ruaa (P7) | Styles the dialog and lets row actions wrap on narrow screens. |
| `src/app/services/catalog-resource.ts` | Lujain (P5) | Accepts partial updates using MockAPI PUT. Local demo updates merge the same way, and callers can still send full updates. |
| `src/app/services/booking-events-client.ts` | Abdallah (P3) | List requests bypass the browser cache so the delete check uses current booking data. |
| `tasks/ruaa.md` | Ruaa (P7) | Moved RUA-07 to REVIEW. |

Edge browser checks with isolated fixtures covered editing and deleting each type, validation, cancellation, same-ID bookings for different listing types, booking lookup failure and retry, and the existing Products and Categories controls. The build and all 33 tests passed.

## Catalog, approvals, portfolios and delivery tracking (2026-12-09)

| Files | Owner | Change and compatibility |
|---|---|---|
| `products-api.ts`, `company-manage-products.ts`, `products-listing/*`, `product-details` page, `advanced-search` page | Saif (P4) | Newest numeric MockAPI IDs first. Product cards and purchase actions use the shared stock read. Customer pricing stays in ProductsApi. |
| `catalog-resource.ts`, `services/catalog/catalog.ts`, `catalog.html` | Lujain (P5) | Newest listings first. Approved bookings mark the matching service, venue or caterer as reserved. Existing partial edit support is preserved. |
| `auth.ts`, `register.spec.ts`, `companies-api.ts`, `admin-manage-companies` page, `admin-manage-users.ts`, `companies-listing` page | Abdallah (P3), Amani (P6), Ruaa (P7) | Admin approval publishes the business. Account and listing updates still use their respective stores. The directory handles an empty list and shows ratings from matching records. Previously approved hidden listings can be published from Manage Companies. Registration tests stub the category API. |
| `app.routes.ts`, `company-layout.ts`, `provider-portfolio` page | Ghaith (P2), Amani (P6) | Both sidebar routes share the portfolio view. It combines profile photos, completed transactions and reviews for the current business. |
| `inventory-api.ts`, `inventory-stock.ts`, `inventory-stock.test.mjs`, `rental-details` page, `rental-checkout` page, `company-manage-rentals` page | Ahmad (P1), Ghaith (P2) | An active approved transaction reserves the entire product across both sale and rental. Follow-up requests and approvals check fresh stock. Delivered sales still consume their sold quantity. |
| `bookings-api.ts`, `booking-request.ts`, `booking-rules.ts`, `booking-summary`, `company-manage-bookings` page | Abdallah (P3) | Checks active reservations by provider, listing type and ID, and by selected package. Provider completion and cancellation release the reservation. Customers and providers can see the booking stages. |
| `delivery-partners.ts`, `company-delivery-partner` page, `delivery-workspace.ts`, `delivery-deliveries` page, `models/rental.ts`, `rentals-api.ts` | Ahmad (P1), Ghaith (P2), Amani (P6) | Selecting a courier creates the active partnership in one step. Existing pending partnerships remain readable and actionable. Existing rental statuses are preserved. New rentals can carry a delivery address and an outbound timestamp. |
| `shared/fulfillment-timeline/*`, `order-details` page, `company-manage-orders` page, `rental-order-details` page | Ahmad (P1), Ghaith (P2) | Reuses the same milestones across customer, company and courier views. Open customer details periodically refresh saved statuses. Company and courier pages also offer a manual refresh. |

Browser verification covered creation and newest-first ordering, business publication, both portfolio views, competing purchase and rental approvals, cross-time booking conflicts, release after completion or return, and order and rental dispatch and delivery. Authenticated workflows used Firebase Emulator accounts and isolated API fixtures. Public directories were also checked on the live-configured local app. MockAPI has separate reads and writes, so simultaneous approval requests can still race.

## Brief compliance pass: rentals, bookings, events, reviews (2026-12-09)

Requested by Ahmad (P1). Ahmad chose to follow the brief over the whole-listing lock added earlier the same day.

| Files | Responsible | Change |
|---|---|---|
| `inventory-stock.ts`, `inventory-api.ts`, `inventory-stock.test.mjs`, `products-listing/*`, `product-details.html`, `advanced-search.html`, `rental-details.html` | Ahmad (P1), Saif (P4), Ghaith (P2) | Removed the `reserved` whole-listing lock. Orders consume their quantity. Approved rentals hold their quantity on their own days, end day included (matches rental pricing). Other dates and the remaining units stay available. |
| `bookings-api.ts`, `booking-request.ts`, `services/catalog/*` | Abdallah (P3), Lujain (P5) | An approved booking holds only its slot: a venue's day, or a service's or caterer's date and time. Other dates stay bookable. Listing pages show "Already booked" dates. The status transitions approved → completed/cancelled are kept. |
| `models/product.ts`, `product-form/*`, `product-details.html`, `rental-details.html`, `admin-manage-products.html` | Saif (P4), Ghaith (P2), Ruaa (P7) | Optional `deliveryTerms`, `returnTerms` and `additionalFees` (text, brief 3.1), shown to customers and admins. |
| `models/service.ts`, `company-manage-services.*`, `catalog.html` | Lujain (P5) | Optional service `scope` (brief 3.2/page 17). The services location field is labelled "Covered locations". |
| `product-reviews.ts`, `catalog.*`, `company-profile.*` | Saif (P4), Lujain (P5), Amani (P6) | The review component takes an optional `targetType`. Customers can now review services, venues, catering and companies, not only products. My Reviews lists them. |
| `delivery-deliveries.ts` | Ahmad (P1) | "To deliver" also lists items already sent out that still need "Mark delivered". |
| `booking-request`, `booking-summary`, `event-details`, `my-events` | Abdallah (P3) | Money shown as "2,000 JOD" like the rest of the app (was "JOD2,000.000"). |

Browser verification: Playwright (Edge) against emulator accounts and live MockAPI with tagged fixtures, all deleted afterwards. Covered: registration and approval of company, delivery and provider accounts; partner selection; product with terms; rental quote (4 × 2.3 × 3 = 27.6 JOD + deposit); date and quantity validation; request, approval, overlap limit (6 of 10 left; a 7th refused at approval); later dates fully available; partner dispatch and delivery; customer tracking; early return re-priced to days used (9.2 JOD); service, venue and catering listings and bookings; slot conflicts; accept, reject and complete; My Bookings; provider report (1500 JOD); event creation, requirements linking and budget (500 committed); purchase at 23 JOD a unit; partner ship and deliver; 15% earnings counted once (customer 55.20 = company 48 + partner 7.20); wishlist; reviews; comment replies; search; admin monitoring pages. `npm run build`, 33 unit tests, 15 node tests and 5 Stripe tests pass.

Observed limit: MockAPI filtered list reads can lag a few seconds behind writes, so a page opened right after a status change may show the old value until it is refreshed.

## Remaining items and owners

| Item | Owner | Dependency |
|---|---|---|
| Team confirmation of the visibility policy (admin-only show and hide) and the reporting definitions | Team (Amani, Ruaa, Ahmad) | Shared-contracts item 13 |
| Clean or relabel the test fixtures listed in the [data integrity report](data-integrity-report.md) | Saif, Lujain, Ghaith, Abdallah, Ahmad | Owner approval and a backup |
| Browser run of the rental (E) and booking (F) flows | Ghaith, Abdallah, Lujain | Done in the [final system audit](FINAL_SYSTEM_AUDIT.md) (2026-12-09) |
| `firebase-tools` emulator regex limitation | none | Handled by the generated copy |
| Merge `ahmad` into `develop`/`main` so the cart identity fix reaches Saif | Team | Pull request review |

## Delivery system integration

Coordinator-authorized integration on 2026-12-09. The delivery workflow now persists on the existing `companies`, `products`, `orders` and `rentals` resources. The cart continues to track quantities and is cleaned up after payment. Firebase supplies the signed-in account and role. Partnership approval happens in the delivery provider dashboard.

Orders are grouped by seller and assigned delivery provider and share a checkout reference. Each order or rental carries one active assignment, its saved address and fee, and its rejection history. Company approval opens the request in the same write. Reassignment keeps the original transaction and payment. A purchase rejected by the company closes through the existing `cancelled` status. A rental rejected by the company keeps its `rejected` status. Customer receipt completes a purchase and preserves the rental return workflow.

Older products remain editable and can be checked out once the company assigns an approved provider. Previously auto-selected partnerships return to pending for provider review. Existing order and rental records without a delivery snapshot keep their legacy fulfillment controls and historical pricing.

MockAPI persists the new fields on existing resources. Delivery actions check the current Firebase role and record ownership in the app and re-read the transaction before writing. MockAPI does not provide account-level authorization, transactional writes, or live synchronization across clients.

### Files and responsible members

**Ahmad (P1).** Team contracts and the TypeScript import shared with the Stripe server.

- [AGENTS.md](../AGENTS.md)
- [docs/integration-report.md](../docs/integration-report.md)
- [docs/mockapi-resources.md](../docs/mockapi-resources.md)
- [docs/shared-contracts.md](../docs/shared-contracts.md)
- [docs/stripe-sandbox.md](../docs/stripe-sandbox.md)
- [tsconfig.json](../tsconfig.json)

**Ahmad (P1).** Purchase checkout, Stripe compatibility, payment recovery, order ownership and completed inventory.

- [server/stripe/checkout.mts](../server/stripe/checkout.mts)
- [server/stripe/checkout.test.mts](../server/stripe/checkout.test.mts)
- [server/stripe/commerce.mts](../server/stripe/commerce.mts)
- [src/app/models/order.ts](../src/app/models/order.ts)
- [src/app/pages/commerce/checkout-session.ts](../src/app/pages/commerce/checkout-session.ts)
- [src/app/pages/commerce/checkout/checkout-pricing.ts](../src/app/pages/commerce/checkout/checkout-pricing.ts)
- [src/app/pages/commerce/checkout/checkout-profile.ts](../src/app/pages/commerce/checkout/checkout-profile.ts)
- [src/app/pages/commerce/checkout/checkout.html](../src/app/pages/commerce/checkout/checkout.html)
- [src/app/pages/commerce/checkout/checkout.ts](../src/app/pages/commerce/checkout/checkout.ts)
- [src/app/pages/commerce/commerce-catalog.ts](../src/app/pages/commerce/commerce-catalog.ts)
- [src/app/pages/commerce/my-orders/my-orders.html](../src/app/pages/commerce/my-orders/my-orders.html)
- [src/app/pages/commerce/my-orders/my-orders.ts](../src/app/pages/commerce/my-orders/my-orders.ts)
- [src/app/pages/commerce/order-details/order-details.html](../src/app/pages/commerce/order-details/order-details.html)
- [src/app/pages/commerce/order-details/order-details.ts](../src/app/pages/commerce/order-details/order-details.ts)
- [src/app/pages/commerce/order-receipt.ts](../src/app/pages/commerce/order-receipt.ts)
- [src/app/pages/commerce/payment/payment-attempt.ts](../src/app/pages/commerce/payment/payment-attempt.ts)
- [src/app/pages/commerce/payment/payment-flow.ts](../src/app/pages/commerce/payment/payment-flow.ts)
- [src/app/pages/commerce/payment/payment.html](../src/app/pages/commerce/payment/payment.html)
- [src/app/services/commerce-reporting.ts](../src/app/services/commerce-reporting.ts)
- [src/app/services/inventory-stock.test.mjs](../src/app/services/inventory-stock.test.mjs)
- [src/app/services/inventory-stock.ts](../src/app/services/inventory-stock.ts)
- [src/app/services/orders-api.ts](../src/app/services/orders-api.ts)

**Ghaith (P2).** Shared address and tracking controls use existing classes, badges and timeline.

- [src/app/layouts/company-layout/company-layout.ts](../src/app/layouts/company-layout/company-layout.ts)
- [src/app/layouts/delivery-layout/delivery-layout.ts](../src/app/layouts/delivery-layout/delivery-layout.ts)
- [src/app/shared/delivery-address-fields.ts](../src/app/shared/delivery-address-fields.ts)
- [src/app/shared/delivery-tracking.ts](../src/app/shared/delivery-tracking.ts)
- [src/app/shared/fulfillment-timeline/fulfillment-timeline.html](../src/app/shared/fulfillment-timeline/fulfillment-timeline.html)
- [src/app/shared/fulfillment-timeline/fulfillment-timeline.ts](../src/app/shared/fulfillment-timeline/fulfillment-timeline.ts)
- [src/app/shared/status-badge/status-badge.ts](../src/app/shared/status-badge/status-badge.ts)

**Amani (P6).** Existing company API and reporting support multiple partnerships and separate delivery fees.

- [src/app/models/company.ts](../src/app/models/company.ts)
- [src/app/pages/company/company-dashboard-home/company-dashboard-home.ts](../src/app/pages/company/company-dashboard-home/company-dashboard-home.ts)
- [src/app/pages/company/company-financial-reports/company-financial-reports.html](../src/app/pages/company/company-financial-reports/company-financial-reports.html)
- [src/app/pages/company/company-financial-reports/company-financial-reports.ts](../src/app/pages/company/company-financial-reports/company-financial-reports.ts)
- [src/app/pages/company/company-metrics.ts](../src/app/pages/company/company-metrics.ts)
- [src/app/services/companies-api.ts](../src/app/services/companies-api.ts)
- [src/app/services/company-api-dto.ts](../src/app/services/company-api-dto.ts)

**Ahmad (P1), with Ghaith (P2) for rental fulfillment.** One delivery workflow and fee calculation across dashboards.

- [src/app/models/delivery.ts](../src/app/models/delivery.ts)
- [src/app/pages/company/company-delivery-partner/company-delivery-partner.html](../src/app/pages/company/company-delivery-partner/company-delivery-partner.html)
- [src/app/pages/company/company-delivery-partner/company-delivery-partner.ts](../src/app/pages/company/company-delivery-partner/company-delivery-partner.ts)
- [src/app/pages/company/company-manage-orders/company-manage-orders.html](../src/app/pages/company/company-manage-orders/company-manage-orders.html)
- [src/app/pages/company/company-manage-orders/company-manage-orders.ts](../src/app/pages/company/company-manage-orders/company-manage-orders.ts)
- [src/app/pages/company/company-manage-orders/company-order-updates.ts](../src/app/pages/company/company-manage-orders/company-order-updates.ts)
- [src/app/pages/delivery/delivery-dashboard/delivery-dashboard.html](../src/app/pages/delivery/delivery-dashboard/delivery-dashboard.html)
- [src/app/pages/delivery/delivery-dashboard/delivery-dashboard.ts](../src/app/pages/delivery/delivery-dashboard/delivery-dashboard.ts)
- [src/app/pages/delivery/delivery-deliveries/delivery-deliveries.html](../src/app/pages/delivery/delivery-deliveries/delivery-deliveries.html)
- [src/app/pages/delivery/delivery-deliveries/delivery-deliveries.ts](../src/app/pages/delivery/delivery-deliveries/delivery-deliveries.ts)
- [src/app/pages/delivery/delivery-earnings/delivery-earnings.html](../src/app/pages/delivery/delivery-earnings/delivery-earnings.html)
- [src/app/pages/delivery/delivery-earnings/delivery-earnings.ts](../src/app/pages/delivery/delivery-earnings/delivery-earnings.ts)
- [src/app/pages/delivery/delivery-partner-companies/delivery-partner-companies.ts](../src/app/pages/delivery/delivery-partner-companies/delivery-partner-companies.ts)
- [src/app/pages/delivery/delivery-requests/delivery-requests.html](../src/app/pages/delivery/delivery-requests/delivery-requests.html)
- [src/app/pages/delivery/delivery-requests/delivery-requests.ts](../src/app/pages/delivery/delivery-requests/delivery-requests.ts)
- [src/app/pages/delivery/delivery-workspace.ts](../src/app/pages/delivery/delivery-workspace.ts)
- [src/app/services/delivery-flow.spec.ts](../src/app/services/delivery-flow.spec.ts)
- [src/app/services/delivery-partners.ts](../src/app/services/delivery-partners.ts)
- [src/app/services/delivery-pricing.ts](../src/app/services/delivery-pricing.ts)
- [src/app/services/delivery-workflow.ts](../src/app/services/delivery-workflow.ts)

**Saif (P4).** Required product assignments and compatibility for older products.

- [src/app/models/product.ts](../src/app/models/product.ts)
- [src/app/pages/company/company-manage-products/company-manage-products.html](../src/app/pages/company/company-manage-products/company-manage-products.html)
- [src/app/pages/company/company-manage-products/company-manage-products.ts](../src/app/pages/company/company-manage-products/company-manage-products.ts)
- [src/app/pages/company/company-manage-products/product-form/product-form.html](../src/app/pages/company/company-manage-products/product-form/product-form.html)
- [src/app/pages/company/company-manage-products/product-form/product-form.ts](../src/app/pages/company/company-manage-products/product-form/product-form.ts)
- [src/app/services/product-catalog.ts](../src/app/services/product-catalog.ts)
- [src/app/services/products-api.ts](../src/app/services/products-api.ts)

**Ghaith (P2).** Rental checkout and custody changes preserve approval, inventory and returns.

- [src/app/models/rental.ts](../src/app/models/rental.ts)
- [src/app/pages/company/company-manage-rentals/company-manage-rentals.html](../src/app/pages/company/company-manage-rentals/company-manage-rentals.html)
- [src/app/pages/company/company-manage-rentals/company-manage-rentals.ts](../src/app/pages/company/company-manage-rentals/company-manage-rentals.ts)
- [src/app/pages/rentals/my-rentals/my-rentals.html](../src/app/pages/rentals/my-rentals/my-rentals.html)
- [src/app/pages/rentals/rental-checkout/rental-checkout.html](../src/app/pages/rentals/rental-checkout/rental-checkout.html)
- [src/app/pages/rentals/rental-checkout/rental-checkout.ts](../src/app/pages/rentals/rental-checkout/rental-checkout.ts)
- [src/app/pages/rentals/rental-confirmation/rental-confirmation.html](../src/app/pages/rentals/rental-confirmation/rental-confirmation.html)
- [src/app/pages/rentals/rental-confirmation/rental-confirmation.ts](../src/app/pages/rentals/rental-confirmation/rental-confirmation.ts)
- [src/app/pages/rentals/rental-customer.ts](../src/app/pages/rentals/rental-customer.ts)
- [src/app/pages/rentals/rental-details/rental-details.html](../src/app/pages/rentals/rental-details/rental-details.html)
- [src/app/pages/rentals/rental-order-details/rental-order-details.html](../src/app/pages/rentals/rental-order-details/rental-order-details.html)
- [src/app/pages/rentals/rental-order-details/rental-order-details.ts](../src/app/pages/rentals/rental-order-details/rental-order-details.ts)
- [src/app/pages/rentals/rental-products.ts](../src/app/pages/rentals/rental-products.ts)
- [src/app/services/rental-rules.ts](../src/app/services/rental-rules.ts)
- [src/app/services/rentals-api.ts](../src/app/services/rentals-api.ts)

**Ruaa (P7).** Existing admin product moderation and order reporting.

- [src/app/pages/admin/admin-dashboard-home/admin-dashboard-home.ts](../src/app/pages/admin/admin-dashboard-home/admin-dashboard-home.ts)
- [src/app/pages/admin/admin-manage-products/admin-manage-products.ts](../src/app/pages/admin/admin-manage-products/admin-manage-products.ts)

**Saif (P4).** The existing alternate product publisher uses the same partnership rule.

- [src/app/pages/ai/b/seller/seller-assistant.html](../src/app/pages/ai/b/seller/seller-assistant.html)
- [src/app/pages/ai/b/seller/seller-assistant.ts](../src/app/pages/ai/b/seller/seller-assistant.ts)

**Abdallah (P3).** Completed purchases remain in event budgets.

- [src/app/pages/events/event-details/event-details.ts](../src/app/pages/events/event-details/event-details.ts)

### Verification

- Playwright in Edge exercised the running Angular application with two seller accounts, three delivery providers and a customer. Authentication used disposable Firebase emulator accounts. Transactions used tagged records on the existing MockAPI endpoints.
- The browser run verified the no-partner product gate, partnership isolation and duplicate prevention, partner decisions, multiple approved partners, product editing, mandatory address fields and a mixed-provider purchase. It checked company rejection, provider rejection and reassignment, preservation of the payment and fee, transition ordering, customer receipt, and fresh page reads.
- Rental checks covered payment with a separate deposit, approval, shipping, drop-off, customer receipt, early return, provider earnings, reassignment and the state where every approved partner has rejected. The customer tracking page fit a 390 px viewport. The unrelated company could not enter the delivery dashboard or see the seller's orders.
- Stripe Sandbox server tests covered recovery for two provider orders within one seller checkout. Hosted Stripe checkout was outside the browser run.

## Final system audit (2026-12-09)

Requested by Ahmad (P1). Full browser audit against the brief and the delivery and pricing rules. Results, the requirements matrix and open questions are in [FINAL_SYSTEM_AUDIT.md](FINAL_SYSTEM_AUDIT.md).

| Files | Responsible | Change |
|---|---|---|
| `pages/admin/admin-dashboard-home/admin-dashboard-home.html`, `.ts` | Ruaa (P7) | New "Contact messages" panel: the 10 latest Contact Us messages, read through the existing `ContactMessageService`. No API change. |
| `pages/company/company-manage-products/company-manage-products.html`, `.css` | Saif (P4) | The product name and thumbnail share one flex wrapper, and the actions cell is no longer `display: flex`. Long names no longer overlap the Offer column. |
| `services/booking-events-client.ts`, new `booking-events-client.spec.ts` | Abdallah (P3) | Timeouts and network errors show a readable message instead of "signal timed out". Writes ask the user to check their bookings or events before retrying. Successful responses are unchanged. |

## Camera Face ID (2026-12-10)

| Files | Responsible member | Change and compatibility |
|---|---|---|
| `angular.json`, `package.json`, `package-lock.json` | Ahmad (P1, integration) | Install the camera model package and serve its three models with the Angular build. |
| `src/app/pages/auth/face-capture.ts`, `src/app/services/camera-face-id.ts`, `camera-face-id.spec.ts` | Abdallah (P3) | Camera enrollment and a five-second face match. The browser stores descriptors for the current account locally. |
| `src/app/pages/auth/login/login.html`, `login.ts`, `login.spec.ts` | Abdallah (P3) | Set up, use, and remove Face ID from Login. Complete sign-out and the existing password, Google, and device verification options remain available. |
| `src/app/pages/auth/register/register.html`, `register.ts`, `register.spec.ts` | Abdallah (P3) | Offer camera setup with customer registration and defer business setup until approval. |
| `src/app/services/auth.ts`, `auth.device-unlock.spec.ts` | Abdallah (P3) | Lock a remembered Firebase session and recheck account access after a match. Firebase still handles login and account status. |
| `src/app/shared/session.ts`, `src/app/layouts/public-layout/public-layout.html` | Ghaith (P2, shared UI) | Link to Face ID settings from the account menu and send enrolled users to Login when they lock the browser with Log out. |

After pulling `ahmad`, run `npm ci` and `npm start`. Open Eventory on localhost or HTTPS, sign in, then open `/login` and choose **Set up Face ID**. Allow camera access and follow the prompts. Use **Log out** and then **Log in with Face ID** on the same browser. Each browser and origin needs its own enrollment. **Sign out completely** clears the Firebase session and requires ordinary sign-in again. The camera matcher is a local convenience lock that can accept a photo or video.

Verified with a clean dependency install, a production build, 49 Angular tests and an Edge browser test using camera fixture frames and isolated Firebase responses. The browser test covered the six model assets, camera cancellation, enrollment, camera unlock and complete sign-out.
