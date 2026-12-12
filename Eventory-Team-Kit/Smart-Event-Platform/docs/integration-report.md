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

## Venue and catering booking form, booking flow image (2026-12-09)

Requested by Saif (P4) to match the team's booking-flow image. Lujain (P5) and Abdallah (P3) review.

| Files | Responsible | Change and compatibility |
|---|---|---|
| `src/app/models/booking.ts` | Abdallah (P3) | `BookingDetails` gains optional `serviceType` (catering) and `budget` (JOD). Additive; older bookings are unchanged. |
| `src/app/pages/booking-flow/booking-request.*`, `eventory-flow.css` | Abdallah (P3), Lujain (P5) | A six-step bar (browse, details, form, send, provider review, confirmed). Venue form starts with a required event type list; catering with a required service type list and an optional budget, with a warning when the estimate is above it. The venue's location is shown read-only. Button: "Send booking request". The service form is unchanged. |
| `src/app/pages/booking-flow/booking-summary.html` | Abdallah (P3) | Shows the service type and the customer's budget when present. |
| `src/app/pages/company/company-manage-services/company-manage-services.{html,ts}`, new `listing-form.css` | Lujain (P5) | The Add/Edit listing form follows the same image: a tinted header with an icon per listing type, an icon beside each label, labels beside the fields on wide screens, a side photo (`/images/<type>.jpg`, hidden under 900px) and a Save button with an icon. Same fields, names and validation; no data change. The new styles live in their own file to stay under the component CSS budget. |
| `src/app/models/catering.ts`, `company-manage-services.{html,ts}`, `services/catalog/catalog.html` | Lujain (P5) | Catering listings gain an optional `location` (delivery areas, comma-separated), entered in the listing form and shown as "Delivers to …" on the catering list and details; the catalog's Location filter already searches it. Additive; older catering records have none and show nothing. |
## Airbnb front-end redesign (2026-12-09, Ghaith as shared UI owner)

The whole front end moved from the Meta system to the Airbnb system (Open Design), with Shopify patterns for the cart, checkout and order pages, on branch `redesign/airbnb` (commits `1fe82e2`…`f0947c1`). Ghaith and a second agent did it; Ghaith reviewed both halves. Templates, CSS and visible text changed. Services, data contracts, API calls, routes and guards did not, except for the English strings listed below. The dashboard sidebars (company, provider, admin, delivery layouts) are unchanged.

| Member | Pages changed |
|---|---|
| P1 Ahmad | Cart, checkout, payment, order confirmation, my orders, order details (30–35); new shared `pages/commerce/order-pages.css` |
| P2 Ghaith | Rental details, checkout, confirmation, my rentals, rental order details (11–15); layouts, `ui.css`, `styles.css` |
| P3 Abdallah | Login and register (36, 37); booking request, my bookings (`booking-flow/eventory-flow.css`); my events, create event, event details, requirements (new `pages/events/events.css`) |
| P4 Saif | Home, products listing, product details, advanced search, wishlist, compare, about, contact; `engagement.css` |
| P5 Lujain | Services, venues and catering catalog and detail (one shared `services/catalog` component) |
| P6 Amani | Companies listing and company profile (translated to English); account pages (new `pages/account/account.css`, Arabic text translated); company dashboard pages (new `pages/company/dash-page.css`) |
| P7 Ruaa | All admin pages (new `admin-page.css`, `admin-dialog.css`) |
| Everyone (AI) | AI pages and the AI chat panel: one Rausch action per page |

Compatibility notes:

- **Global class renames:** `.row` is now `.ui-row`, `.row-between` is `.ui-row-between`, and `.steps` (checkout progress) is `.checkout-steps`. Use the new names in new code.
- **Prices:** the redesigned customer pages show prices through `MoneyPipe` (`| money`), so they follow the currency switcher. Stored values, filters and charges stay in JOD. The cart, checkout and payment summaries carry the `<app-currency-note>`.
- **Auth pages are light only.** The old `prefers-color-scheme: dark` theme with raw hex colours was removed.
- **Admin dialogs** use the shared `.sheet` / `.sheet-backdrop`. These page CSS files were deleted because shared classes now cover them: `admin-manage-bookings-dialog.css`, `admin-manage-categories-dialog.css`, `admin-manage-companies-{data,dialog}.css`, `admin-manage-orders-rentals-{data,dialog}.css`, `admin-manage-products-{data,dialog}.css`, `admin-manage-services-venues-{data,dialog}.css`, `admin-manage-users-{data,dialog,ai}.css`, `admin-reports-analytics-data.css`.
- **English text:** Arabic messages in the account pages, the company profile and `services/companies-api.ts` ("Company name is required.") were translated. Behaviour is unchanged.

**Verification:**
- `npm run build` passes, with only size-budget warnings. `npm test` passes, 33 of 33.
- Checked in the browser: home, products, product details, search, companies, company profile, venues list and detail, login, register, rental details and the AI hub.
- Build-checked only, because it needs a signed-in account: cart with items, checkout, payment, order pages, booking request, my bookings, rental checkout and confirmation, and every dashboard and account page. Owners, please look at your pages after signing in.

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
## Redesign v2: structural changes per page

Branch `redesign/airbnb-v2`. "Old structure" is each page's section order before the v2 rebuild, read from its template on 2026-12-09 (Agent B). Each agent fills in the remaining columns as it rebuilds a page. A row that says only "restyled" means the page isn't done.

| Route | Page component | Owner | Old structure | New structure | Sections added/removed | Components used | Done by |
|---|---|---|---|---|---|---|---|
| `/` | `public/home/home` | P4 Saif | marketing hero (headline left, photo collage right, search form, chips) → shop by category → product rows → how Eventory works (3 steps) → venues, services and catering → featured companies → what customers say → "Planning something big?" CTA band | intro h1 + popular-search pills → sticky icon category rail → product rows (scrollers) → "Plan the rest of your event" tiles → how it works band → featured companies → reviews (if any) → dark CTA | Added: category rail, scrollers, plan tiles. Removed: marketing hero and its duplicate search form (the header search pill does this), scroll reveal | UiCategoryRail, UiSection, UiScroller, UiListingCard, UiIcon | Agent A |
| `/about` | `public/about/about` | P4 Saif | intro → our goals → who uses Eventory (customers, companies, providers, admins) → products and services chips → how it works (buying, renting, booking) | centred statement → wide photo → numbered goals → audience tiles → catalog link tiles → how-it-works steps + payments note → sign-up band with the old buttons | Added: wide photo, link tiles, sign-up band (moved buttons). Removed: chips row, scroll reveal | UiPhoto, UiIcon | Agent A |
| `/contact` | `public/contact/contact` | P4 Saif | title → "Get an instant answer" AI chat panel → send-a-message form card → aside: contact details + FAQ | centred title → two help cards side by side (instant AI answer, send-a-message form) → FAQ accordion beside contact details | Removed: decorative side photo. Layout: AI panel and form now equal cards | UiIcon; app-ai-chat, .field | Agent A |
| `/companies` | `public/companies-listing/companies-listing` | P6 Amani | title → search/filter toolbar → error state → company card grid → no-results state | title + search pill → type chips + location select → count → host cards (cover, overlapping logo, name, type · location, figures) | Added: type chips (from the type select), skeleton, empty state | UiPhoto, UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/companies/:id` | `public/company-profile/company-profile` | P6 Amani | error state → breadcrumb → host card (logo, name, contact) → about → products and equipment → services and packages → reviews → gallery → not-found state | breadcrumb → sticky host card (avatar, stats, location, contact) | cover → about → product scroller → service scroller + package cards → gallery mosaic → reviews | Host card moved to a sticky left column; gallery grid became a mosaic | UiPhoto, UiPhotoMosaic, UiScroller, UiListingCard, UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/products` | `marketplace/products-listing/products-listing` | P4 Saif | title → category chip row → filters sheet (button) → error → three-column product grid (rating) → "No exact matches" | sticky bar (icon category rail + Filters) → title row (count, All/Buy/Rent segmented) → listing grid → filters in a sheet with Clear all / Show N | Added: icon rail, segmented offer switch, skeleton. Removed: chip row, scroll reveal | UiCategoryRail, UiSheet, UiListingCard, UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/products/:id` | `marketplace/product-details/product-details` | P4 Saif | not-found / error states → breadcrumb → full-width photo → title → "Offered by" company block → about this item → specifications → rental terms → side card (price, buy/rent) → reviews component → comments component → similar equipment row | title row (name, company or "Eventory partner", availability dot, Save) → photo mosaic (1 large + 4, designed placeholder) → two columns: left = host line → highlights (availability, delivery included, offer + stock, condition) → about → what's included (specs) → rental terms (only if real) → company card → "Reviews and questions" (rating summary + bars, reviews, write-a-review toggle, comments with reply and like); right = sticky reserve card (price, buy/rent switch, daily/weekly rates or quantity stepper, action, "You won't be charged yet", buy breakdown) → similar equipment scroller → mobile sticky bar (price + jump to the card) | Added: mosaic, highlights component, company card, rating summary bars, buy breakdown, buy/rent switch, skeleton loading, mobile sticky bar. Removed: breadcrumb, thumbnail picker, separate "Comments" heading and "No comments yet" line, scroll reveal. Hidden when empty: about, specs, rental terms (also "Test terms" and bare URLs), company card, condition highlight. Skipped (would be new): share, show all photos / full-screen gallery, date range, rent breakdown | UiPhotoMosaic, UiHighlights, UiReserveCard, UiStickyBar, UiRatingSummary, UiListingCard, UiScroller, UiEmptyState, UiIcon; .detail-layout, .detail-rail, .detail-section, .segmented, .qty | Agent B |
| `/products/compare` | `marketplace/compare-products/compare-products` | P4 Saif | title → error / empty ("Nothing to compare yet") → comparison table → "Which offer suits you best?" AI panel (form + AI cards) | title → picker row with slot dots → comparison table with photo column cards (remove ×) beside a sticky AI recommendation rail | AI panel moved from below the table into a sticky rail | UiPhoto, UiSkeletonGrid, UiEmptyState, UiIcon; app-ai-cards | Agent A |
| `/wishlist` | `marketplace/wishlist/wishlist` | P4 Saif | title → error → "Create your first wishlist" empty state → wishlist cards (name + items) | title + count → saved items grouped by type → photo with heart (remove) → name + note | Added: grouping by type. Removed: scroll reveal | UiPhoto, UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/search` | `marketplace/advanced-search/advanced-search` | P4 Saif | title → big search form → AI cards → services/venues/catering results (error, empty) → filters sheet → companies results → products results (error, no exact matches) | centred search pill + icon type tabs → collapsible "Search by photo" AI card → results header (count, sort, Filters) → listing grid / company tiles → Show more | Photo search collapsed into a card; filters in UiSheet | UiSheet, UiListingCard, UiSkeletonGrid, UiEmptyState, UiIcon; app-ai-cards | Agent A |
| `/rentals/details/:productId` | `rentals/rental-details/rental-details` | P2 Ghaith | error / not-found states → breadcrumb → "Rent {product}" title → rental terms → rent-or-buy AI panel → already booked dates → side card (not available, or rental form with dates, quantity, total, currency note) | breadcrumb → title row → photo mosaic → .detail-layout: host line → highlights → about → rental terms → rent-or-buy advice → booked dates; sticky reserve card (joined date box, quantity, breakdown) → mobile sticky bar | Added: mosaic, highlights, mobile bar. Removed: single photo, facts table | UiPhotoMosaic, UiHighlights, UiReserveCard, UiStickyBar, UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/rentals/checkout` | `rentals/rental-checkout/rental-checkout` | P2 Ghaith | error / empty states → "Review your rental" → equipment card → your details → delivery address → event → contract and deposit (cancellation, payment terms, conditions) → side card: cost + currency note | back link + title → numbered steps (1 your details, 2 delivery address cards, 3 event, 4 contract and deposit) → soft sticky order summary (item photo, dates, cost, alerts, Confirm) → mobile total bar | Equipment card merged into the summary; mobile bar added | UiPhoto, UiStickyBar, UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/rentals/confirmation/:id` | `rentals/rental-confirmation/rental-confirmation` | P2 Ghaith | error / not-found card → single confirmation card (title, status badge, summary, currency note) | centred check + title + number + status → trip details with icons beside a receipt card → actions | Single card split into details and receipt | UiSkeletonGrid, UiEmptyState, UiIcon; app-status-badge | Agent A |
| `/account/rentals` | `rentals/my-rentals/my-rentals` | P2 Ghaith | title → currency note → current rentals list (status badges) → "No current rentals" → past rentals → "No past rentals yet" | title → underline Current/Past tabs → trip cards (date tile, status, period / delivery / return / total, View details) | Added: date tiles. Empty states now empty-state components | UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/account/rentals/:id` | `rentals/rental-order-details/rental-order-details` | P2 Ghaith | error / not-found card → "Rental #id" + status badge → equipment → company → rental period → delivery and return → payment + currency note | back link → title + status → timeline (from, delivery, to, return) + duration → equipment and company sections beside a sticky payment card | Period and delivery cards merged into the timeline | UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/services` | `services/services-listing` → shared `services/catalog` | P5 Lujain | (shared catalog, listing mode) title → demo notice → category chips → filters sheet → listing grid (photo, title, rating, provider, location) → "No exact matches" | sticky icon category rail + Filters button → title row (h1, live count, summary, search pill) → photo grid of listing cards → filters in a sheet (where, guests and budget, when) with Clear all / Show N | Added: icon rail, live count, skeleton grid, empty state with Clear filters. Removed: chip row, separate toolbar, scroll reveal. Skipped (would be new): map, filter counts per option, date-range picker | UiCategoryRail, UiSheet, UiListingCard, UiSkeletonGrid, UiEmptyState, UiIcon; .grid-listings | Agent A |
| `/services/:id` | `services/service-details` → shared `services/catalog` | P5 Lujain | (shared catalog, detail mode) title, rating, provider, location → photos → overview → booking terms → AI tools → packages from this provider → reviews → side card: price, available dates, book / wishlist → unavailable state | breadcrumb → title row (rating, provider, location) → photo mosaic → .detail-layout: host line → highlights (capacity or minimum, dates, location) → about → offers / included / menu → AI room tools (venues) → booking terms → packages → reviews with rating summary bars; sticky reserve card (price, available date chips, Request to book, wishlist) → mobile sticky bar | Added: mosaic, host line, highlights, rating summary bars, mobile sticky bar. Removed: thumbnail picker, facts table (now highlights). Skipped (would be new): share, show all photos, date picker | UiPhotoMosaic, UiHighlights, UiReserveCard, UiRatingSummary, UiStickyBar, UiEmptyState, UiSkeletonGrid, UiIcon; .detail-layout | Agent A |
| `/services/:id/book` | `services/service-booking` → shared `booking-flow/booking-request` | P3 Abdallah | title → booking details form card → summary side card | back link + "Request to book" title → numbered form sections (1 your event, 2 package / menu, 3 anything else) divided by hairlines → shield note + Request booking → sticky summary card (type tile, name, provider, facts, terms, estimated total) | Added: numbered sections, back link to the listing, skeleton, empty state. Removed: boxed form card, eventory-flow.css | UiSkeletonGrid, UiEmptyState, UiIcon; .field, .btn, .alert | Agent A |
| `/account/bookings` | `services/my-bookings/my-bookings` | P3 Abdallah | title → error → "No bookings yet" → booking summary cards | title → underline type tabs → trip cards (type tile, name, date line, status pill, fact chips, notes, linked event) | Booking summary card rebuilt (also used by company bookings and event details) | UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/venues` | `venues/venues-listing` → shared `services/catalog` | P5 Lujain | same as `/services` listing mode, plus capacity and venue filters | sticky icon category rail + Filters button → title row (h1, live count, summary, search pill) → photo grid of listing cards → filters in a sheet (where, guests and budget, when) with Clear all / Show N | Added: icon rail, live count, skeleton grid, empty state with Clear filters. Removed: chip row, separate toolbar, scroll reveal. Skipped (would be new): map, filter counts per option, date-range picker | UiCategoryRail, UiSheet, UiListingCard, UiSkeletonGrid, UiEmptyState, UiIcon; .grid-listings | Agent A |
| `/venues/:id` | `venues/venue-details` → shared `services/catalog` | P5 Lujain | same as `/services/:id`, plus about the venue → event types, services, equipment, amenities ("What this place offers") | breadcrumb → title row (rating, provider, location) → photo mosaic → .detail-layout: host line → highlights (capacity or minimum, dates, location) → about → offers / included / menu → AI room tools (venues) → booking terms → packages → reviews with rating summary bars; sticky reserve card (price, available date chips, Request to book, wishlist) → mobile sticky bar | Added: mosaic, host line, highlights, rating summary bars, mobile sticky bar. Removed: thumbnail picker, facts table (now highlights). Skipped (would be new): share, show all photos, date picker | UiPhotoMosaic, UiHighlights, UiReserveCard, UiRatingSummary, UiStickyBar, UiEmptyState, UiSkeletonGrid, UiIcon; .detail-layout | Agent A |
| `/venues/:id/book` | `venues/venue-booking` → shared `booking-flow/booking-request` | P3 Abdallah | title → booking details form card → summary side card | back link + "Request to book" title → numbered form sections (1 your event, 2 package / menu, 3 anything else) divided by hairlines → shield note + Request booking → sticky summary card (type tile, name, provider, facts, terms, estimated total) | Added: numbered sections, back link to the listing, skeleton, empty state. Removed: boxed form card, eventory-flow.css | UiSkeletonGrid, UiEmptyState, UiIcon; .field, .btn, .alert | Agent A |
| `/catering` | `catering/catering-listing` → shared `services/catalog` | P5 Lujain | same as `/services` listing mode, with minimum order and price per person | sticky icon category rail + Filters button → title row (h1, live count, summary, search pill) → photo grid of listing cards → filters in a sheet (where, guests and budget, when) with Clear all / Show N | Added: icon rail, live count, skeleton grid, empty state with Clear filters. Removed: chip row, separate toolbar, scroll reveal. Skipped (would be new): map, filter counts per option, date-range picker | UiCategoryRail, UiSheet, UiListingCard, UiSkeletonGrid, UiEmptyState, UiIcon; .grid-listings | Agent A |
| `/catering/:id` | `catering/catering-details` → shared `services/catalog` | P5 Lujain | same as `/services/:id`, plus menu section; side card shows minimum order | breadcrumb → title row (rating, provider, location) → photo mosaic → .detail-layout: host line → highlights (capacity or minimum, dates, location) → about → offers / included / menu → AI room tools (venues) → booking terms → packages → reviews with rating summary bars; sticky reserve card (price, available date chips, Request to book, wishlist) → mobile sticky bar | Added: mosaic, host line, highlights, rating summary bars, mobile sticky bar. Removed: thumbnail picker, facts table (now highlights). Skipped (would be new): share, show all photos, date picker | UiPhotoMosaic, UiHighlights, UiReserveCard, UiRatingSummary, UiStickyBar, UiEmptyState, UiSkeletonGrid, UiIcon; .detail-layout | Agent A |
| `/catering/:id/book` | `catering/catering-booking` → shared `booking-flow/booking-request` | P3 Abdallah | title → booking details form card (with menu legend) → summary side card | back link + "Request to book" title → numbered form sections (1 your event, 2 package / menu, 3 anything else) divided by hairlines → shield note + Request booking → sticky summary card (type tile, name, provider, facts, terms, estimated total) | Added: numbered sections, back link to the listing, skeleton, empty state. Removed: boxed form card, eventory-flow.css | UiSkeletonGrid, UiEmptyState, UiIcon; .field, .btn, .alert | Agent A |
| `/events/create` | `events/create-event/create-event` | P3 Abdallah | narrow page → title → event form card → event planner AI → unavailable state | UiPageHeader + My events → form in two hairline-divided sections (Event, Description and photo) → sticky save bar → AI feasibility disclosure | Card replaced by sections; actions moved into a sticky bar | UiPageHeader, UiEmptyState, UiIcon | Agent B |
| `/events` | `events/my-events/my-events` | P3 Abdallah | title → delete confirmation → event cards → event dashboard AI → "No events yet" | UiPageHeader + Create event → grid of event cards (calendar tile, facts with icons, actions, AI readiness disclosure) → delete confirmation in UiSheet | Inline delete alert moved into a sheet; list became a card grid | UiPageHeader, UiSheet, UiEmptyState, UiIcon | Agent B |
| `/events/:id` | `events/event-details/event-details` | P3 Abdallah | title → event information → planning tools (2 planners + dashboard) → budget side card → linked bookings → linked orders → linked rentals | UiPageHeader → wide UiPhoto (2:1) → .detail-layout: sections (event information with icon facts, linked bookings, linked orders and rentals, planning tools) and a sticky budget rail | Planning tools moved below the linked records; budget card is now a sticky rail with the remaining amount on top | UiPageHeader, UiPhoto, UiIcon | Agent B |
| `/events/:id/requirements` | `events/event-requirements/event-requirements` | P3 Abdallah | title → event planner AI → checklist card → add/edit item side form → "Find a catalog item" search card → unavailable state | UiPageHeader → .detail-layout: checklist section and AI designer disclosure, with the add/edit requirement form in the sticky rail → catalog search in UiSheet | Catalog search panel moved into a sheet; AI disclosure moved below the checklist | UiPageHeader, UiSheet, UiEmptyState, UiIcon | Agent B |
| `/cart` | `commerce/shopping-cart/shopping-cart` | P1 Ahmad | title → sign-in / error / empty states → purchases section (line items with quantity form) → rentals section (grouped by date range) → order summary side card + currency note | title + item count + "Continue shopping" → sign-in / error / empty states as empty-state components → two columns: left = Purchases, one bordered block per seller ("Sold by …· Delivery included", line items: photo, name, unit price, stock or issue, line total, Qty + Update, Remove) → Rentals, one block per date range (dates + days, line items with seller, rental estimate + Rental checkout); right = sticky order summary (subtotal with unit count, delivery included, total, currency note, Check out, trust line) → mobile sticky checkout bar (total + Check out) | Added: grouping of purchases by seller, row skeletons, total row, trust line, mobile sticky checkout bar, single-column layout when the cart has only rentals. Removed: separate "Items" row, inline SVG empty icon, per-line seller name on purchases (now in the group header). Skipped (would be new): quantity stepper buttons (the existing form needs Update), checkout steps indicator | UiPhoto, UiEmptyState, UiSkeletonGrid (row), UiStickyBar, UiIcon, app-currency-note | Agent B |
| `/checkout` | `commerce/checkout/checkout` | P1 Ahmad | breadcrumb → title → sign-in / error / empty states → customer information → delivery address → order summary side card (per seller) + currency note | steps bar (Cart, Information, Payment) → title + back link → numbered sections (customer information, delivery address) → Continue → soft sticky summary pane (photo thumbnails with qty badges, totals) → mobile total bar | Breadcrumb replaced by the shared steps bar; mobile bar added | UiSteps, UiPhoto, UiStickyBar, UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/payment` | `commerce/payment/payment` | P1 Ahmad | step nav → title → Stripe Sandbox panel → sandbox total / mock checkout form → order summary side card (per seller) + currency note → "Checkout is required" state | steps bar → title + back link → payment-method tiles with icons → test-payment note → soft sticky per-seller summary pane → mobile pay bar; Stripe panel unchanged in place | Breadcrumb replaced by the shared steps bar; mobile bar added | UiSteps, UiStickyBar, UiEmptyState, UiIcon | Agent A |
| `/orders/confirmation/:id` | `commerce/order-confirmation/order-confirmation` | P1 Ahmad | confirmation title → "Review your cart" → per-order cards (status badge, purchase items) → aside panel → six error / not-found / sign-in states | centred check + title → notices → seller order cards (photo line items, delivery, payment) → soft summary pane with actions; six states as empty-state components | Header centred; summary became a soft pane | UiPhoto (line items), UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/account/orders` | `commerce/my-orders/my-orders` | P1 Ahmad | title → sign-in / error states → filters → order cards (status badge) → "No matching orders" → pagination | title → search pill + status and sort selects → count → order cards (item tile, seller, status, products preview, total, View details) → pagination | Filter panel became an inline toolbar | UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/account/orders/:id` | `commerce/order-details/order-details` | P1 Ahmad | "Order #id" + status badge → cancelled notice / order progress → purchased items → delivery and payment → order summary aside → six error / not-found states | back link → title + status → shared progress steps → purchased items (photos) → delivery and payment → soft sticky summary pane | Custom tracker replaced by the shared steps component | UiSteps, UiPhoto, UiSkeletonGrid, UiEmptyState, UiIcon | Agent A |
| `/login` | `auth/login/login` | P3 Abdallah | (auth layout) title → session actions (device unlock, continue, passkeys) → email/password form → forgot password → passkey and Google buttons | (auth layout: logo bar + photo panel from 1024px) large heading → session actions or email form → or → passkey and Google grouped | Boxed modal card removed; split screen added | UiPhoto (layout) | Agent A |
| `/register` | `auth/register/register` | P3 Abdallah | (auth layout) title + "step x of y" → account type step → details steps → company step → "an admin will review" thank-you state | (auth layout: logo bar + photo panel from 1024px) large heading → step progress → account type / details / company steps → review-pending state | Boxed modal card removed; split screen added | UiPhoto (layout) | Agent A |
| `/account/profile` | `account/my-profile/my-profile` | P6 Amani | narrow page → title → "Finish setting up" empty state → contact details form card → password card → account activity links | UiPageHeader → "Account activity" link tiles with icons → settings sections (title column + fields): contact details, password | Activity links moved to the top as tiles; cards replaced by hairline-divided sections | UiPageHeader, UiEmptyState, UiIcon | Agent B |
| `/account/addresses` | `account/my-addresses/my-addresses` | P6 Amani | narrow page → title → no-profile state → address cards → "No saved addresses" → add/edit sheet → delete sheet | UiPageHeader (Profile back link, Add address) → address card grid (kind icon, badge, lines, Edit/Delete) → add/edit form and delete confirmation in UiSheets | List became a card grid | UiPageHeader, UiSheet, UiEmptyState, UiIcon | Agent B |
| `/account/reviews` | `account/my-reviews/my-reviews` | P6 Amani | narrow page → title → review list → "No reviews yet" → delete sheet | UiPageHeader (Profile back link) → review card grid (stars, target badge, text, Open item/Edit/Delete) → edit form and delete confirmation in UiSheets | Inline edit moved into a sheet | UiPageHeader, UiSheet, UiEmptyState, UiIcon | Agent B |
| `/company/dashboard` (also `/provider/dashboard`) | `company/company-dashboard-home/company-dashboard-home` | P6 Amani | title → period form card → stat grid → alert → no-profile state → second stat grid → needs your action + top products → shortcuts | UiPageHeader (workspace eyebrow) → pill period bar → UiStat KPI row → two panels (needs your action, ranked top products) → shortcut tiles | Removed the second stat grid (merged into one KPI row); added the rank number to top products | UiPageHeader, UiStat, UiEmptyState, UiIcon, dashboard.css | Agent B |
| `/company/products` | `company/company-manage-products/company-manage-products` | P4 Saif | title + add button → product form → no-profile / no-products states → products table | UiPageHeader + Add product → alerts → flush panel with products table (UiPhoto thumbs) → product form in UiSheet (lg) | Inline form card moved into a sheet; form's own title row removed | UiPageHeader, UiSheet, UiPhoto, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/company/rentals` | `company/company-manage-rentals/company-manage-rentals` | P2 Ghaith | title → no-profile state → rentals table (status badges, return form) → condition check panel (AI) → "No rentals here" | UiPageHeader → status tabs → flush panel with expandable rentals table → return form in UiSheet → condition check (AI) in UiSheet | Inline return form and condition panel moved into sheets | UiPageHeader, UiSheet, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/company/inventory` | `company/company-inventory-management/company-inventory-management` | P1 Ahmad | title → error / empty states → stat row → product stock table with filters → "No products match" | UiPageHeader (company and as-of date) → UiStat row → panel with search pill and select pills → stock table (UiPhoto) → filtered empty state | None | UiPageHeader, UiStat, UiPhoto, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/provider/services` (from `/company/services`) | `company/company-manage-services/company-manage-services` | P5 Lujain | title → tabs (services, venues, catering, packages) → no-profile state → AI package builder card → add/edit form card → alert → listings table → "No listings yet" | UiPageHeader + Add listing → kind tabs → AI Package Builder band (packages) → flush panel with listings table → listing form in UiSheet (lg) → delete confirmation in UiSheet | Inline form card and inline delete alert moved into sheets | UiPageHeader, UiSheet, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/provider/bookings` (from `/company/bookings`) | `company/company-manage-bookings/company-manage-bookings` | P3 Abdallah | title → booking summary cards → "No booking requests yet" | UiPageHeader + Refresh → count heading → two-column grid of booking summary cards with Accept/Reject → empty state | Added a booking count heading | UiPageHeader, UiEmptyState, UiIcon | Agent B |
| `/company/availability` | `company/company-availability-calendar/company-availability-calendar` | P2 Ghaith | title → no-profile / empty states → month calendar card (status badges) → "Ask about availability" AI form → bookings table | UiPageHeader with item select pill → calendar panel (month title, round prev/next, legend, day grid) → month list panel → sticky "Ask about availability" AI rail | Item select moved from the toolbar card into the header | UiPageHeader, UiEmptyState, UiIcon | Agent B |
| `/company/orders` | `company/company-manage-orders/company-manage-orders` | P1 Ahmad | title → error / empty states → filters → company order cards (status badge, purchase items, actions) → "No orders match" | UiPageHeader + View inventory/Refresh → UiStat totals → flush panel (search pill, status/date/sort pills) → expandable order rows → pagination | Filter card merged into the orders panel; cancel confirmation restyled | UiPageHeader, UiStat, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/company/reports` (also `/provider/reports`) | `company/company-financial-reports/company-financial-reports` | P6 Amani | title → period form card → alert → no-profile state → stat grid → by-month table | UiPageHeader (workspace eyebrow) → pill period bar → earnings hero (dark total + UiStat parts) → flush panel with by-month table | Total promoted to a hero tile | UiPageHeader, UiStat, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/company/profile` (also `/provider/profile`, `/delivery/profile`) | `company/company-profile-management/company-profile-management` | P6 Amani | title → alert → no-profile state → basic information card → contact details card → photos and gallery card | UiPageHeader (visibility badge) → settings-style sections (title column + fields) divided by hairlines → visibility note → sticky save bar | Cards replaced by divided sections; save button moved into a sticky bar | UiPageHeader, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/admin/dashboard` | `admin/admin-dashboard-home/admin-dashboard-home` | P7 Ruaa | title → platform statistics tiles → multi-event overview AI card → recent activity → quick links | UiPageHeader (eyebrow) → "Platform statistics" UiStat tiles, each with a live/unavailable badge and source line → AI feature 27 band → two panels (recent activity, quick links) | None; quick links got a chevron icon | UiPageHeader, UiStat, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/admin/users` | `admin/admin-manage-users/admin-manage-users` | P7 Ruaa | title → "Plan an event team" AI card → Firebase status notice → user statistics → users card (filters, table, empty states) → detail sheet → action sheet | UiPageHeader + Refresh → Firebase source note → UiStat row → flush panel (search pill, type and status pills, users table) → AI feature 26 band at the bottom → status change and details in UiSheets | AI card moved below the table; notice card became an inline note | UiPageHeader, UiStat, UiSheet, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/admin/companies` | `admin/admin-manage-companies/admin-manage-companies` | P7 Ruaa | title → dependency notice → company statistics → pending applications → companies and providers table → detail sheet → action sheet | UiPageHeader + Refresh → source note → UiStat row → pending applications panel (avatar queue with Approve/Reject) → flush directory panel (search and filter pills, table) → status and visibility confirmations in UiSheets | None | UiPageHeader, UiStat, UiSheet, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/admin/products` | `admin/admin-manage-products/admin-manage-products` | P7 Ruaa | title → dependency notice → product statistics → products table → detail / edit / remove sheets | UiPageHeader (records badge) → source note → UiStat row → flush panel (search and filter pills, products table) → details, edit (lg) and remove confirmation in UiSheets | None | UiPageHeader, UiStat, UiSheet, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/admin/services-venues` | `admin/admin-manage-services-venues/admin-manage-services-venues` | P7 Ruaa | title → catalog overview tiles → listings table → detail sheet | UiPageHeader → UiStat per listing type → flush panel (type tabs, search and filter pills, listings table) → details in UiSheet | None | UiPageHeader, UiStat, UiSheet, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/admin/categories` | `admin/admin-manage-categories/admin-manage-categories` | P7 Ruaa | title → summary card → add form card → categories table (empty states) → edit sheet → delete sheet | UiPageHeader + Add category → notes (approved types, hidden samples, deletion paused) → flush panel (search pill, type pill, categories table with round edit/delete buttons) → add/edit form and delete confirmation in UiSheets | Banners merged into one notes stack | UiPageHeader, UiSheet, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/admin/orders-rentals` | `admin/admin-manage-orders-rentals/admin-manage-orders-rentals` | P7 Ruaa | title → transaction overview tiles → transactions card (filters, orders table, rentals table, pagination) → two detail sheets | UiPageHeader → UiStat (orders, rentals) → flush panel (type tabs, search and filter pills, table, pagination) → order and rental details in UiSheets | None | UiPageHeader, UiStat, UiSheet, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/admin/bookings` | `admin/admin-manage-bookings/admin-manage-bookings` | P7 Ruaa | title → booking overview tiles → all bookings table → detail sheet | UiPageHeader (count badge) → UiStat → flush panel (search and filter pills, bookings table, footnote) → details in UiSheet | None | UiPageHeader, UiStat, UiSheet, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/admin/reports` | `admin/admin-reports-analytics/admin-reports-analytics` | P7 Ruaa | title → period card → "Review a completed event" AI card → marketplace overview tiles → dated records by month table → purchase sales and payments | UiPageHeader + Refresh → pill period bar → marketplace overview UiStat tiles (state badge, endpoint) → two columns: dated records table panel and dark purchase sales tile → AI feature 30 band at the bottom | AI card moved to the bottom; sales promoted to a hero tile | UiPageHeader, UiStat, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |

Routes outside the 59 that phase 2 also covers: `/company/delivery-partner`; the delivery dashboard (`/delivery/dashboard`, `requests`, `partners`, `deliveries`, `earnings`); the AI pages from `pages/ai/ai-a.routes.ts` and `ai-b.routes.ts` (`/ai` hub and its tools, `/rfqs`, `/contracts`, `/equipment`, the company AI tools and `/provider/ai/package-builder`).

| Route | Page component | Owner | Old structure | New structure | Sections added/removed | Components used | Done by |
|---|---|---|---|---|---|---|---|
| `/company/delivery-partner` | `company/company-delivery-partner/company-delivery-partner` | P1 Ahmad | title → current partner card (inline end confirmation) → providers list card | UiPageHeader + Refresh → current partner card with avatar → provider card grid (avatar, location, Send request) → end-partnership confirmation in UiSheet | Inline end confirmation moved into a sheet; now has its own CSS file instead of `delivery.css` | UiPageHeader, UiSheet, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/delivery/dashboard` | `delivery/delivery-dashboard/delivery-dashboard` | P1 Ahmad | title → stat grid → next steps card with three buttons | UiPageHeader + Refresh → UiStat KPIs → "Next steps" panel with three link tiles | None | UiPageHeader, UiStat, UiEmptyState, UiIcon | Agent B |
| `/delivery/requests` | `delivery/delivery-requests/delivery-requests` | P1 Ahmad | title → "Waiting for your answer" card list → "Declined" card list | UiPageHeader + Refresh → waiting panel (avatar queue, Accept/Decline) → declined panel | Count badge on the waiting panel | UiPageHeader, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/delivery/partners` | `delivery/delivery-partner-companies/delivery-partner-companies` | P1 Ahmad | title → partner table | UiPageHeader + Refresh → flush panel with partner table | None | UiPageHeader, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/delivery/deliveries` | `delivery/delivery-deliveries/delivery-deliveries` | P1 Ahmad | title → "Show" select toolbar → deliveries table | UiPageHeader + Refresh → flush panel (stage pill filter, deliveries table) | None | UiPageHeader, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |
| `/delivery/earnings` | `delivery/delivery-earnings/delivery-earnings` | P1 Ahmad | title → stat grid → earnings table → note | UiPageHeader + Refresh → dark total tile + UiStat → flush panel with earnings table and footnote | Total promoted to a hero tile | UiPageHeader, UiStat, UiEmptyState, UiIcon | Agent B |
| `/ai/*` customer tools (shopping assistant, compare, rent or buy, availability, support, language and currency, room scanner, suppliers, `/ai/plan/*`, quote analyzer, visual search, image enhancer) and `/events/*` AI pages | `ai/a/**`, `ai/b/**` | Ghaith / AI agents | `<header class="stack-2">` with eyebrow, h1 and lead → form card → result cards | UiPageHeader (eyebrow in headerMeta) → form panel → result panels; KPI blocks as 14px tiles; tool tabs scroll sideways on phones | None | UiPageHeader (25 pages), UiIcon, UiPhoto in AI result cards | Agent B |
| `/rfqs`, `/rfqs/new`, `/rfqs/:id`, `/contracts`, `/contracts/:id`, `/equipment`, company RFQs, seller assistant, condition check, pricing advisor, package builder | `ai/b/**` | Ghaith / AI agents | header row with eyebrow, h1, lead and action → cards and tables | UiPageHeader with the action in its slot → cards and tables restyled in `advanced.css` (14px radius, chat-bubble thread) | None | UiPageHeader, UiIcon | Agent B |
| `/ai` hub, AI chat panel, AI launcher | `ai/ai-hub/ai-hub.ts`, `shared/ai/ai-chat.ts`, `shared/ai/ai-launcher.ts` | Ghaith | unchanged | unchanged: their styles are inline in the `.ts` files, which are off limits (Ghaith's uncommitted work), so they can't be restyled through CSS files | — | — | Not done (blocked) |

### Redesign v2: files changed by Agent A (2026-12-09)

View-only changes in every case: templates, stylesheets, shared UI imports and small display helpers (computed labels, icon picks, groupings of data the page already had). No service, API call, route, model, guard or form logic changed.

| Area | Responsible member | Files | Compatibility notes |
|---|---|---|---|
| Shared UI library, header, footer, auth layout, dev page list | P2 Ghaith (shared UI) | `shared/ui/*`, `shared/styles/ui.css`, `layouts/public-layout/*`, `layouts/auth-layout/*`, `layouts/dev-page-directory/*`, `design-system/components.md` | `ui-*` components are presentational only; the dashboard sidebars are unchanged |
| Home, about, contact, products listing, search, compare, wishlist | P4 Saif | `pages/public/home`, `about`, `contact`; `pages/marketplace/products-listing`, `advanced-search`, `compare-products`, `wishlist` | `saif-reveal` no longer used by these pages; `saif-ai.css` still loaded where the AI panels need it |
| Companies listing, company profile | P6 Amani | `pages/public/companies-listing`, `company-profile` | Counts and filters unchanged |
| Services, venues, catering catalog | P5 Lujain | `pages/services/catalog/*` | Thumbnail picker replaced by the photo mosaic |
| Booking request, booking card, my bookings, login, register | P3 Abdallah | `pages/booking-flow/*` (removes `eventory-flow.css`), `pages/services/my-bookings/*`, `pages/auth/*` | Booking card is also rendered by company bookings and event details; login/register unit tests unchanged and passing |
| Rental details, checkout, confirmation, my rentals, rental details page | P2 Ghaith | `pages/rentals/*` except the temporary local data file | Mobile Reserve/Confirm bars call the existing actions |
| Checkout, payment, order confirmation, my orders, order details | P1 Ahmad | `pages/commerce/checkout`, `payment`, `order-confirmation`, `my-orders`, `order-details`, `order-purchase-items.*`, `order-pages.css` | Broken-image handlers replaced by `ui-photo`'s own fallback; order pages use the global `.btn` classes |

### Guest checkout (2026-12-09, requested by Ghaith)

A signed-out shopper can now buy without an account until the last step. Buy on a product page adds to a cart kept in this browser (`localStorage`). Cart, checkout and payment open for guests: the checkout form starts empty, and payment shows "Sign in to place order". Pressing it remembers the chosen payment method and opens login (or register) with `returnUrl=/payment`. After sign-in, the guest items are merged into the customer's MockAPI sale cart (quantities add up), the checkout is staged under their uid and the order is placed with that method. If the account cart already had other items or a price changed, the totals no longer match and the customer reviews checkout first (the existing safety check). A guest never writes to MockAPI; cart records still need the Firebase uid.

| Area | Responsible member | Files | Compatibility notes |
|---|---|---|---|
| Guest cart, merge and resume | P1 Ahmad | `pages/commerce/guest-cart.ts` (+ spec), `checkout-session.ts` (guest checkout survives sign-in in `sessionStorage`), `checkout-required.ts`, `commerce-catalog.ts` (`linesFor`), `shopping-cart`, `checkout`, `payment` | Signed-in behaviour is unchanged. Rental carts and rental checkout still need sign-in. |
| Route guard | P3 Abdallah | `guards/account-access.ts` (`guestOrCustomerGuard`), `app.routes.ts` (`/cart`, `/checkout`, `/payment`) | Company, provider and admin accounts are still refused on these routes. A customer arriving with guest items gets them merged. |
| Buy button | P4 Saif | `marketplace/product-details/product-details.ts` | Wishlist and Rent still ask guests to sign in. |
| Login → register link | P3 Abdallah | `auth/login/login.{ts,html}` | "Create an account" keeps a safe `returnUrl`; register already honoured it. |

Not verified: the part after sign-in (merge, order placed), because the agent doesn't sign in. Check it with a customer account: add an item signed out, check out, press "Sign in to place order", sign in, and confirm the order confirmation opens and the cart is empty. The AI assistant's "add to cart" action now adds guests' items to the guest cart too (see the next section).

### Ahmad's AI features inline on his pages (2026-12-09)

Five brief section 8 features now sit on Ahmad's pages, the same way Ghaith's were moved (commit 737f4df). Their standalone pages stay, and the `/ai` hub still links them.

| Feature | Page | What the user sees |
|---|---|---|
| 3 Equipment Recommendation + 6 Shopping Assistant | 30 Shopping Cart | A collapsed "Missing anything for your event?" panel under the cart, or "Not sure what you need?" under the empty state. The assistant is told what is in the cart, and its starters use the cart lines. "Add to cart" on a card reloads the cart in place. One panel instance, so the conversation survives the first add. |
| 22 RFQ & Vendor Bidding | 48 Manage Orders | A "Quote requests" tab beside "Purchase orders" (`/company/orders?tab=quotes`) with the full bidding view, without its own page header. |
| 18 Contract & Quote Analyzer | 48 Manage Orders, inside the bid form | "Check my offer with AI" analyses the draft offer (lines, delivery, deposit, validity, terms) against the request before it is sent. |
| 23 Smart Inventory & Equipment Tracking | 44 Inventory Management | A "Tracked units" column: the number of tagged units (or "Track units"), plus a "need attention" count. The button opens the product's units under its row (status counts, a tagged-vs-stock check, tag, condition, location), with a link to `/company/equipment?product=<id>` for QR labels and history. |

| Area | Responsible member | Files | Compatibility notes |
|---|---|---|---|
| Cart panel | P1 Ahmad | `pages/commerce/shopping-cart/cart-ai-panel.{ts,css}` (new), `shopping-cart.{ts,html,css}` (one tag, `aiLines`, `aiAdded`) | Additive; the cart's own load, quantity and checkout code is unchanged. |
| Orders tabs | P1 Ahmad | `pages/company/company-manage-orders/company-manage-orders.{ts,html,css}` | The orders view is unchanged under the default tab; the header buttons show on that tab only. |
| Inventory units | P1 Ahmad | `pages/company/company-inventory-management/inventory-units-panel.{ts,css}` (new), `company-inventory-management.{ts,html,css}` | One extra column; units are read from `AdvancedStore` (this browser's localStorage until the advanced MockAPI project exists). |
| AI card actions | Agent A (shared AI UI) | `shared/ai/ai-actions.ts` | New `cartChanged` Subject, fired after an add. Signed-out users' adds go to `GuestCart` instead of opening login. |
| AI chat tags | Agent A (AI server) | `server/core/chat.ts` | `PICKS:`, `NEXT:` and `GO:` lines are also read and stripped when the model bolds them (`**PICKS:**`). Before, they showed in the reply and the follow-up chips were lost. |
| RFQ page | Agent B | `pages/ai/b/rfq/company-rfqs.{ts,html}` | New `embedded` input (hides the page header); "Check my offer with AI" (brief 18) in the bid form. `/company/rfqs` is unchanged otherwise. |
| Equipment tracking | Agent B | `pages/ai/b/equipment/equipment-tracking.ts` | `?product=<id>` alone now filters the page and preselects the product in "Add units"; before, it needed `condition` too. |

### Junk listings in MockAPI

Read on 2026-12-09 with public GET requests only. Nothing was written. Earlier remediation proposals are in the [data integrity report](data-integrity-report.md).

| ID | Resource | Title | Why it's junk |
|---|---|---|---|
| 1 | products | TEST Chair | "TEST" name; description "Fake development data. Not a real product."; company `test-company-1` and category `test-category-1` don't exist; rental terms "Test terms" |
| 2 | products | TEST Table | Same as 1 |
| 3 | products | TEST Speaker | Same as 1, plus sale price 0; category `test-category-2` doesn't exist |
| 4 | products | TEST Projector | Same as 3; company `test-company-2` doesn't exist |
| 7–14 | products | Conference Chairs, LED Lighting Equipment, Projectors, Event Tents, Event Tables, Professional Speakers, Wedding Decorations, Portable Sound Systems (each "· AHM-DEMO-c2b37752") | Test-run tag in the name; photos point to `http://localhost:4200/images/…` (break on any other port or host); all filed under category 33 (Furniture) whatever the item; 10 and 14 have sale price 0 |
| 16 | products | www | Junk name; description is the form's hint text ("Specifications, one per line (name: value)") repeated; photo is a Google image-search thumbnail; owner company 11 "Company2" is hidden |
| 17 | products | well2 | Junk name; photo and rental terms are the URL `http://localhost:4200/company/products`; description is form hint text; sale price 0; owner company 11 is hidden |
| 1 | services | Demo Conference Planning | Description "Sample Eventory listing for testing."; company `eventory-demo-provider` and category `demo-event-planning` don't exist |
| 2 | services | Ahmad | A person's name as the title; description "sdadada"; location is pasted help text ("Set the sale price as well as daily or weekly rental prices."); no photo |
| 1 | packages | Demo Conference Essentials | "Sample Eventory package for testing."; company `eventory-demo-provider` doesn't exist; no photo |
| 2 | packages | as | Junk name; description and only item are the form hint "Menu items, one per line" |
| 1 | venues | Demo Garden Hall | Sample listing; company `eventory-demo-provider` doesn't exist; uses a faker portrait as its avatar |
| 2 | venues | wqeq | Keyboard-mash name; description is pasted product help text; no photo |
| 1 | catering | Demo Jordanian Buffet | Sample listing; company `eventory-demo-provider` doesn't exist; no description |
| 2 | catering | test1 | "test" name; no description; photo is a Google image-search thumbnail; menu holds URLs |
| 6–9 | companies | Company A / Company B / Pending Company / Suspended Company AHM-DEMO-c2b37752 | Test-run tag in the name; type is the literal `company`; logo is `http://localhost:4200/images/conference.jpg`. 6 and 7 are visible and own products 7–14 |
| 10 | companies | well1 | Junk name; no description, type or logo (hidden) |
| 11 | companies | Company2 | Placeholder name; description "dasdasdasdasd"; no logo (hidden); owns products 16–17 |
| 12 | companies | ghaiphtareh | Junk name; description "efeqfqefdqwwdqwdqwqd"; no logo (hidden) |
| 13 | companies | dqwdwqdqw | Keyboard mash; description "qwdwqddqwdwqwqddwq"; no logo (hidden) |
| 14 | companies | delivery | Lowercase placeholder name; description "jbjbbkjbkbk"; no logo (hidden) |
| 15 | companies | Orange | Description "sadasdasda"; no logo (hidden); owns service 2, package 2, venue 2 and catering 2 |
| 1 | reviews | (review of product 17) | Text "wwww", on the junk product "well2"; it's the only review, so every other listing shows no reviews |

Clean records: companies 1–5 (Cedar & Sage Events, Olive Grove Studio, Lantern Table Co., Mosaic Moments, Juniper Sound & Light) and all 19 categories. `comments` is empty.

Design consequences: no product has a real photo on a stable host, no product has a review except junk, and several listings belong to hidden companies (11, 15). Customers see them: checked as a guest on 2026-12-09, `/products` lists "www" (16, shown with "Company2 · Irbid") and "well2" (17), `/services` lists "Ahmad" and `/venues` lists "wqeq", and the detail pages `/products/16`, `/products/17`, `/services/2`, `/venues/2` and `/catering/2` all open. Listings by hidden companies (11, 15) therefore reach customers, which conflicts with the visibility rule in AGENTS.md ("only an active account's listing can be shown"). This is a data and logic question for the owners, not a redesign item. Every card and detail page has to work with no photo, a missing company ("Eventory partner"), no description and no reviews.

## Public pages redesign, MasterPiece-inspired theme (2026-12-09)

Public pages and login/register now use a navy and crimson theme with Poppins and Open Sans, inspired by the team's earlier MasterPiece storefront. Dashboards are unchanged (the theme is scoped to `app-public-layout` and `app-auth-layout`). Branch: `redesign/nocats-public`. Rules: AGENTS.md, "Public pages theme".

| File | Responsible | Change | Compatibility |
|---|---|---|---|
| `design-system/tokens.css` | Ghaith | Added `--brand-*` tokens (navy, crimson, light crimson, band, scrim) | Additive only |
| `src/index.html`, `angular.json` | Ghaith | Google Fonts link; global `public-theme.css` added to styles | No effect on dashboards |
| `src/app/shared/styles/eventory-theme.css` (new, first named `public-theme.css`) | Ghaith | Overrides accent, fg and fonts inside the public and auth layouts; pill buttons; crimson title bars; page-header band | Scoped by host element |
| `layouts/public-layout/public-layout.{html,ts}` | Ghaith | New navy navbar (transparent over the home hero), full-screen search panel, menu sheet with browse links and currency, navy footer with an About column | Same routes and links; the old inline search bar and its options were removed |
| `layouts/public-layout/public-header.css`, `public-search.css` (new) | Ghaith | Header and search panel styles | Replace `public-layout.css` and `public-layout-search.css` (deleted) |
| `layouts/public-layout/public-layout-footer.css` | Ghaith | Navy footer, menu sheet up to 1023px | Tab bar unchanged |
| `pages/public/home/home.{html,ts}`, `home.css`, `home-sections.css`, `home-hero.css` (new) | Saif | Full-bleed hero, features strip, restyled tiles, how-it-works, companies, reviews and CTA | Same data sources; the old intro line moved into the hero |
| `shared/ui/listing-card.ts` | Ghaith | White card with soft shadow and accent price inside public pages | Only public pages use the card (incl. the public company profile); the shadow and padding apply only inside the public layout |

## Dashboards rework: Eventory theme and content (2026-12-09)

The dashboards now use the same navy and crimson theme as the public pages, and their content was reorganised: what needs action first, at most four KPIs, names instead of raw IDs, and no developer-facing copy. No workflow was removed (approve, reject, suspend, visibility, edit, remove, filters) and the AI entry points that live on admin pages stay (27 on the dashboard, 26 on Users, 30 on Reports), without the "AI feature N" badges. Company, provider and delivery pages: see Agent B's section below.

| File | Responsible | Change | Compatibility |
|---|---|---|---|
| `shared/styles/eventory-theme.css` | Ghaith | Theme now also scoped to the admin, company, provider and delivery layouts; dashboard cards, stat tiles, tabs and tables | `angular.json` points to the new file name |
| `layouts/dashboard-layout.css` | Ghaith | Navy sidebar, light-crimson active item, light band background | Same markup |
| `pages/admin/admin-page.css` | Ruaa | AI link row restyled as a white card | Same class names |
| `pages/admin/admin-dashboard-home/*` | Ruaa | Rebuilt: "Needs attention" (pending applications, orders, rentals, bookings, each linked), four KPIs (sales, orders, rentals, bookings), recent activity, one "at a glance" list for the seven catalog counts, events overview link. Removed 12 tiles with source badges, the quick links (duplicate of the sidebar) and the eyebrow. `admin-dashboard-activity.css` deleted | Same data sources; pending counts come from lists it already loaded |
| `pages/admin/admin-manage-users/*` | Ruaa | Status tabs with counts replace four tiles and the status dropdown; removed the Firebase note; plainer labels in the details sheet | `setStatusFilter` replaced by `showStatus` |
| `pages/admin/admin-manage-companies/*` | Ruaa | Approval queue first, then "All businesses"; removed five tiles, the source note and footnote; RTDB/API wording replaced | Same actions |
| `pages/admin/admin-manage-products/*` | Ruaa | Company and category names instead of IDs (category names from the shared `CategoryService`), offer labels, no tiles, notes or footnote | Same edit and remove flow |
| `pages/admin/admin-manage-services-venues/*` | Ruaa | Counts moved into the type tabs; provider and category names (shared `CompaniesApi`, `CategoryService`); size column only for venues and catering | Read-only as before |
| `pages/admin/admin-manage-orders-rentals/*` | Ruaa | Counts in the tabs; order and rental tables show date, items, seller, product and payment names instead of customer, company and product IDs (shared `CompaniesApi`, `ProductsApi`) | Read-only as before |
| `pages/admin/admin-manage-bookings/*` | Ruaa | Status tabs with counts, provider names, fewer ID columns, no footnote | Read-only as before |
| `pages/admin/admin-manage-categories/*` | Ruaa | Type shown as Equipment or Service; source notes removed; the deletion-off warning kept in plain words | Same create, edit and delete flow |
| `pages/admin/admin-reports-analytics/*` | Ruaa | Ten source-count tiles replaced by four period totals (sales, orders, rentals, bookings); month table; payments as a white panel | Same period filter and data |


### Company, provider and delivery pages (Agent B, 2026-12-09)

Same rules as above: what needs action first, at most four KPIs, status filters as tabs with counts, names instead of raw IDs, no developer-facing copy, no quick links that repeat the sidebar. Nothing new was loaded: every list and tile comes from data the page already read. No workflow was removed, and every AI entry point stays where `docs/ai-features-status.md` says it lives: Quote requests tab (18, 22) in Orders, Tracked units column (23) in Inventory, condition check (11) in Rentals, Ask about availability (8) in Availability, Seller Assistant and Image Enhancer (9, 10) in the product form, Package Builder link in Services. `npm run build` passes with no new budget warnings. Not browser-checked yet (needs a company, provider and delivery login).

| File | Responsible | Change | Compatibility |
|---|---|---|---|
| `pages/company/company-dashboard-home/*` | Amani | Rebuilt for both roles: "Needs your action" (company: pending orders, pending rentals, products out of stock; provider: pending bookings), period bar, four KPIs (company: sales, rental revenue, orders, items out on rent; provider: booking revenue, bookings, services), then latest orders, upcoming rentals and top products (company) or upcoming bookings (provider). Removed the eyebrow, "Manage profile" and "Open reports" buttons and the Shortcuts panel | Same `CompanyMetrics` data. "Out of stock" uses `quantity === 0`, like the Products page badge |
| `pages/company/company-financial-reports/*` | Amani | Navy total block replaced by stat tiles; months newest first; removed the eyebrow, "Back to dashboard", the duplicate period badge and the validation sentence in the period bar | Same totals and period filter, both roles |
| `pages/company/company-profile-management/*` | Amani | Form sections are white panels; role-neutral copy (the page also serves `/provider` and `/delivery`); visibility note as an info alert; eyebrow removed | Same fields, validation and save |
| `pages/company/company-manage-orders/*` | Ahmad | Status tabs with counts replace six count tiles and the status dropdown; removed the company name in the description, "View inventory" and the "AI pricing" tab note; customer falls back to "Customer", not an ID | Same `status` filter signal; Quote requests tab untouched |
| `pages/company/company-inventory-management/*` | Ahmad | Stock-status tabs with counts replace the status dropdown and the low/out tile (counts use the same match as the table); three tiles (available, committed, rented) instead of six; over-allocation alert above them; removed the company name/ID, "Manage products", the scroll hint and the product ID line | Same `status` filter signal; search still matches IDs; Tracked units column and panel untouched |
| `pages/company/company-delivery-partner/*` | Ahmad | Current partner as a panel; providers as a table; one-off cards and avatars removed; end-partnership sheet says what happens | Same request, withdraw and end flows |
| `pages/company/company-manage-rentals/*` | Ghaith | Removed the "Availability calendar" link (sidebar) and the customer ID detail; no raw IDs as name fallbacks; phone cards use the soft shadow | Same approve, reject, deliver, return and condition flows |
| `pages/company/company-availability-calendar/*`, `calendar-sources.ts` | Ghaith | Ask panel re-indented, its one-off shadow removed; month list says Rental/Booking #; "no company" state links to the profile; unnamed items no longer show an ID | Availability Assistant unchanged |
| `pages/company/company-manage-products/*` | Saif | Products in name order; delete asks in a sheet instead of the browser `confirm()`; "no company" state links to the profile; price note says customers pay the 15% share on top | Same delete checks (open orders and rentals) |
| `pages/company/company-manage-services/*` | Lujain | Package Builder band is a plain panel with the same link; listings in name order; delete text mentions the demo catalog only in demo mode | Same add, edit, delete flows |
| `pages/company/company-manage-bookings/*` | Abdallah (page 46; Agent A's task list said Lujain) | Bookings grouped into "Waiting for your answer" (with Accept/Reject) and "Other bookings" | Same accept and reject checks |
| `pages/delivery/delivery-dashboard/*` | Ahmad | Provider name as title; "Needs your action" (partner requests, orders and rentals to ship or deliver), two KPIs, next five deliveries. Removed the "Next steps" link cards (sidebar). `delivery-dashboard.css` deleted | Reuses `rowsOf` from the Deliveries page |
| `pages/delivery/delivery-deliveries/*` | Ahmad | Stage tabs with counts replace the "Show" dropdown; `rowsOf` and `DeliveryRow` exported; unnamed products no longer show an ID | Same ship and deliver actions |
| `pages/delivery/delivery-earnings/*` | Ahmad | Navy total block replaced by stat tiles; the counting rule moved into the table's panel head | Same totals |
| `pages/delivery/delivery-requests/delivery-requests.html` | Ahmad | Removed a debug `data-count` attribute | None |
| `pages/delivery/delivery.css` | Ahmad | Unused filter and pill styles removed; tab button reset added | Used by all delivery pages |

### Customer account pages (Agent B, 2026-12-09)

Same rules as the dashboards: one page header in the public theme's light band (title, one sentence, at most one action), tabs with counts where a list has statuses, one white card per item with name, seller, dates, total, status and the next action, names instead of raw IDs, no developer-facing copy, no links that repeat the account menu. Nothing new was loaded. Every flow stays (edit profile, change password, add/edit/delete address, edit/delete review, remove from wishlist, create/edit/delete event, event requirements, order and rental details), and so do the AI tools on the event pages (schedule, risks and readiness dashboard). There is no add-to-cart or cancel action on these pages to keep. `npm run build` passes with no new budget warnings. Not browser-checked yet (needs a customer login).

| File | Responsible | Change | Compatibility |
|---|---|---|---|
| `pages/account/account.css` | Amani | Shared customer styles: settings cards, list cards (`.acc-list`, `.acc-item`, `.acc-facts`, `.acc-actions`), back link, tab button reset, 880px column | Now also loaded by My Orders, My Rentals and My Bookings |
| `pages/account/my-profile/*` | Amani | Removed the "Account activity" tiles and the password-storage sentence; contact, addresses and password sections are cards. The tiles were the only link to Addresses from the account area (the account menu has no Addresses entry), so an "Addresses" card with "Manage addresses" replaces them. `my-profile.css` deleted | Same save and password flows; the Addresses card can go once the account menu links Addresses |
| `pages/account/my-addresses/*` | Amani | Removed the "Profile" back link (account menu); address items are themed cards | Same add, edit and delete sheets |
| `pages/account/my-reviews/*` | Amani | Removed the "Profile" back link; review items are themed cards; the error no longer mentions the reviews service | Same edit and delete sheets |
| `pages/commerce/my-orders/*` | Ahmad | Page header; status tabs with counts replace the status dropdown; search and sort stay; one card per order (number, date, seller name, products, total, status, View details). Removed "Continue shopping" (navbar) and the "Seller #id" fallback | Same `status` filter signal; styles now from `account/account.css` instead of `order-pages.css` |
| `pages/commerce/order-details/*` | Ahmad | Page header with back link and status; progress, items and delivery as white cards; summary as `.side-card`; "Sold by" shows only a real name; the linked event is a "View event" link instead of "#id" | `order-pages.css` unchanged (also used by order confirmation) |
| `pages/rentals/my-rentals/*` | Ghaith | Page header; shared tabs (Current/Past with counts); one card per rental with product × quantity, company name (from the product data it already loads), dates, total incl. deposit, status, View details. Removed the "Rent equipment" header button (navbar) and the date tile | The company name is hidden when only the "Company <id>" fallback is known |
| `pages/rentals/rental-order-details/*` | Ghaith | Page header with back link and status; timeline, equipment and company as cards; payment as `.side-card`; no "Product <id>" or "Company <id>" fallbacks | Same data |
| `pages/services/my-bookings/*` | Abdallah | Page header; type tabs now use the shared style and show counts; removed "Browse services" (navbar). `my-bookings.css` deleted | Same filter; booking cards come from `booking-flow/booking-summary` (unchanged) |
| `pages/events/my-events/*` | Abdallah | Event cards are themed; upcoming events first (soonest first), then past ones (latest first) | Same create, edit, delete and readiness dashboard |
| `pages/events/event-details/*` | Abdallah | "My events" became a back link above the title; API wording replaced with plain messages; duplicate "Remaining" row removed from the budget card | Same links to requirements and edit; AI tools unchanged |
| `pages/events/events.css` | Abdallah | Collapsible tool boxes use the soft card shadow instead of a hairline | Also used by create-event and event-requirements (same look there) |
| `pages/marketplace/wishlist/*` | Saif | Page header with the saved count; remove (heart) button is 44px | Same remove flow |

### Customer pages polish (Agent A, 2026-12-09)

| File | Responsible | Change |
|---|---|---|
| `src/app/shared/styles/eventory-theme.css` | Ghaith (P2) | Public page header stacks title, description and actions in one centered column (status badges and header buttons no longer float beside the text). |
| `src/app/pages/rentals/rental-format.ts` | Ghaith (P2) | Short dates add the year when it isn't the current year (a 2027–2028 rental read as "Dec 12 – Dec 12"). Also used by company rental pages. |
| `src/app/pages/rentals/rental-order-details/*` | Ghaith (P2) | Duration moved into the rental period card; progress in the accent color; "Qty 1" instead of "1 ×". |
| `src/app/pages/account/my-addresses/my-addresses.html` | Amani (P6) | "Add address" header button only when the list has addresses; the empty state keeps its own button. |
| `src/app/pages/events/my-events/my-events.html` | Abdallah (P3) | Same for "Create event". |
| `src/app/pages/account/account.css` | Amani (P6) | Card titles in order, rental and booking lists are not underlined until hovered. |
| `src/app/pages/booking-flow/booking-summary.*` | Abdallah (P3) | Booking status uses `<app-status-badge kind="booking">` instead of raw text. |
| `src/app/pages/rentals/rental-companies.ts` | Ghaith (P2) | Missing company name falls back to "Eventory seller" instead of "Company <id>". |

### Home page below the hero (Agent A, 2026-12-09)

| File | Responsible | Change |
|---|---|---|
| `src/app/pages/public/home/home.{html,ts,css}`, `home-sections.css` | Saif (P4) | Hero and features strip unchanged. Below them: one "Popular equipment" grid (8 products, photos first, then most reviewed) replaces three overlapping scrolling rows; the sticky category rail is removed (every category opened the same unfiltered list; the hero chips search by category); "How Eventory works" removed (it repeated the features strip); the dark AI/contact CTA removed (AI planner is in the hero and navbar, Contact and About in the footer); the duplicate "Packages" tile (same link as Services) removed. Featured companies are compact cards. Reviews skip repeated text and show only with two or more distinct reviews. Phone: two product cards per row, photo-beside-text tiles. |

### Logo spacing (Agent A, 2026-12-09)

| File | Responsible | Change |
|---|---|---|
| `src/app/shared/logo/logo.ts`, `public/brand/eventory-logo.svg` | Ghaith (P2) | The ring "o" and "ry" were placed for Montserrat; in Inter they left a gap on both sides ("event ⚬ ry"). Positions re-measured for Inter 500 and fixed with `textLength`, so a fallback font keeps the spacing. The standalone file now uses the theme navy and crimson. |
| `public/brand/eventory-mark.svg` | Ghaith (P2) | Favicon tile crimson instead of the old blue. |

### Showing long lists: load more and page arrows (Agent A, 2026-12-09)

One pattern per context, from `src/app/shared/ui/paging.ts` (Ghaith, P2): public grids show a first batch and a "Show more" button with "Showing 12 of 40" and a progress line (`<ui-load-more>` + `growingList()`); portal tables use pages with previous/next arrow buttons and "1–10 of 42" (`<ui-pager>` + `pagedList()`). Both reset to the start when the filtered list changes.

| File | Responsible | Change |
|---|---|---|
| `src/app/shared/ui/paging.ts`, `shared/ui/index.ts` | Ghaith (P2) | New shared pieces above. |
| `src/app/pages/marketplace/products-listing/*` | Saif (P4) | 12 products, then 12 more per "Show more". |
| `src/app/pages/marketplace/advanced-search/*` | Saif (P4) | Its own `limit`/`more()` replaced by the shared load-more (same batch of 24). |
| `src/app/pages/services/catalog/*` | Lujain (P5) | Services, venues and catering: 12, then 12 more. |
| `src/app/pages/public/companies-listing/*` | Amani (P6) | 9 companies (three rows), then 9 more. |

### Table paging (Agent B, 2026-12-09)

Long portal tables and lists now show 10 rows a page with the shared pager (`pagedList()` + `<ui-pager>` from `src/app/shared/ui/paging.ts`, owner Ghaith; that file was not changed). The pager sits under each table, inside the same panel, shows "1–10 of 42" with previous and next arrow buttons, and hides itself when one page is enough. Tab and status counts still count the full list. The page goes back to 1 whenever the list behind it changes: a filter, tab or search, and also a status change on one of its rows (that changes the list too). The three hand-made pagers were removed with their signals, buttons and CSS. Skipped as short or fixed: monthly report tables, the availability calendar, the delivery-partner provider list, and the admin dashboard's recent activity (at most 6 entries). `npm run build` passes with no errors, no NG8113 warnings and no new budget warnings. Not browser-checked yet.

| File | Responsible | Change |
|---|---|---|
| `pages/admin/admin-manage-users/*` | Ruaa | Accounts table paged (`pagedAccounts`) |
| `pages/admin/admin-manage-companies/*` | Ruaa | Waiting queue (`pagedPending`) and directory table (`pagedRows`) paged separately |
| `pages/admin/admin-manage-products/*` | Ruaa | Products table paged (`pagedProducts`) |
| `pages/admin/admin-manage-services-venues/*` | Ruaa | Listings table paged (`pagedRecords`) |
| `pages/admin/admin-manage-bookings/*` | Ruaa | Bookings table paged (`pagedBookings`) |
| `pages/admin/admin-manage-orders-rentals/*` | Ruaa | Own paging (`PAGE_SIZE`, `page`, `pageCount`, `previousPage`/`nextPage`, the Previous/Next bar) replaced by one pager per tab (`pagedOrders`, `pagedRentals`); the filter setters no longer reset a page themselves |
| `pages/admin/admin-manage-categories/*` | Ruaa | Categories table paged (`pagedCategories`) |
| `pages/admin/admin-page.css` | Ruaa | Removed the `.pagination` rules (no other page used them) |
| `pages/company/company-manage-products/*` | Saif | Products table paged (`pagedProducts`) |
| `pages/company/company-inventory-management/*` | Ahmad | Product stock table paged (`pagedRows`); the units panel is unchanged |
| `pages/company/company-manage-orders/*` | Ahmad | Own paging (8 a page: `page`, `pageCount`, `currentPage`, `firstIndex`, `shown`, `changePage`, the Previous/Next bar and its CSS) replaced by the pager at 10 a page (`pagedRows`); the "Showing x–y of z" line is now a plain order count because the pager shows the range |
| `pages/company/company-manage-rentals/*` | Ghaith | Rentals table paged (`pagedRentals`) |
| `pages/company/company-manage-services/*` | Lujain | Provider services table paged (`pagedServices`) |
| `pages/company/company-manage-bookings/*` | Abdallah | Provider bookings: "Waiting for your answer" (`pagedWaiting`) and "Other bookings" (`pagedOthers`) lists paged separately |
| `pages/delivery/delivery-deliveries/*` | Ahmad | Deliveries table paged (`pagedRows`) |
| `pages/delivery/delivery-earnings/*` | Ahmad | Per-company earnings table paged (`pagedRows`) |
| `pages/delivery/delivery-partner-companies/*` | Ahmad | Partner companies table paged (`pagedPartners`, from a new `partners` computed) |
| `pages/commerce/my-orders/*` | Ahmad | Customer page: own paging and Previous/Next text buttons replaced by the pager at 8 a page (`pagedOrders`); seller names are now read for the orders on the current page through `pagedOrders.items` |

## Merge of the team's logic into the redesign (2026-12-09), customer and public pages

Branch `integrate/ahmad-saif` (Ahmad's and Saif's logic) merged into the Eventory redesign. Rule agreed with the coordinator: the team's logic wins, the redesign's markup and styles win, and every new control from the team is rebuilt in the Eventory theme. Guest checkout and the AI features placed on pages are kept.

| File | Responsible | Change and compatibility |
|---|---|---|
| `pages/booking-flow/booking-request.*` | Abdallah (P3) | Saif's booking steps shown with the shared `ui-steps`; venue event type and catering service type lists, catering budget with the over-budget warning in the summary. Validation is theirs. |
| `pages/booking-flow/booking-summary.*` | Abdallah (P3) | Service type, customer budget and the fulfillment timeline added to the redesigned booking card. |
| `pages/booking-flow/eventory-flow.css` | Abdallah (P3) | Stays deleted; the new fields use the shared `.field` classes. |
| `pages/commerce/commerce-catalog.ts` | Ahmad (P1) | Their approved-delivery-partner check, now in `undeliverable()` and shared by the guest cart, the account cart and checkout. |
| `pages/commerce/shopping-cart/*` | Ahmad (P1) | Shows the "Delivery is unavailable…" issue on the line before checkout. Delivery wording: "Delivery (15%) · At checkout". |
| `pages/commerce/checkout/*`, `payment/payment.html` | Ahmad (P1) | Their structured delivery address and per-seller 15% delivery fee, with guest checkout kept. |
| `pages/commerce/my-orders/*`, `order-details/*` | Ahmad (P1) | Delivery status badge; their delivery tracking replaces the old step bar in the progress card. |
| `pages/rentals/rental-checkout/*` | Ghaith (P2) | Their checkout (address form, partner, price and stock re-checks, `checkoutRef`, mock card, delivery record) with the contract terms and draft contract kept. Button: "Confirm and pay". |
| `pages/rentals/rental-details/*`, `rental-confirmation.html`, `rental-order-details/*`, `my-rentals.html` | Ghaith (P2) | Delivery fee lines, return/delivery/fee terms, product name snapshot, delivery tracking card, delivery status badge. |
| `pages/marketplace/product-details/*`, `products-listing.ts` | Saif (P4) | Live inventory balance for availability and quantity limits (one stock number); "Delivery, returns and fees" section. |
| `pages/public/companies-listing/*` | Amani (P6) | Their rating summary from company, product and service reviews, in English. |
| `pages/public/company-profile/*` | Amani (P6) | Customers can read and write company reviews (`app-product-reviews`, `targetType="company"`). |
| `pages/services/catalog/*` | Lujain (P5) | Already-booked dates, service scope and writable reviews in the redesigned detail page. |
| `pages/events/*` | Abdallah (P3) | Redesign kept; the team's only change (number formatting) was dropped; `completed` orders count toward commitments. |
| `shared/delivery-address-fields.ts`, `shared/delivery-tracking.ts` | Shared (Ghaith) | Restyled with tokens: two-column address form; tracking as a fact list with icons, `money` pipe, names instead of provider IDs. |
| Home, product, rental, cart copy | Saif, Ghaith, Ahmad | "Delivery included" removed everywhere: catalog prices are merchandise prices and checkout adds 15%. |

**Verification:** `npm run build` passes (size-budget warnings only). Checked signed out in the browser: products, product details, guest cart, checkout, catering details. The signed-in cycle (customer, company, delivery, admin) is still to be tested.

## Merge of the team's logic into the redesign (2026-12-09), portal pages

Branch `merge/redesign-with-team`: the redesign (commit `d19471f`) merged with `integrate/ahmad-saif`. Rule used on every portal page: logic from the team branch, layout and styling from the redesign. New controls from the team branch were placed into the redesign layout with the shared pieces (`.panel`, `.table`, `.tabs`, `.btn`, `.badge`, `ui-sheet`, `ui-empty-state`). Where the team branch used a native `<dialog>` or a browser `confirm()`, the same logic now runs in a `ui-sheet`: admin product delete, admin listing edit and delete, company rental reject and cancel, delivery reject.

Two features were removed because the merged logic no longer supports them:
- **"End partnership" / "Withdraw request"** on the company Delivery partners page: the team's delivery-partner service keeps several partnerships and has no action that clears one.
- **"Since" / "Customers paid" columns** on the delivery Earnings page: the team's delivery workspace no longer provides those values.

Checks: no conflict markers in `pages/{admin,company,delivery,provider}`; `npx ng test --watch=false` passes 8 test files and 45 tests, including `services/delivery-flow.spec.ts` (5 tests). Not browser-checked on the portal side.

| File | Responsible | From the team branch | Where it sits now |
|---|---|---|---|
| `pages/admin/admin-dashboard-home/*` | Ruaa | Latest 10 contact messages | New "Contact messages" panel at the bottom of the dashboard; empty state when there are none. Sales stat hint counts completed orders too |
| `pages/admin/admin-manage-companies/*` | Ruaa | Approval publishes the company's listing, suspend or reject hides it, a listing can't be shown before approval, listing errors | Status sheet text: "X's account will be <status>. This publishes / hides the linked listing." The team's explanatory notice was dropped |
| `pages/admin/admin-manage-products/*` | Ruaa | Delete with open-order and rental check (blocked state, 404 = already deleted), admin update, Delivery terms / Return terms / Additional fees | Delete runs in a `ui-sheet`; the three terms show in the Details sheet. `admin-manage-products-dialog.css` stays deleted |
| `pages/admin/admin-manage-services-venues/*` | Ruaa | Edit and Delete listing (with booking check before delete) | Details, Edit and Delete buttons on each table row; edit and delete in a `ui-sheet` form; success message under the page header. `admin-manage-services-venues-dialog.css` stays deleted |
| `pages/company/company-delivery-partner/*` | Ahmad | Several partnerships, provider directory, partnership requests | "Your partnerships" table (provider, requested date, status badge, approved count) and "Delivery providers" table with "Request partnership". "End partnership" / "Withdraw request" removed (see above) |
| `pages/company/company-financial-reports/*` | Amani | Delivery fees total | Fourth stat "Delivery fees" (paid to delivery providers, not part of revenue); sales and rental hints reworded |
| `pages/company/company-manage-bookings/*` | Abdallah | Mark complete and Cancel booking for approved bookings | Buttons on each card in "Other bookings" |
| `pages/company/company-manage-orders/*` | Ahmad | Delivery contact, delivery status, delivery tracking, "Reject order" for pending orders | Contact name, email and phone in the order details; delivery badge next to the order status; `app-delivery-tracking` or the fulfillment timeline in the expanded order |
| `pages/company/company-manage-products/*` | Saif | Approved delivery partner required, delivery provider per product, save errors | Add product disabled without a partner, with a warning and a "Find delivery providers" button; new "Delivery provider" column. Save is also disabled when editing if the company has no approved partner |
| `pages/company/company-manage-products/product-form/*` | Saif | Required Delivery provider select, Return terms, Delivery terms, Additional fees | Fields in the product sheet form with the shared field classes; the "Customers pay X JOD" hints are gone because the team branch removed them |
| `pages/company/company-manage-rentals/*` | Ghaith | Seller and inventory checks on approve, "Send out for delivery", delivery status, early-return rates | Delivery badge in the status cell; "Send out for delivery" and Cancel (hidden once shipped) on approved rows; reject and cancel confirm in a `ui-sheet`; expanded row shows tracking, timeline, address and contact |
| `pages/company/company-manage-services/*` (with `listing-form.css`) | Lujain | Kind-specific titles, catering delivery areas, service locations, "Service scope" field | Inside the existing listing sheet form. The team's per-field icons, header icon and side photos were not kept (design only); `listing-form.css` now holds the form styles |
| `pages/delivery/delivery-deliveries/*` | Ahmad | Delivery workflow: accept, reject, ship, deliver; delivery fee, contact and address, tracking | Stage tabs kept (To deliver, Shipped, Done, All) with the pager; row buttons Accept delivery / Reject, Mark shipped, Mark delivered; "Track" timeline under the status badge |
| `pages/delivery/delivery-dashboard/*` | Ahmad | Workspace data on the new delivery model | "Needs your action" counts deliveries to accept, ship or deliver; earnings stat is the delivery fee on completed deliveries |
| `pages/delivery/delivery-earnings/*` | Ahmad | Fees from completed deliveries, rows only for companies with earnings | Same table and pager; "Since" / "Customers paid" columns removed (see above) |
| `pages/delivery/delivery-partner-companies/*` | Ahmad | "Partner since" date from the partnership record | Same table and pager |
| `pages/delivery/delivery-requests/*` | Ahmad | Partnership dates, "Reject" wording | Same layout; declined list renamed "Rejected requests" |
| `pages/provider/provider-portfolio/*` | Amani (P6) | New Portfolio & reviews page (gallery, completed work, reviews and rating) | Restyled: page header with "Edit portfolio", gallery panel, then completed work and reviews side by side. Linked from the company and provider sidebars |

## Full-cycle browser test after the merge (2026-12-10)

Tested in the browser at `localhost:4320` with three accounts signed in at once (delivery-test on `localhost`, company qdwqddwq on `company.localhost`, a customer on `customer.localhost`).

- **Purchase (Ahmad's pages):** cart → checkout (validation, 15% delivery) → payment (simulated failure, then Mock card) → order confirmation #20 → My Orders → Order Details → company Manage Orders confirm (inventory check passed, 2 units committed) → delivery provider accept, ship, deliver → customer confirm receipt → order **completed**.
- **Rental (Ghaith's pages):** rental details → checkout (10 JOD rent + 1.5 JOD delivery + 2 JOD deposit) → confirmation #18 → company approve → delivery accept, ship, deliver → customer confirm receipt → company record return (early return priced at 1 day + kept delivery fee = 6.5 JOD).
- **Partnership:** company request → delivery provider accept → product saved with the provider.
- **Admin (Ruaa's pages):** all nine admin pages open with live data and no errors; the user Details sheet was opened. Approve, suspend and delete actions were not run, to avoid changing shared accounts and listings.
- **Not tested:** bookings (no service-provider login), Stripe Sandbox (payment server on port 4242 not running), passkeys (server not running).
- **Data changed for the test:** delivery listing 37 (`dwqdqwqdw`) set to `visible` (backup in `tmp/test-backups/company-37-before.json`); test product 21 "TEST cycle speaker (Claude test)" created by company 16; order #20 and rental #18 created; partnership requests from company 16 to providers 21 (pending) and 37 (approved). At the user's request the side chat permanently deleted Company2's junk products 16 www, 17 well2, 19 wwww and 20 well2555 (backup in `tmp/test-backups/junk-products-before.json`; restoring gives new IDs). Still pointing at them: order 19 (delivered, well2555), rentals 15 (approved, well2) and 17 (pending, wwww), and review 1 (targetId 17).
- **Product form (side chat's change):** with an empty form, Save scrolls the sheet to Name and focuses it (checked with the tab in front; smooth scrolling doesn't run in a background tab). Condition reads New / Used.
- **Checks:** `npx tsc -p tsconfig.app.json --noEmit` passes; `npx ng build` passes (existing CSS budget warnings only); `npx ng test --watch=false` passes 8 files, 45 tests.

| File | Responsible | Reason | Compatibility |
|---|---|---|---|
| `guards/account-access.ts` | Abdallah | `guestOrCustomerGuard` called `inject(Router)` after an `await` (NG0203), so signed-in customers couldn't open Cart, Checkout or Payment, and Add to cart reported a failure after saving | `inject()` calls moved before the first `await`; behaviour unchanged |
| `app.ts`, `app.config.ts` | Shared | Pages kept the previous scroll position (the cart opened at the bottom) | New paths open at the top, Back restores the position, query-only changes (tabs, filters) don't scroll; anchor scrolling on |
| `shared/ui/photo.ts` | Ghaith | Saved image links pointing at a dev server (`http://localhost:4200/images/...`) showed no photo on any other address | `localhost` / `127.0.0.1` links to `/images/...` load from the current origin; other links unchanged |
| `shared/delivery-tracking.ts` | Ahmad | Template printed raw code (`{{ names()... 'the seller's ...' }}`) because of a straight apostrophe; Confirm receipt used the browser's `confirm()` | Curly apostrophe; Confirm receipt opens a `ui-sheet` ("Not yet" / "I received it") on order and rental details |
| `services/p6-company-data.ts` | Amani | Company profile and companies list still added 15% to every price (old "delivery included" model), so prices differed from the product page and checkout added 15% again | Returns listed prices; checkout adds the 15% fee as everywhere else |
| `pages/public/company-profile/company-profile.html` | Amani | "0 JOD / day" on sale-only items and "Buy 0 JOD" on rent-only items | Price follows `offerType` |
| `pages/marketplace/product-details/product-details.html` | Saif | Buy box said "Delivery: Included" | "Delivery (15%): Added at checkout", total renamed Subtotal |
| `services/product-availability.ts` | Saif | "Available from 2026-12-10" raw dates on product and rental pages | Dates shown as "Dec 10, 2026" (`formatDay`); comparisons unchanged |
| `pages/delivery/delivery-deliveries/*` | Ahmad | Order dates showed the raw UTC day ("2026-12-09" for an order placed Dec 10 local) | Local date, "Dec 10, 2026" |
| `pages/company/company-manage-orders/company-manage-orders.html` | Ahmad | "46.00 JOD" while other pages show "46 JOD"; subtitle said the company ships and delivers | Same number format as elsewhere; subtitle "Confirm purchase orders for your products, then follow their delivery." |
| `pages/company/company-manage-rentals/company-manage-rentals.html` | Ghaith | With no rentals at all it said "No rentals have this status. Try another filter." | "No rentals yet" when the company has none |
| `pages/company/company-financial-reports/company-financial-reports.html` | Amani | "Your share after the delivery partner's 15%" read as a deduction | "Your item prices; the 15% delivery fee goes to your delivery partner." Calculation unchanged |
| `pages/admin/admin-manage-bookings/*` | Ruaa | Types and statuses showed as raw lowercase values ("venue", "pending"); dates as "2027-04-07 14:00" | Types read "Venue"; status uses the shared `app-status-badge` (kind booking); dates "Apr 7, 2027, 14:00" |
| `pages/admin/admin-manage-orders-rentals/*` | Ruaa | Raw status values in the tables and filter; rental dates as `YYYY-MM-DD` | Shared `app-status-badge` (order / rental kinds, so delivered rentals read "Out on rent"); filter options "Returned early"; rental dates "Dec 20, 2026" |
| `pages/admin/admin-reports-analytics/*` | Ruaa | Purchase sales hint left out completed orders (the figure includes them); months shown as "2026-12" | Hint "Confirmed, shipped, delivered and completed orders"; months "Dec 2026" |
| `pages/admin/admin-manage-products/admin-manage-products.html` | Ruaa | The Offer filter showed "Sale and rent" twice (the reset option and the `both` option) | Reset option reads "All offers" |
| Side chat: `pages/public/home/home.html`, `pages/marketplace/product-details/product-details.ts`, `pages/admin/admin-manage-products/admin-manage-products.html` | Saif, Ruaa | Product condition shown as the raw value ("new") on cards, product highlights and the admin products table | Capitalized ("New"); stored value unchanged |
| Side chat: `shared/ui/detail-parts.ts` | Ghaith | At 1366×768 the photo mosaic pushed the product price below the first screen | Mosaic height `clamp(240px, min(34vw, 48vh), 420px)` (was `clamp(260px, 42vw, 520px)`); also applies to rental details, the services catalog and the company profile gallery |
| Side chat: `pages/public/company-profile/company-profile.html`, `.css` | Amani | An empty cover area showed when a company has no cover photo | Cover hidden without `coverImage`; height capped at `min(40vh, 320px)` |
| `pages/rentals/rental-checkout/*` | Ghaith | Contract said "free up to 7 days before" even when the rental starts in less than 7 days | Shows the last free day ("free until Fri, Dec 18, 2026"), or says the rental starts within 7 days so cancelling keeps part or all of the deposit |
| `pages/commerce/cart-pricing.ts` | Ahmad | Cart availability messages showed raw dates ("Available from 2026-12-20") | Same "Dec 20, 2026" format as product pages; local helper, so the file still loads in the Stripe server (6 server tests pass) |
| `pages/admin/admin-manage-{products,services-venues,bookings,orders-rentals}/*.ts` | Ruaa | Filters listed "Unknown company" / "Unknown provider" / "Uncategorised" once per missing record | One "Unknown …" option per filter, matching every record whose company, provider or category no longer exists |
| `pages/admin/admin-manage-users/*`, `shared/status-badge/status-badge.ts` | Ruaa, Ghaith | User details showed the raw Firebase account ID and "Profile #52"; statuses as plain lowercase text | Account ID removed; profile reads "Complete · 1 saved address"; table and details use `app-status-badge`, which now also knows `active` (success) and `suspended` (danger) |
| `pages/commerce/payment/payment.*` | Ahmad | A payment error appeared above the visible area on phones | The error scrolls into view |
| Side chat: `product-form/*`, `company-manage-products.html`, `company-inventory-management.ts`, `delivery-earnings.html`, `delivery-dashboard.html`, `delivery-deliveries.html`, `shared/styles/ui.css` | Saif, Ahmad, Ghaith | Invalid Save scrolls to and focuses the first error; photo links accept `/images/...` and dev-server links (`localhost`, `*.localhost`) are stored as `/images/...`; "New" / "Used"; empty state "You can add products once a delivery partner accepts your request."; `.detail-rail` taller than the screen scrolls with 72px end padding so the Total clears the AI button (also used by event details, event requirements, rental details, services catalog); "In stock" label; amounts `'1.0-3'` so earnings show "0 JOD" | Logged here at the side chat's request |

The delivery profile's category list is deliberate: choosing a category moves the account to that dashboard.

Open front-end items: the order and rental pages for the deleted junk products (order #19, rentals #15 and #17) were not checked.

## Dashboard homes and delivery area rework, rental availability tracker, hidden company profiles (2026-12-10, Ghaith)

| Files | Responsible | Change | Notes |
|---|---|---|---|
| New `pages/company/dashboard-kit.css` | Ghaith | One shared kit for every dashboard home: navy summary banner with up to four figures, section heads with a count, card grid, waiting-record card, warning strip, empty state, loading blocks (`hm-*` classes) | Loaded after `company/dashboard.css`. Tokens and logical properties only, so it mirrors in RTL |
| New `pages/delivery/delivery-job-card.ts`, `delivery-partner-card.ts`; `delivery-workspace.ts` (`rowsOf`, `DeliveryRow`, `DELIVERY_STEPS`, `partnerStats`, `doneAt`) | Ahmad | Two cards for the delivery area. Job card: five-step progress bar, pick-up and drop-off, customer contact, your fee, the next step as one button. Partner card: company, contact, active / delivered / earned | Steps still go through `DeliveryWorkflow.handle` and `DeliveryPartners.respond` |
| `delivery-dashboard/*` | Ahmad | Banner (greeting, what needs you, four figures), partner requests as cards, the next four deliveries as job cards with stage counts, partners and recently delivered | Reject on the dashboard opens the Deliveries page with that delivery's confirmation (`?stage=…&reject=order-12`) |
| `delivery-deliveries/*` | Ahmad | Job cards instead of the seven-column table; stage tabs with counts (To deliver, On the way, Done, All) kept in the link; reject confirmation sheet | |
| `delivery-requests/*`, `delivery-partner-companies/*`, `delivery-earnings/*` | Ahmad | Requests: partner cards, what accepting means, a confirmation before declining, declined requests muted. Partners: cards with figures, busiest first, link to the profile. Earnings: banner (total, this month, last month, paid deliveries, average), by partner company with bars, statement of every paid delivery | |
| `layouts/delivery-layout/delivery-layout.ts` | Ahmad | Sidebar item "Delivery requests" renamed "Deliveries" (it was easy to confuse with Partner requests) | |
| `company-dashboard-home/*` (company and provider) | Amani | Same layout as the delivery home: banner with greeting, what is waiting and four figures for the chosen period (period bar right under it); the pending orders, rental requests or bookings as cards named by item; out-of-stock strip; latest orders, approved rentals coming up, top products with bars (company) or approved bookings coming up and your services (provider) | Cards link to the existing Orders / Rentals / Bookings pages, which keep the approve and decline steps. No new requests |
| `admin-dashboard-home/*` | Ruaa | Banner with the four activity figures and what needs review; attention cards with counts; recent activity named by item with status badges; catalog summary with icons; contact messages; AI feature 27 link kept | Same data sources; a Refresh button reloads them |
| `services/inventory-stock.ts` (`dailyRentalAvailability`), new `pages/rentals/availability-tracker.ts`, `rental-details.*` | Ahmad, Ghaith | Availability tracker on the rental page: units left on each day, two weeks at a time; clicking a day picks the start and then the end date | Same rule as `rentalAvailability` (approved and delivered rentals and committed sales hold stock; pending requests don't). Stock is counted per unit, as decided |
| `company-manage-rentals.*` | Ghaith | Each pending request shows "N free" / "Only N free" / "None free" for its dates | A hint only; Approve still runs `InventoryApi.validateRental` |
| `company-profile.*` | Amani | A hidden listing shows to its owner and to admins with a note; everyone else still gets "Company not found" | Approving an account already publishes its listing (`AuthService.updateAccountStatus`) |

Data: company 38 (Company10) was approved before approval published listings, so its listing stayed hidden. Set to `visible` with PUT (backup of the record taken first). Its `location` is stored as `"21"`, which the profile shows as "Based in 21".

Checked: `ng build` (development) and `npm test` (45 passing). Delivery pages checked in the browser as a delivery account at desktop and phone width and in RTL, with sample deliveries loaded in memory only. The company, provider and admin homes still need a check signed in as those accounts.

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

### 2026-12-12 · SAI-09 · Eventory Studio and featured companies

Saif (P4) owns the homepage. Integrated the studio with the homepage from `final-final-final-final` at `2cbcee2`. In `src/app/pages/public/home/`, `home.ts`, `home.html`, `home-hero.css` and `home-sections.css` connect the studio to the current marketplace, event creation, quote requests and three featured company portfolios. `company-preview.ts` links to existing public profiles and uses the company's own photos and live listings. `studio.ts`, `studio.html`, `studio-controls.css`, `studio-street.css`, `home-showroom.css` and `watercolor.ts` implement the pointer painting, garage entrance, panorama and drawers. The five original images are in `public/images/eventory-*.webp`. The project `.gitignore` excludes local capture evidence. The current app's data services, currency formatter, router and account access rules apply.

### 2026-12-13 · SAI-09 · Studio music and navigation

Saif (P4) owns the homepage. The right speaker opens Sound & Lighting. The studio component and styles in `src/app/pages/public/home/` now use three locally generated instrumental loops in `public/audio/`, the existing session and login routes, and a full-height scene with marketplace and street navigation in the menu. Verified the production build and tested record switching, pause, resume, mute, unmute and guest login in Chromium at 390 and 1280 pixels wide.

### 2026-12-13 · RUA-06 · Admin product actions

Ruaa (P7) owns `src/app/pages/admin/admin-manage-products/`. Removed the editing controls and logic from `admin-manage-products.html` and `admin-manage-products.ts`. The updated requirement limits admin actions to Details and Delete. Added `admin-manage-products.spec.ts` to verify read-only details, confirmation and deletion checks for open orders and rentals. Removed the dedicated admin update method from Saif’s (P4) `src/app/services/products-api.ts`. Company updates and the MockAPI schema are unchanged.

### 2026-12-13 · SAI-09 · Studio turntable

Saif (P4) owns `src/app/pages/public/home/studio.ts`, `studio.html` and `studio-records.css`. The Sound & Lighting panel accepts pointer drops onto the turntable and supports selecting a record before activating the player by tap or keyboard. Tested all three tracks with mouse and emulated touch input in Chromium.

### 2026-12-13 · SAI-09 · Instrumental records

Saif (P4) owns the studio. Updated the titles and responsive labels in `src/app/pages/public/home/studio.ts` and `studio-records.css`. The three local files in `public/audio/` are synthesized arrangements of Merry-Go-Round of Life, the Interstellar theme and Fly Me to the Moon. Verified playback, switching and mute in Chromium with mouse and emulated touch.

### 2026-12-13 · SAI-09 · Five local records

Saif (P4) owns the studio. Added synthesized instrumental loops in `public/audio/godfather.mp3` and `public/audio/my-way.mp3`. Updated `src/app/pages/public/home/studio.ts`, `studio.html` and `studio-records.css` for five discs in two rows. The turntable uses only local MP3 files. Verified all five with mouse and emulated touch, including switching tracks, pause and mute. Interstellar and Fly Me to the Moon still use synthesized arrangements pending local replacement recordings.

### 2026-12-13 · SAI-09 · Recorded performances

Saif (P4) owns `src/app/pages/public/home/studio.ts` and the studio audio. Two local MP3s replace the synthesized Interstellar and Fly Me to the Moon loops. Both source pages mark the recordings as public domain. The turntable still loads audio only on selection.

- `public/audio/mountain-king.mp3` uses [In the Hall of the Mountain King](https://commons.wikimedia.org/wiki/File:Musopen_-_In_the_Hall_Of_The_Mountain_King.ogg) by Edvard Grieg, performed by the Czech National Symphony Orchestra for Musopen. The excerpt starts at 1:14 with a short fade-in.
- `public/audio/the-entertainer.mp3` uses [The Entertainer](https://commons.wikimedia.org/wiki/File:The_Entertainer_-_Scott_Joplin.ogg) by Scott Joplin, performed live by IE in September 2007. Both recordings have been loudness-normalized and converted from Ogg to MP3.

### 2026-12-13 · SAI-09 · Restore the requested track list

Restored the previous local arrangements of Interstellar and Fly Me to the Moon in Saif’s studio record list and public/audio. Removed the two substitute compositions from the published assets. The recording upgrade remains outstanding.

### 2026-12-13 · SAI-09 · Studio corner player

Saif (P4) owns `studio.ts`, `studio.html`, `studio-records.css` and `studio-player.ts` in `src/app/pages/public/home/`. The five records now stream YouTube performances through the [IFrame API](https://developers.google.com/youtube/iframe_api_reference). Selecting a record loads a visible 200 × 200 player and requires network access. Stop or leave the studio to destroy it. Interstellar tries 1:05 in Cornfield Chase and restarts from the beginning if seeking stalls. Removed unused synthesized demos from public/audio.

### 2026-12-13 · SAI-09 · Garage lighting and sixth disc

Saif (P4) owns the homepage. In `src/app/pages/public/home/`, `studio.ts`, `studio.html`, `home-showroom.css` and `studio-lighting.css` now provide a wider panorama with foreground string lights, pointer parallax, fixture glow and softer navigation markers. Vertical drag is limited to four degrees each way to keep the wider scene covered. The existing reduced-motion setting disables the additional animations. Added Omar AlAbdallat’s إربد عروس الشمال (RCnyVQVKXwA) as the sixth disc. Verified all six streams, pause, switching and mute on desktop and emulated mobile, full rotation and the production build.

### 2026-12-13 · SAI-09 · Sound & Lighting click handling

Saif (P4) owns the homepage. In `src/app/pages/public/home/`, `studio.html` and `home-showroom.css` extend the Sound & Lighting button over the speaker and its visible label. In `studio.ts` camera dragging starts after movement away from the press point, and pointer focus no longer recenters the room. Verified the speaker, label, touch, slight jitter, intentional drag and keyboard activation with full and reduced motion at 390 and 1280 px. Production build passed.

### 2026-12-13 · SAI-09 · English disc label

In Saif’s `src/app/pages/public/home/studio.ts`, the sixth record now reads “Irbid, Bride of the North” by Omar AlAbdallat. Verified label fit and playback of the same video at 390 and 1280 pixels.
