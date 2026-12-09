# Integration report (stabilization phase)

Branch `ahmad`, 2026-12-09. Coordinator: Ahmad (P1), working in [Integration Mode](../AGENTS.md#integration-mode-stabilization-phase-coordinator-ahmad-p1). Related: [data contracts](data-contracts.md), [data integrity report](data-integrity-report.md), [integration test report](integration-test-report.md).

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

Known limits: MockAPI has no transactions, so two companies' simultaneous requests can't conflict, but a company and its provider writing the same record at once can (each write re-reads first and reports a change). Existing service providers have no `categoryId`, so they stay general providers until they re-register or an owner sets it. Delivery providers see deliveries read-only; the selling company still changes order and rental statuses. The AI package builder still lives under `/company`.

## Remaining items and owners

| Item | Owner | Dependency |
|---|---|---|
| Team confirmation of the visibility policy (admin-only show and hide) and the reporting definitions | Team (Amani, Ruaa, Ahmad) | Shared-contracts item 13 |
| Clean or relabel the test fixtures listed in the [data integrity report](data-integrity-report.md) | Saif, Lujain, Ghaith, Abdallah, Ahmad | Owner approval and a backup |
| Browser run of the rental (E) and booking (F) flows | Ghaith, Abdallah, Lujain | Not executed in this pass, see the test report |
| `firebase-tools` emulator regex limitation | none | Handled by the generated copy |
| Merge `ahmad` into `develop`/`main` so the cart identity fix reaches Saif | Team | Pull request review |
