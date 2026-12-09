# Data contracts (as implemented, 2026-12-09)

`AGENTS.md` is the source of truth; this page describes how the code implements it after the integration pass. Field lists per resource: [`mockapi-resources.md`](mockapi-resources.md).

## Canonical sources and services

| Data | Source | Owner | Angular service (use only this one) |
|---|---|---|---|
| Sign-in, account type and status | Firebase `eventory-jo` (Auth + RTDB `users/{uid}`, `admins/{uid}`) | Abdallah | `AuthService` (`readAccount`, `sessionAccess`, `listAccounts`, `updateAccountStatus`, `register`), guards in `guards/account-access.ts` |
| Profiles and addresses | Auth API `/auth/users` | Abdallah (pages: Amani) | `UsersApi` (`findByFirebaseUid`, `create`, `update`); `CustomerProfilesApi` for checkout reads |
| Company listings | Companies API `/companies` | Amani | `CompaniesApi` (`getCompanies`, `getCompanyById`, `addCompany`, `updateCompany`, `setVisibility`); signed-in company: `CurrentCompany` |
| Categories | Administration API `/categories` | Ruaa | `CategoryService`; read-mostly consumers use `MarketplaceDirectory.categories$` / `freshCategories$` |
| Products, reviews | Products API | Saif | `ProductsApi`, `ReviewsApi` |
| Wishlists, comments | Engagement API | Saif | `WishlistsApi`, `CommentsApi` |
| Services, packages, venues, catering | Services / Venues & Catering APIs | Lujain | `ServicesApi`, `PackagesApi`, `VenuesApi`, `CateringApi` (`CatalogResource`) |
| Carts, orders | Commerce API | Ahmad | `CartsApi`, `OrdersApi`, `InventoryApi`; reporting rules in `commerce-reporting.ts` |
| Rentals | Rental API | Ghaith | `RentalsApi` |
| Bookings, events | `/auth/booking-events` | Abdallah | `BookingsApi`, `EventsApi` |
| Payments | Stripe Sandbox (server) | Ahmad | `server/stripe/*`, Angular `stripe-api.ts` |

Every base URL is in `src/environments/environment.ts`. No component hard-codes a MockAPI URL.

## ID relationships

```
Firebase uid ──► RTDB users/{uid}           (account type, status)
            ├──► users.firebaseUid           (one profile per uid; UsersApi rejects duplicates)
            ├──► companies.userId            (one listing per owner; CurrentCompany refuses duplicates)
            └──► orders/carts/rentals/bookings.customerId, reviews.customerId
companies.id ──► products/services/packages/venues/catering.companyId, rentals.companyId,
                 orders.items[].companyId, bookings.providerId
categories.id ─► products.categoryId (type product), services.categoryId (type service)
```

Filters always re-check the exact ID after a MockAPI query because MockAPI filters match substrings.

## Category taxonomy

| Type | Records (IDs) | Source |
|---|---|---|
| `product` | 33 Furniture & Venue Setup, 34 Sound & Lighting, 35 Screens & Display, 36 Stages/Platforms/Exhibition, 37 Decoration & Styling, 38 Photography & Documentation, 39 Other | Brief section 4 (seven equipment groups) |
| `service` | 40 Event Planning & Coordination, 41 Photography & Videography, 42 Decoration & Styling, 43 Sound & Lighting, 44 Music & Entertainment, 45 Floral Design, 46 Invitations & Stationery, 47 Makeup & Beauty, 48 Transportation, 49 Staffing & Security, 50 Other Services | P7 taxonomy (AGENTS.md, 2026-12-09); covers the brief's planning, decoration, media, technical and transport groups. Venue and catering groups are their own resources. |

`node scripts/seed-categories.mjs` checks this list (type + normalized name). Dry run on 2026-12-09: all 18 present, nothing to create.

## Statuses

| Entity | Values | Notes |
|---|---|---|
| Account (RTDB) | `active`, `pending`, `suspended` | Customers start active; companies and providers start pending. Only admins change it. |
| Listing visibility (`companies.status`) | `visible`, `hidden` | Starts hidden. Admin approval publishes the listing. Suspension and rejection hide it. Admins can show an active account's listing from page 53. |
| Orders | `pending → confirmed → shipped → delivered`, `pending/confirmed → cancelled` | Payment status (`payment.status` for Stripe) is separate from fulfillment. |
| Rentals | `pending`, `approved`, `rejected`, `delivered`, `returned`, `returnedEarly`, `cancelled` | Proposed. |
| Bookings | `pending`, `approved`, `rejected`, `completed`, `cancelled` | Proposed. |

## Mutation, refresh and deletion rules

- **Writes:** `PUT` (merges the fields sent), `POST`, `DELETE`. `PATCH` is blocked by MockAPI CORS.
- **Read before write:** account status (admin pages), profile addresses, company visibility, order status (AHM-09) all re-read the current record first and refuse when it changed.
- **Refresh:** each page re-fetches when it opens. `MarketplaceDirectory` caches companies and categories for 30 s; admin category changes call `refresh()`; product and service forms use `freshCategories$`. There is no push between devices.
- **Empty vs failed:** pages show separate states for a failed request, an empty response, a missing profile or listing, and restricted access. A failed request is never shown as an empty list.
- **Safe deletion:** categories only when no product or service uses them; products only without open orders or any rentals (otherwise mark unavailable); services, venues, catering and packages only without bookings. A failed usage check blocks the deletion. MockAPI can't make the check and the delete atomic.

## Registration recovery

Registration writes Firebase Auth → RTDB `users/{uid}` → MockAPI profile → (business accounts) hidden company listing. If a later step fails:

- signing up again with the same email and password finishes the missing steps without duplicates (`AuthService.register`);
- My Profile (38) offers to create a missing profile, and Company Profile Management (50) a missing listing;
- Manage Users shows "No profile yet", and Manage Companies lists accounts without a listing.

## Firebase

Live project `eventory-jo` only (`firebase/web-config.json`). `database.rules.json` equals the live rules, including the admin-only `users` collection read used by `listAccounts()`. The Stripe server verifies the Firebase ID token with the live project (`identitytoolkit` lookup with the public API key) and reads the account from the live RTDB, so Stripe checks run only against `eventory-jo`, never the emulator.

## Known MockAPI limitations

No authentication or per-user security; no transactions or unique constraints (duplicate checks are read-then-write); substring filters; occasional 404 for empty filtered lists (treated as empty by the services); no server push.
