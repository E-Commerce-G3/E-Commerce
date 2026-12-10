# Data integrity report

Read-only audit of the nine MockAPI projects (sixteen resources), 2026-12-09. **No shared record was changed.** Re-run with `node scripts/audit-data.mjs` (add `--json <file>` for a snapshot backup).

## Summary

- All 16 resources answered with HTTP 200. Firebase RTDB accounts are admin-only and were checked through Manage Users in the browser tests, not by this script.
- The 28 errors are all in test or demo fixtures, and none is in production-like data: `TEST …` products 1–6 and rentals 1–7 point to `test-company-*` and `test-category-*` IDs, Lujain's four demo listings use the `eventory-demo-provider` company ID and service category `demo-event-planning`, order 1 has no items and a zero total, and booking 2 points to demo IDs. The app already handles each of them safely. Order 1 is skipped by the Commerce reader, records with an unknown company show on no company page, and missing categories show as "Uncategorized".
- The 18 categories match the approved taxonomy exactly, with no duplicates. The seed dry run creates nothing.
- Users and companies: no profile or listing is duplicated by UID. Companies 1–5 belong to `firebase-demo-*` owners without Firebase accounts, so they are display-only demo listings.
- Not detected by the script, but found by review: the AHM-DEMO products all use category 33 (Furniture & Venue Setup), including lighting, projectors, speakers and decorations.

## Proposed remediation (dry run, needs each owner's approval and a backup)

| # | Owner | Records | Proposed change | Why |
|---|---|---|---|---|
| 1 | Saif | products 1–6 (`TEST …`) | Delete, or move to a real test company and categories | Invalid company and category IDs; no orders reference them. Rentals 1–7 reference products 1, 3 and 4, so do this together with item 2. |
| 2 | Ghaith | rentals 1–7 | Delete after item 1, or relink to real test companies | `sample-customer-uid-*` customers and `test-company-*` companies |
| 3 | Lujain | services 1, packages 1, venues 1, catering 1 | Set `companyId` to a real provider company (for example a demo provider created through registration) and service 1 `categoryId` to `40` (Event Planning & Coordination) | They can't be managed by any provider while `companyId` is the local demo ID |
| 4 | Ahmad | order 1, cart 1 (`customer-123`) | Delete (isolated early API test records) | No items, zero total, no matching customer |
| 5 | Abdallah | booking-events 1–2 | Clear placeholder fields on event 1. Point booking 2 to a real venue and provider, or delete it | Placeholder values such as `status 1` and demo IDs |
| 6 | Saif + Ahmad | AHM-DEMO products 8 → 34, 9 → 35, 10 → 39, 12 → 34, 13 → 37, 14 → 34 | Update `categoryId` only | Lighting, projectors, tents, speakers, decorations and sound systems are filed under Furniture |
| 7 | Amani | companies 1–5 | Keep as labelled demo listings, or delete | Their owners have no Firebase account or profile |

Apply nothing automatically. Historical orders keep their snapshots (names, prices, addresses), so cleaning products never changes past orders.

---

## Full audit output

Run: 2026-12-09T08:54:43.262Z · read-only · no records were changed.

### Resources

| Resource | Owner | Records |
|---|---|---:|
| carts | Ahmad | 5 |
| orders | Ahmad | 15 |
| rentals | Ghaith | 13 |
| users | Abdallah | 11 |
| booking-events | Abdallah | 2 |
| products | Saif | 14 |
| reviews | Saif | 0 |
| wishlists | Saif | 2 |
| comments | Saif | 0 |
| services | Lujain | 1 |
| packages | Lujain | 1 |
| venues | Lujain | 1 |
| catering | Lujain | 1 |
| companies | Amani | 10 |
| categories | Ruaa | 18 |
| contactMessages | Ruaa | 0 |

### Errors (28)

| Resource | Owner | ID | Issue | Proposed remediation (dry run) |
|---|---|---|---|---|
| products | Saif | 1 | categoryId "test-category-1" is not a category id. | Owner picks a product category; no automatic fallback. |
| products | Saif | 1 | companyId "test-company-1" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| products | Saif | 2 | categoryId "test-category-1" is not a category id. | Owner picks a product category; no automatic fallback. |
| products | Saif | 2 | companyId "test-company-1" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| products | Saif | 3 | categoryId "test-category-2" is not a category id. | Owner picks a product category; no automatic fallback. |
| products | Saif | 3 | companyId "test-company-1" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| products | Saif | 4 | categoryId "test-category-2" is not a category id. | Owner picks a product category; no automatic fallback. |
| products | Saif | 4 | companyId "test-company-2" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| products | Saif | 5 | categoryId "test-category-3" is not a category id. | Owner picks a product category; no automatic fallback. |
| products | Saif | 5 | companyId "test-company-2" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| products | Saif | 6 | categoryId "test-category-3" is not a category id. | Owner picks a product category; no automatic fallback. |
| products | Saif | 6 | companyId "test-company-2" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| services | Lujain | 1 | categoryId "demo-event-planning" is not a category id. | Owner picks a service category; no automatic fallback. |
| services | Lujain | 1 | companyId "eventory-demo-provider" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| packages | Lujain | 1 | companyId "eventory-demo-provider" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| venues | Lujain | 1 | companyId "eventory-demo-provider" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| catering | Lujain | 1 | companyId "eventory-demo-provider" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| orders | Ahmad | 1 | Order has no items. | Cancel through status if it is live; it cannot be fulfilled. |
| orders | Ahmad | 1 | totalPrice 0 is not positive. | Review; checkout never writes a zero total. |
| rentals | Ghaith | 1 | companyId "test-company-1" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| rentals | Ghaith | 2 | companyId "test-company-1" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| rentals | Ghaith | 3 | companyId "test-company-2" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| rentals | Ghaith | 4 | companyId "test-company-1" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| rentals | Ghaith | 5 | companyId "test-company-1" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| rentals | Ghaith | 6 | companyId "test-company-1" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| rentals | Ghaith | 7 | companyId "test-company-1" is not a companies id. | Owner links the listing to its company record; never an arbitrary company. |
| booking-events | Abdallah | 2 | itemId "demo-abd07-venue" is not a venue id. | Historical record: keep; owner reviews. |
| booking-events | Abdallah | 2 | providerId "demo-abd07-provider" is not a companies id. | Owner reviews; no provider can manage it. |

### Warnings (16)

| Resource | Owner | ID | Issue | Proposed remediation (dry run) |
|---|---|---|---|---|
| companies | Amani | 1 | Owner firebase-demo-cedar-001 has no Auth API profile. | Owner signs up again with the same email to finish the profile, or mark as demo. |
| companies | Amani | 2 | Owner firebase-demo-olive-002 has no Auth API profile. | Owner signs up again with the same email to finish the profile, or mark as demo. |
| companies | Amani | 3 | Owner firebase-demo-lantern-003 has no Auth API profile. | Owner signs up again with the same email to finish the profile, or mark as demo. |
| companies | Amani | 4 | Owner firebase-demo-mosaic-004 has no Auth API profile. | Owner signs up again with the same email to finish the profile, or mark as demo. |
| companies | Amani | 5 | Owner firebase-demo-juniper-005 has no Auth API profile. | Owner signs up again with the same email to finish the profile, or mark as demo. |
| orders | Ahmad | 1 | customerId "customer-123" has no Auth API profile. | Historical record: keep. Mark as test data if it is one. |
| carts | Ahmad | 1 | customerId "customer-123" has no Auth API profile. | Delete after owner review (carts hold no history). |
| rentals | Ghaith | 1 | customerId "sample-customer-uid-1" has no Auth API profile. | Historical record: keep; mark as test data if it is one. |
| rentals | Ghaith | 2 | customerId "sample-customer-uid-1" has no Auth API profile. | Historical record: keep; mark as test data if it is one. |
| rentals | Ghaith | 3 | customerId "sample-customer-uid-1" has no Auth API profile. | Historical record: keep; mark as test data if it is one. |
| rentals | Ghaith | 4 | customerId "sample-customer-uid-2" has no Auth API profile. | Historical record: keep; mark as test data if it is one. |
| rentals | Ghaith | 5 | customerId "sample-customer-uid-1" has no Auth API profile. | Historical record: keep; mark as test data if it is one. |
| rentals | Ghaith | 6 | customerId "sample-customer-uid-1" has no Auth API profile. | Historical record: keep; mark as test data if it is one. |
| rentals | Ghaith | 7 | customerId "sample-customer-uid-2" has no Auth API profile. | Historical record: keep; mark as test data if it is one. |
| booking-events | Abdallah | 1 | customerId "demo-abd07-customer" has no Auth API profile. | Keep as demo data or remove after owner review. |
| booking-events | Abdallah | 2 | customerId "demo-abd07-customer" has no Auth API profile. | Keep as demo data or remove after owner review. |

### Information (47)

| Resource | Owner | ID | Issue | Proposed remediation (dry run) |
|---|---|---|---|---|
| companies | Amani | 1 | Demo/test listing "Cedar & Sage Events". | Keep for the demo dataset; exclude from production data. |
| companies | Amani | 2 | Demo/test listing "Olive Grove Studio". | Keep for the demo dataset; exclude from production data. |
| companies | Amani | 3 | Demo/test listing "Lantern Table Co.". | Keep for the demo dataset; exclude from production data. |
| companies | Amani | 4 | Demo/test listing "Mosaic Moments". | Keep for the demo dataset; exclude from production data. |
| companies | Amani | 5 | Demo/test listing "Juniper Sound & Light". | Keep for the demo dataset; exclude from production data. |
| companies | Amani | 6 | Demo/test listing "Company A AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| companies | Amani | 7 | Demo/test listing "Company B AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| companies | Amani | 8 | Demo/test listing "Pending Company AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| companies | Amani | 9 | Demo/test listing "Suspended Company AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 1 | Demo/test product "TEST Chair". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 2 | Demo/test product "TEST Table". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 3 | Demo/test product "TEST Speaker". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 4 | Demo/test product "TEST Projector". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 5 | Demo/test product "TEST Balloons". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 6 | Demo/test product "TEST Tent". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 7 | Demo/test product "Conference Chairs · AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 8 | Demo/test product "LED Lighting Equipment · AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 9 | Demo/test product "Projectors · AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 10 | Demo/test product "Event Tents · AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 11 | Demo/test product "Event Tables · AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 12 | Demo/test product "Professional Speakers · AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 13 | Demo/test product "Wedding Decorations · AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| products | Saif | 14 | Demo/test product "Portable Sound Systems · AHM-DEMO-c2b37752". | Keep for the demo dataset; exclude from production data. |
| services | Lujain | 1 | Uses the local demo provider id. | Keep as demo data or assign to a real provider company by the owner. |
| packages | Lujain | 1 | Uses the local demo provider id. | Keep as demo data or assign to a real provider company by the owner. |
| venues | Lujain | 1 | Uses the local demo provider id. | Keep as demo data or assign to a real provider company by the owner. |
| catering | Lujain | 1 | Uses the local demo provider id. | Keep as demo data or assign to a real provider company by the owner. |
| orders | Ahmad | 2 | Demo/test order. | Keep for the demo dataset. |
| orders | Ahmad | 3 | Demo/test order. | Keep for the demo dataset. |
| orders | Ahmad | 4 | Demo/test order. | Keep for the demo dataset. |
| orders | Ahmad | 5 | Demo/test order. | Keep for the demo dataset. |
| orders | Ahmad | 6 | Demo/test order. | Keep for the demo dataset. |
| orders | Ahmad | 7 | Demo/test order. | Keep for the demo dataset. |
| orders | Ahmad | 8 | Demo/test order. | Keep for the demo dataset. |
| orders | Ahmad | 9 | Demo/test order. | Keep for the demo dataset. |
| orders | Ahmad | 10 | Demo/test order. | Keep for the demo dataset. |
| orders | Ahmad | 11 | Demo/test order. | Keep for the demo dataset. |
| orders | Ahmad | 12 | Demo/test order. | Keep for the demo dataset. |
| orders | Ahmad | 13 | Demo/test order. | Keep for the demo dataset. |
| rentals | Ghaith | 1 | Demo/test rental. | Keep for the demo dataset. |
| rentals | Ghaith | 2 | Demo/test rental. | Keep for the demo dataset. |
| rentals | Ghaith | 3 | Demo/test rental. | Keep for the demo dataset. |
| rentals | Ghaith | 4 | Demo/test rental. | Keep for the demo dataset. |
| rentals | Ghaith | 5 | Demo/test rental. | Keep for the demo dataset. |
| rentals | Ghaith | 6 | Demo/test rental. | Keep for the demo dataset. |
| rentals | Ghaith | 7 | Demo/test rental. | Keep for the demo dataset. |
| booking-events | Abdallah | 1 | Event carries MockAPI placeholder booking fields (e.g. status "status 1"). | Owner clears the booking-only fields on events. |
