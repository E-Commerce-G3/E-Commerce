# AI and advanced features: status (brief section 8)

Decided by Ghaith (P2), 2026-12-09: build all 31 items in brief section 8. Two agents build them on separate branches: Agent A (`ai-assistant`) and Agent B (`ai-features-b`).

**Each agent edits only its own rows.** Statuses: `TODO`, `IN_PROGRESS`, `BLOCKED`, `REVIEW`. Agents never set `DONE`.

## How it fits together

| Piece | Where | Owner |
|---|---|---|
| AI server: model calls, retries, MockAPI readers, shared tools | `server/core/` | Agent A (tell Agent B before changing) |
| One file per feature endpoint, `POST /api/ai/<name>` | `server/features/a-*.ts` and `server/features/b-*.ts` | Agent A and Agent B respectively |
| The NVIDIA key | `server/.env.local` (git-ignored, never committed) | — |
| Angular service | `src/app/services/ai-api.ts` (shared), `ai-api.a.ts`, `ai-api.b.ts` | shared, then A, then B |
| Routes | `src/app/pages/ai/ai-a.routes.ts`, `ai-b.routes.ts`, plugged into `app.routes.ts` once | A, B |
| Pages | `src/app/pages/ai/a/`, `src/app/pages/ai/b/` | A, B |
| Shared UI: chat panel, result cards, card actions, floating button | `src/app/shared/ai/` | Agent A |
| AI hub listing every page | `/ai` | Agent A |

**Run it:** `npm run dev` starts the AI server (port 3100) and `ng serve` together. `/api/ai/*` is proxied to the server (`proxy.conf.mjs`, port from `AI_SERVER_PORT`, default 3100). `npm run build` checks the Angular app.

**Models** (NVIDIA, tested 2026-12-09):
- Agents: `nvidia/nemotron-3-ultra-550b-a55b`, with `stepfun-ai/step-5-preview` as backup.
- Images: `nvidia/nemotron-3.5-super-vl-120b-a12b`.
- Quick single calls: `nvidia/nemotron-3.5-lightning-30b-a3b`.

## Status

| # | Feature | Owner | Status | Lives on | Notes |
|---:|---|---|---|---|---|
| 1 | AI Event Designer | A | REVIEW | `/ai/plan/design` | Tested in the browser 2026-12-09 (rustic garden wedding, 50 guests → zones and 5 real items with buttons). Event details plus optional venue photo (vision model) → zones, lighting, sound, decor, real catalog items with rent/cart buttons. Photo path tested by curl only |
| 2 | AI Room Scanner | A | REVIEW | `/ai/room-scanner` | Taken over from B on 2026-12-09 (B notified). Photo → vision model estimates size, features and constraints; capacity per seating style is computed on the server from the area (customer measurements win); equipment matched to in-stock catalog products with rent/add-to-cart cards. Browser-tested 2026-12-09 with a real banquet-hall photo (the demo company's cover image): 18 × 15 m, 150 guests fit as banquet (154), 15 round tables of 10, catalog cards; empty form shows all field errors; photo preview shows |
| 3 | AI Equipment Recommendation | A | REVIEW | `/ai/shopping-assistant`, floating "Ask Eventory AI" button | Same agent as 6. Event description → equipment list → real catalog search |
| 4 | AI Smart Offer Comparison | A | REVIEW | `/ai/compare` | Tested in the browser 2026-12-09: rent 40 chairs, ranked offers with reasons, stock for every day, rent and cart buttons. Test data has one company per item, so rankings are short |
| 5 | AI Budget Planner | A | REVIEW | `/ai/plan/budget` | Allocation normalised to the budget, over-budget flag, real items per category. Tested by curl 2026-12-09; browser-tested 2026-12-09 (plan, catalog cards with rent and add-to-cart buttons) |
| 6 | AI Shopping Assistant | A | REVIEW | `/ai/shopping-assistant`, floating "Ask Eventory AI" button | Tested in the browser 2026-12-09 against live MockAPI. Cards: View product, rent the chosen dates (Rental Checkout), Add to cart (Ahmad's CartsApi) |
| 7 | AI Rental Advisor | A | REVIEW | `/ai/rent-or-buy?productId=<id>` | Exact math with Ghaith's rental rules and Ahmad's 3 JOD delivery; AI explains. Browser-tested |
| 8 | AI Availability Assistant | A | REVIEW | `/ai/availability` | Free text → item, quantity, dates; per-day stock with the rental blocking rule; split across companies when one is short. Browser-tested; "Rent these dates" hands off to Rental Checkout (Login for guests) |
| 9 | AI Seller Assistant | B | REVIEW | `/company/ai/seller-assistant` | Built and committed in 4c73960 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge) |
| 10 | AI Product Image Enhancer | B | REVIEW | `/company/ai/image-enhancer` | Built and committed in 4c73960 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge). Ghaith chose canvas: edits run in the browser |
| 11 | AI Equipment Condition Checker | B | REVIEW | `/company/ai/condition-check` | Built and committed in 2803b64 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge) |
| 12 | AI Package Builder | B | REVIEW | `/company/ai/package-builder` | Endpoint tested 2026-12-09 through the app proxy on live MockAPI (test-company-1): catalog ids and prices, 2-day rental pricing, gaps listed. Browser and Publish not confirmed (no company login in this session). Publish goes through Lujain's PackagesApi |
| 13 | AI Event Schedule Generator | A | REVIEW | `/ai/plan/schedule` | Sessions, breaks, speakers, editable rows. "Save to my event" writes to the event description through EventsApi; not tested signed-in |
| 14 | AI Customer Support | A | REVIEW | `/ai/support`, "Support" tab of the floating button | Team rules from AGENTS.md and task files; reads the signed-in customer's own rentals, orders and bookings; links to the right page. Signed-in lookups not tested (needs a login) |
| 15 | AI Visual Product Search | B | REVIEW | `/ai/visual-search` | Built and committed in 4c73960 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge) |
| 16 | AI Event Feasibility Analyzer | A | REVIEW | `/ai/plan/feasibility` | Facts and score computed on the server from live data (venue capacity and listed dates, catering dates, equipment free on the date, cost vs budget incl. venue, lead time); one model call writes verdict, challenges and next steps. Rejects past dates. Browser-tested 2026-12-09: same input scored 65 twice, 11–18 s per run (was ~2 min and 30 vs 70); wedding 120 guests scored 94 with venue, catering and rental cards |
| 17 | AI Venue Layout Optimizer | A | REVIEW | `/ai/plan/layout` | Tested in the browser 2026-12-09: 20×15 m, 120 guests → classroom, capacity 140, SVG plan to scale, safety and accessibility lists. Bad room sizes are rejected in the form |
| 18 | AI Contract & Quote Analyzer | B | REVIEW | `/ai/quote-analyzer` | Built and committed in 2803b64 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge) |
| 19 | AI Dynamic Pricing Advisor | B | REVIEW | `/company/ai/pricing-advisor` | Endpoint tested 2026-12-09 through the app proxy on live MockAPI (test-company-1, 3 products): per-product demand, stock use, competitor averages, season; suggestions clamped to ±30%. 3 of 3 final runs answered on the first attempt (18–38 s); the server retries up to 3 times on a bad AI shape, then shows an error. `npm run build` passes. Browser not confirmed (no company login in this session). Read only: prices are changed in Saif's Manage Products |
| 20 | AI Risk & Contingency Planner | A | REVIEW | `/ai/plan/risks` | Risks with likelihood, impact and backup plans; optional saved event pulls its bookings and rentals. Tested by curl; browser-tested 2026-12-09 (7 risks with backups, checklist, ~90 s). Fixed: planner cards skip out-of-stock products (a 0-stock tent was offered); re-tested by curl, tent gone |
| 21 | AI Sustainability Advisor | A | REVIEW | `/ai/plan/sustainability` | Rent-vs-buy reuse, local suppliers, waste and energy tips with real items. Tested by curl; browser-tested 2026-12-09 (green score, 7 actions, rental cards, ~50 s). Fixed: items under "Avoid" are no longer offered as cards (balloons were). Known: cards show quantity 1 |
| 22 | RFQ & Vendor Bidding System | B | REVIEW | `/rfqs`, `/company/rfqs` | Built and committed in 2803b64 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge). Saved in localStorage until the new MockAPI project exists |
| 23 | Smart Inventory & Equipment Tracking | B | REVIEW | `/company/equipment` | Built and committed in 2803b64 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge). Saved in localStorage for now |
| 24 | Digital Contracts & Rental Deposits | B | REVIEW | `/contracts`, `/company/contracts` | Built and committed in 2803b64 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge). Saved in localStorage until the new MockAPI project exists |
| 25 | Event Management Dashboard | A | IN_PROGRESS | `/ai/events` | Back to A on 2026-12-09 (split: A builds 25–28, 30). Page built: readiness checklist with fix links, budget bar, linked rentals/bookings/orders, AI next steps; `?id=` opens one event. Signed-out view browser-tested (asks to log in). Endpoint curl-tested with real data for `demo-abd07-customer` (1 event, readiness 67, 4 steps). Fixed: steps nested inside the summary (seen 1 in 3 runs) are now recovered. Missing: signed-in browser test (needs Ghaith to sign in) |
| 26 | Event Collaboration & Team Management | Ruaa (P7) | IN_PROGRESS | `/ai/events/team`, `/admin/users` | Feature built by A and browser-tested: validates emails, splits role-based tasks, saves ticks in localStorage, and offers per-person email links. P7 added an entry point from Manage Users; it is explicitly a separate event planner and does not edit account records. Shared team storage remains blocked until the project is approved. Admin entry point/browser verification pending; no `server/.env.local` key is present in this workspace. |
| 27 | Multi-Event Management | Ruaa (P7) | IN_PROGRESS | `/ai/events/all`, `/admin/dashboard` | Feature built by A; summarizes events, conflicts, totals and priorities for the signed-in account. P7 added a dashboard entry point and labels the organizer-scoped view so it is not mistaken for platform-wide admin data. Admin entry point/browser verification pending; no `server/.env.local` key is present in this workspace. |
| 28 | Real-Time Notifications & Alerts | A | IN_PROGRESS | `/ai/events/alerts` | Back to A on 2026-12-09. Page built: refreshes every minute, filters (all/unread/urgent/warning/info), mark read / mark all read kept in localStorage per user. No model call. Signed-out view browser-tested. Endpoint curl-tested: `demo-abd07-customer` has 0 alerts. Missing: signed-in browser test with records that produce alerts |
| 29 | Supplier Performance & Quality Score | A | REVIEW | `/ai/suppliers` | Taken over from B on 2026-12-09 (B notified). Rule-based score from real records: rental reliability, booking reliability, average review rating, stock and listing quality; missing signals are left out, and every score shows how much data it rests on. AI writes strengths and improvements for one supplier. Browser-tested 2026-12-09: 9 suppliers ranked; test-company-1 = 65 (2 of 4 decided rentals fulfilled) with breakdown and advice; unknown id → clear error. Limits: no reviews exist yet, and teams use different company ids (test-company-1 vs companies 1–5), so most suppliers show "No data yet" |
| 30 | Post-Event Analytics & Performance Reports | Ruaa (P7) | IN_PROGRESS | `/ai/events/report`, `/admin/reports` | Feature built by A and browser-tested: validates planned/actual figures and produces attendance, cost, variance, lessons and next-event actions. P7 added an entry point from Reports & Analytics and states that the report uses manually entered single-event figures, separate from platform totals. Admin entry point/browser verification pending; no `server/.env.local` key is present in this workspace. |
| 31 | Multi-Language & Multi-Currency Support | A | REVIEW | `/ai/language-currency`, switcher on `/ai` | Taken over from B on 2026-12-09 (B notified). Per Ghaith: English only with the switcher in place (Arabic listed, disabled), fixed labelled rates (JOD, USD 1.41, EUR 1.30, SAR 5.29, AED 5.18), display only; you pay in JOD. `LocaleService` + `money` pipe in `shared/i18n/locale.ts`; AI result cards show prices in the chosen currency. Browser-tested 2026-12-09: USD shows 2.82 USD (2 JOD), 720 JOD → 1,015.2 USD; choice survives a reload; back to JOD restores prices. Not applied to teammates' own pages (cross-owner) |

## Cross-owner edits (for the final report)

| File | Owner | Change | By |
|---|---|---|---|
| `src/app/app.routes.ts` | shared | Spread the AI route lists into the company, admin and public children | A |
| `angular.json` | shared | `serve.options.proxyConfig` → `proxy.conf.mjs` | A |
| `package.json` | shared | Scripts `ai-server` and `dev` (no new dependencies) | A |
| `.gitignore` | shared | Ignore `server/.env*` except `.env.example` | A |
| `src/app/layouts/public-layout/*` | Ghaith (shared UI) | "AI" nav link and the floating assistant button | A |
