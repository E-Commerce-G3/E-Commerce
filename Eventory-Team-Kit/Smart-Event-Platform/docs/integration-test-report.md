# Integration test report

Branch `ahmad`, 2026-12-09. Only results that were actually observed are listed. Not run means not run.

## Summary

| Check | Command or method | Result |
|---|---|---|
| Angular build and TypeScript | `npm run build` | Pass. Two warnings, both pre-existing: CSS budget of `public-layout.css` and `dashboard-layout.css` (Ghaith's layouts). |
| Stripe and Node tests | `node --test server/stripe/checkout.test.mts` | 5/5 pass |
| RTDB rules | `node firebase/prepare-emulator-rules.mjs`, then `firebase emulators:exec … "node rules.test.mjs"` (see the file header) | 23/23 pass against the live-equivalent rules |
| Browser end-to-end | Playwright (Edge, headless), Firebase Emulator accounts, tagged MockAPI fixtures | 35/35 pass. All fixtures deleted afterwards. No leftovers found in a follow-up scan. |
| Desktop and mobile | Screenshots at 1366 px and 390 px. No horizontal page overflow on `/admin/users`, `/admin/companies`, `/admin/dashboard` or `/admin/reports`. | Pass |
| Data audit | `node scripts/audit-data.mjs` | 16/16 resources reachable. Findings in the [data integrity report](data-integrity-report.md). |
| Category seed | `node scripts/seed-categories.mjs` | Dry run: 18/18 present, 0 to create |
| Secret exposure | `git diff` review. `.env.local`, `server/.env*` and `tmp/` are ignored. No keys in the changed files. | Pass |

## Environment

- **Application:** `ng serve` on port 4330, which always uses the live `eventory-jo` configuration from `firebase/web-config.json`.
- **Emulator bridge (test only):** a local proxy on port 4331 rewrote the served Firebase initialisation to use the Auth and RTDB emulators (project `demo-eventory-itg`, ports 9291/9292). The application source has no emulator code. The bridge and the Playwright script live outside the repository, in the session scratchpad.
- **Accounts:** created in the emulator for each run (`itg…@example.test`). The admin marker was set with the emulator owner token. Live Firebase users and data weren't touched.
- **MockAPI:** the shared projects, with records tagged by the run ID, tracked and deleted at the end. The manual AHM-DEMO dataset wasn't modified.

## Browser flows (35 checks)

| ID | Flow step | Result |
|---|---|---|
| A1 | Customer registers: RTDB `active` and MockAPI profile linked by `firebaseUid` | Pass |
| A2 | Customer logs in | Pass |
| A3 | Admin Dashboard shows a numeric user count and purchase sales in JOD | Pass |
| A4 | Manage Users: Suspend, confirm, RTDB `suspended` | Pass |
| A5 | Suspended customer login rejected with a "suspended" message | Pass |
| A6 | Details dialog shows the linked profile. Reactivate. | Pass |
| A7 | Reactivated customer logs in | Pass |
| P1 | My Profile loads the profile by UID and saves the phone to MockAPI | Pass |
| P2 | My Addresses adds an address to `users.addresses` and keeps the other profile fields | Pass |
| B1 | Company registers: RTDB `pending`, exactly one `hidden` listing | Pass |
| B2 | Pending company login blocked | Pass |
| B3 | Manage Companies: Approve account in the review queue. RTDB `active`, visibility still `hidden`. | Pass |
| B4 | Show listing: visibility `visible`, account still `active` | Pass |
| B5 | Company logs in, edits its profile on page 50, and the save reaches MockAPI. Owner and visibility unchanged. | Pass |
| B6 | Company appears on the public `/companies` | Pass |
| C1 | Admin creates a product category | Pass |
| C2 | Product form offers it (and no service categories). Product saved with the category ID and the company ID. | Pass |
| C3 | Product on `/products`. The filter lists the category and no service categories. | Pass |
| C4 | Product on admin Manage Products | Pass |
| C5 | Category rename shown on the public listing | Pass |
| C6 | Deleting the referenced product category is refused and names 1 product | Pass |
| C7 | Admin creates a service category | Pass |
| C8 | Services form selector stores the category ID and company ID | Pass |
| C9 | Service on `/services` with the category name. Found by Advanced Search (Services tab). | Pass |
| C10 | Deleting the referenced service category is refused | Pass |
| D0 | **Saif's report:** Buy → cart saved under the Firebase UID → `/cart` lists it, also after a direct reload, with no login redirect | Pass |
| D1 | Checkout with the address saved on page 39, mock card: one pending order, 12 + 3 delivery = 15 JOD, saved address copied | Pass |
| D2 | Order in My Orders | Pass |
| D3 | Company confirms in Manage Orders. API status `confirmed` (polled). | Pass |
| D4 | Inventory: baseline 20, available 19, product `quantity` unchanged | Pass |
| D5 | Admin Orders & Rentals finds the order. Reports show purchase sales and the payment summary. | Pass |
| D6 | Company Dashboard sales 15 JOD. Financial Reports total 15. | Pass |
| D7 | My Reviews lists the customer's review by UID | Pass |
| R1 | Admin pages at 390 px without horizontal overflow | Pass |
| X1 | After removing the listings, both unused categories delete successfully | Pass |

Test defects fixed along the way: a race with categories loading, and a `waitForFunction` with an async predicate that never really waited. One real defect was found and fixed: `PATCH` blocked by CORS.

## Follow-up checks (same day)

| Check | Result |
|---|---|
| Wishlist: a customer adds 2 products on Product Details (`POST /wishlists` 201), and `/wishlist` shows both cards | Pass. No code change needed. The 404s on the "is it saved?" lookup are MockAPI's empty-filter response and are handled. |
| Venue booking (`/venues/1/book`): the date list equals the venue's upcoming dates. Booking created `pending` at the venue price, listed in My Bookings, then deleted | 3/3 pass |
| Unit tests (`npm test`, Vitest through `ng test`): Login, Register and auth helpers | 20/20 pass |
| Login and Register in the browser (emulator): customer registers in 2 steps and is signed in; company in 3 steps (phone required, listing stores city, description and logo, admin review screen); field errors; wrong password gives a friendly message; forgot password; pending login blocked; new Google user finishes registration through the emulator popup; light and dark mode at 360 px without overflow; no console errors apart from the expected Firebase 400 for the deliberately wrong password | 7/7 pass |
| My Profile password change: a mismatched confirmation is rejected, a wrong current password is rejected, the correct one changes it, the old password then fails, the new password logs in, and there's no overflow at 390 px | 6/6 pass (Firebase Emulator account) |

## Not executed in this pass

| Area | Why | Owner |
|---|---|---|
| E. Rental flow (rental checkout → approval → inventory allocation → return) | Not changed in this pass; not run in the browser. Inventory allocation logic is unchanged and was covered by the AHM-08/09 suites earlier. | Ghaith, Ahmad |
| F. Booking flow (request → provider approval → My Bookings → admin) | Not run in the browser. Only the listing-deletion guard was added. | Abdallah, Lujain |
| Stripe hosted checkout in a browser | The Stripe server verifies Firebase tokens against the live project, so an emulator account can't pay. Server tests pass (5/5). Manual steps: [Stripe Sandbox](stripe-sandbox.md). | Ahmad |
| AI features (H) | No AI code changed. The build compiles every AI route. No AI server run. | — |
| Live Firebase admin flows | Need a real admin login on `eventory-jo` (manual steps below). | Ruaa |

## 59-route audit

No route uses `PagePlaceholder`. A sweep of every page template for placeholder or "not available yet" text found only input `placeholder` attributes after this pass. The six disconnected P6 pages (38, 39, 40, 41, 49, 50) and the Advanced Search services tab are now connected.

## Manual verification on the live project

Run `npm start`, open http://localhost:4200, and sign in with an account in `admins/` (Firebase console).

1. `/admin/users`: real accounts with counts. Suspend a test customer, then log in as that customer in a private window. Expect "Your account is suspended". Reactivate, and login succeeds.
2. `/admin/companies`: pending companies appear in the review queue, including any without a listing. Approve, then Show listing. The company appears on `/companies`.
3. Log in as that company: `/company/profile` shows the form. Save, and the change appears on `/companies/<id>`. `/company/dashboard` and `/company/reports` show only this company's figures.
4. As a customer: `/account/profile` shows your MockAPI profile. Add an address at `/account/addresses`, then Buy a product. `/cart` lists it, and Checkout offers the saved address.
5. `/admin/categories`: create a category. It appears in the company product or service form (reopen the form). Deleting a category in use is refused.
