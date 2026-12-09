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
| Browser run of the rental (E) and booking (F) flows | Ghaith, Abdallah, Lujain | Not executed in this pass, see the test report |
| `firebase-tools` emulator regex limitation | none | Handled by the generated copy |
| Merge `ahmad` into `develop`/`main` so the cart identity fix reaches Saif | Team | Pull request review |

## Redesign v2: structural changes per page

Branch `redesign/airbnb-v2`. "Old structure" is each page's section order before the v2 rebuild, read from its template on 2026-12-09 (Agent B). Each agent fills in the remaining columns as it rebuilds a page. A row that says only "restyled" means the page isn't done.

| Route | Page component | Owner | Old structure | New structure | Sections added/removed | Components used | Done by |
|---|---|---|---|---|---|---|---|
| `/` | `public/home/home` | P4 Saif | marketing hero (headline left, photo collage right, search form, chips) → shop by category → product rows → how Eventory works (3 steps) → venues, services and catering → featured companies → what customers say → "Planning something big?" CTA band | | | | |
| `/about` | `public/about/about` | P4 Saif | intro → our goals → who uses Eventory (customers, companies, providers, admins) → products and services chips → how it works (buying, renting, booking) | | | | |
| `/contact` | `public/contact/contact` | P4 Saif | title → "Get an instant answer" AI chat panel → send-a-message form card → aside: contact details + FAQ | | | | |
| `/companies` | `public/companies-listing/companies-listing` | P6 Amani | title → search/filter toolbar → error state → company card grid → no-results state | | | | |
| `/companies/:id` | `public/company-profile/company-profile` | P6 Amani | error state → breadcrumb → host card (logo, name, contact) → about → products and equipment → services and packages → reviews → gallery → not-found state | | | | |
| `/products` | `marketplace/products-listing/products-listing` | P4 Saif | title → category chip row → filters sheet (button) → error → three-column product grid (rating) → "No exact matches" | | | | |
| `/products/:id` | `marketplace/product-details/product-details` | P4 Saif | not-found / error states → breadcrumb → full-width photo → title → "Offered by" company block → about this item → specifications → rental terms → side card (price, buy/rent) → reviews component → comments component → similar equipment row | title row (name, company or "Eventory partner", availability dot, Save) → photo mosaic (1 large + 4, designed placeholder) → two columns: left = host line → highlights (availability, delivery included, offer + stock, condition) → about → what's included (specs) → rental terms (only if real) → company card → "Reviews and questions" (rating summary + bars, reviews, write-a-review toggle, comments with reply and like); right = sticky reserve card (price, buy/rent switch, daily/weekly rates or quantity stepper, action, "You won't be charged yet", buy breakdown) → similar equipment scroller → mobile sticky bar (price + jump to the card) | Added: mosaic, highlights component, company card, rating summary bars, buy breakdown, buy/rent switch, skeleton loading, mobile sticky bar. Removed: breadcrumb, thumbnail picker, separate "Comments" heading and "No comments yet" line, scroll reveal. Hidden when empty: about, specs, rental terms (also "Test terms" and bare URLs), company card, condition highlight. Skipped (would be new): share, show all photos / full-screen gallery, date range, rent breakdown | UiPhotoMosaic, UiHighlights, UiReserveCard, UiStickyBar, UiRatingSummary, UiListingCard, UiScroller, UiEmptyState, UiIcon; .detail-layout, .detail-rail, .detail-section, .segmented, .qty | Agent B |
| `/products/compare` | `marketplace/compare-products/compare-products` | P4 Saif | title → error / empty ("Nothing to compare yet") → comparison table → "Which offer suits you best?" AI panel (form + AI cards) | | | | |
| `/wishlist` | `marketplace/wishlist/wishlist` | P4 Saif | title → error → "Create your first wishlist" empty state → wishlist cards (name + items) | | | | |
| `/search` | `marketplace/advanced-search/advanced-search` | P4 Saif | title → big search form → AI cards → services/venues/catering results (error, empty) → filters sheet → companies results → products results (error, no exact matches) | | | | |
| `/rentals/details/:productId` | `rentals/rental-details/rental-details` | P2 Ghaith | error / not-found states → breadcrumb → "Rent {product}" title → rental terms → rent-or-buy AI panel → already booked dates → side card (not available, or rental form with dates, quantity, total, currency note) | | | | |
| `/rentals/checkout` | `rentals/rental-checkout/rental-checkout` | P2 Ghaith | error / empty states → "Review your rental" → equipment card → your details → delivery address → event → contract and deposit (cancellation, payment terms, conditions) → side card: cost + currency note | | | | |
| `/rentals/confirmation/:id` | `rentals/rental-confirmation/rental-confirmation` | P2 Ghaith | error / not-found card → single confirmation card (title, status badge, summary, currency note) | | | | |
| `/account/rentals` | `rentals/my-rentals/my-rentals` | P2 Ghaith | title → currency note → current rentals list (status badges) → "No current rentals" → past rentals → "No past rentals yet" | | | | |
| `/account/rentals/:id` | `rentals/rental-order-details/rental-order-details` | P2 Ghaith | error / not-found card → "Rental #id" + status badge → equipment → company → rental period → delivery and return → payment + currency note | | | | |
| `/services` | `services/services-listing` → shared `services/catalog` | P5 Lujain | (shared catalog, listing mode) title → demo notice → category chips → filters sheet → listing grid (photo, title, rating, provider, location) → "No exact matches" | | | | |
| `/services/:id` | `services/service-details` → shared `services/catalog` | P5 Lujain | (shared catalog, detail mode) title, rating, provider, location → photos → overview → booking terms → AI tools → packages from this provider → reviews → side card: price, available dates, book / wishlist → unavailable state | | | | |
| `/services/:id/book` | `services/service-booking` → shared `booking-flow/booking-request` | P3 Abdallah | title → booking details form card → summary side card | | | | |
| `/account/bookings` | `services/my-bookings/my-bookings` | P3 Abdallah | title → error → "No bookings yet" → booking summary cards | | | | |
| `/venues` | `venues/venues-listing` → shared `services/catalog` | P5 Lujain | same as `/services` listing mode, plus capacity and venue filters | | | | |
| `/venues/:id` | `venues/venue-details` → shared `services/catalog` | P5 Lujain | same as `/services/:id`, plus about the venue → event types, services, equipment, amenities ("What this place offers") | | | | |
| `/venues/:id/book` | `venues/venue-booking` → shared `booking-flow/booking-request` | P3 Abdallah | title → booking details form card → summary side card | | | | |
| `/catering` | `catering/catering-listing` → shared `services/catalog` | P5 Lujain | same as `/services` listing mode, with minimum order and price per person | | | | |
| `/catering/:id` | `catering/catering-details` → shared `services/catalog` | P5 Lujain | same as `/services/:id`, plus menu section; side card shows minimum order | | | | |
| `/catering/:id/book` | `catering/catering-booking` → shared `booking-flow/booking-request` | P3 Abdallah | title → booking details form card (with menu legend) → summary side card | | | | |
| `/events/create` | `events/create-event/create-event` | P3 Abdallah | narrow page → title → event form card → event planner AI → unavailable state | | | | |
| `/events` | `events/my-events/my-events` | P3 Abdallah | title → delete confirmation → event cards → event dashboard AI → "No events yet" | | | | |
| `/events/:id` | `events/event-details/event-details` | P3 Abdallah | title → event information → planning tools (2 planners + dashboard) → budget side card → linked bookings → linked orders → linked rentals | | | | |
| `/events/:id/requirements` | `events/event-requirements/event-requirements` | P3 Abdallah | title → event planner AI → checklist card → add/edit item side form → "Find a catalog item" search card → unavailable state | | | | |
| `/cart` | `commerce/shopping-cart/shopping-cart` | P1 Ahmad | title → sign-in / error / empty states → purchases section (line items with quantity form) → rentals section (grouped by date range) → order summary side card + currency note | title + item count + "Continue shopping" → sign-in / error / empty states as empty-state components → two columns: left = Purchases, one bordered block per seller ("Sold by …· Delivery included", line items: photo, name, unit price, stock or issue, line total, Qty + Update, Remove) → Rentals, one block per date range (dates + days, line items with seller, rental estimate + Rental checkout); right = sticky order summary (subtotal with unit count, delivery included, total, currency note, Check out, trust line) → mobile sticky checkout bar (total + Check out) | Added: grouping of purchases by seller, row skeletons, total row, trust line, mobile sticky checkout bar, single-column layout when the cart has only rentals. Removed: separate "Items" row, inline SVG empty icon, per-line seller name on purchases (now in the group header). Skipped (would be new): quantity stepper buttons (the existing form needs Update), checkout steps indicator | UiPhoto, UiEmptyState, UiSkeletonGrid (row), UiStickyBar, UiIcon, app-currency-note | Agent B |
| `/checkout` | `commerce/checkout/checkout` | P1 Ahmad | breadcrumb → title → sign-in / error / empty states → customer information → delivery address → order summary side card (per seller) + currency note | | | | |
| `/payment` | `commerce/payment/payment` | P1 Ahmad | step nav → title → Stripe Sandbox panel → sandbox total / mock checkout form → order summary side card (per seller) + currency note → "Checkout is required" state | | | | |
| `/orders/confirmation/:id` | `commerce/order-confirmation/order-confirmation` | P1 Ahmad | confirmation title → "Review your cart" → per-order cards (status badge, purchase items) → aside panel → six error / not-found / sign-in states | | | | |
| `/account/orders` | `commerce/my-orders/my-orders` | P1 Ahmad | title → sign-in / error states → filters → order cards (status badge) → "No matching orders" → pagination | | | | |
| `/account/orders/:id` | `commerce/order-details/order-details` | P1 Ahmad | "Order #id" + status badge → cancelled notice / order progress → purchased items → delivery and payment → order summary aside → six error / not-found states | | | | |
| `/login` | `auth/login/login` | P3 Abdallah | (auth layout) title → session actions (device unlock, continue, passkeys) → email/password form → forgot password → passkey and Google buttons | | | | |
| `/register` | `auth/register/register` | P3 Abdallah | (auth layout) title + "step x of y" → account type step → details steps → company step → "an admin will review" thank-you state | | | | |
| `/account/profile` | `account/my-profile/my-profile` | P6 Amani | narrow page → title → "Finish setting up" empty state → contact details form card → password card → account activity links | | | | |
| `/account/addresses` | `account/my-addresses/my-addresses` | P6 Amani | narrow page → title → no-profile state → address cards → "No saved addresses" → add/edit sheet → delete sheet | | | | |
| `/account/reviews` | `account/my-reviews/my-reviews` | P6 Amani | narrow page → title → review list → "No reviews yet" → delete sheet | | | | |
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
| `/admin/dashboard` | `admin/admin-dashboard-home/admin-dashboard-home` | P7 Ruaa | title → platform statistics tiles → multi-event overview AI card → recent activity → quick links | | | | |
| `/admin/users` | `admin/admin-manage-users/admin-manage-users` | P7 Ruaa | title → "Plan an event team" AI card → Firebase status notice → user statistics → users card (filters, table, empty states) → detail sheet → action sheet | | | | |
| `/admin/companies` | `admin/admin-manage-companies/admin-manage-companies` | P7 Ruaa | title → dependency notice → company statistics → pending applications → companies and providers table → detail sheet → action sheet | | | | |
| `/admin/products` | `admin/admin-manage-products/admin-manage-products` | P7 Ruaa | title → dependency notice → product statistics → products table → detail / edit / remove sheets | | | | |
| `/admin/services-venues` | `admin/admin-manage-services-venues/admin-manage-services-venues` | P7 Ruaa | title → catalog overview tiles → listings table → detail sheet | | | | |
| `/admin/categories` | `admin/admin-manage-categories/admin-manage-categories` | P7 Ruaa | title → summary card → add form card → categories table (empty states) → edit sheet → delete sheet | | | | |
| `/admin/orders-rentals` | `admin/admin-manage-orders-rentals/admin-manage-orders-rentals` | P7 Ruaa | title → transaction overview tiles → transactions card (filters, orders table, rentals table, pagination) → two detail sheets | | | | |
| `/admin/bookings` | `admin/admin-manage-bookings/admin-manage-bookings` | P7 Ruaa | title → booking overview tiles → all bookings table → detail sheet | | | | |
| `/admin/reports` | `admin/admin-reports-analytics/admin-reports-analytics` | P7 Ruaa | title → period card → "Review a completed event" AI card → marketplace overview tiles → dated records by month table → purchase sales and payments | | | | |

Routes outside the 59 that phase 2 also covers: `/company/delivery-partner`; the delivery dashboard (`/delivery/dashboard`, `requests`, `partners`, `deliveries`, `earnings`); the AI pages from `pages/ai/ai-a.routes.ts` and `ai-b.routes.ts` (`/ai` hub and its tools, `/rfqs`, `/contracts`, `/equipment`, the company AI tools and `/provider/ai/package-builder`).

| Route | Page component | Owner | Old structure | New structure | Sections added/removed | Components used | Done by |
|---|---|---|---|---|---|---|---|
| `/company/delivery-partner` | `company/company-delivery-partner/company-delivery-partner` | P1 Ahmad | title → current partner card (inline end confirmation) → providers list card | UiPageHeader + Refresh → current partner card with avatar → provider card grid (avatar, location, Send request) → end-partnership confirmation in UiSheet | Inline end confirmation moved into a sheet; now has its own CSS file instead of `delivery.css` | UiPageHeader, UiSheet, UiEmptyState, UiSkeletonGrid, UiIcon | Agent B |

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
