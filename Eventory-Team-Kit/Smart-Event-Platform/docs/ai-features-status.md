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
| 1 | AI Event Designer | A | TODO | | |
| 2 | AI Room Scanner | A | TODO | | Moved to Agent A on 2026-12-09 (Ghaith) |
| 3 | AI Equipment Recommendation | A | REVIEW | `/ai/shopping-assistant`, floating "Ask Eventory AI" button | Same agent as 6. Event description → equipment list → real catalog search |
| 4 | AI Smart Offer Comparison | A | REVIEW | `/ai/compare` | Tested in the browser 2026-12-09: rent 40 chairs, ranked offers with reasons, stock for every day, rent and cart buttons. Test data has one company per item, so rankings are short |
| 5 | AI Budget Planner | A | TODO | | |
| 6 | AI Shopping Assistant | A | REVIEW | `/ai/shopping-assistant`, floating "Ask Eventory AI" button | Tested in the browser 2026-12-09 against live MockAPI. Cards: View product, rent the chosen dates (Rental Checkout), Add to cart (Ahmad's CartsApi) |
| 7 | AI Rental Advisor | A | REVIEW | `/ai/rent-or-buy?productId=<id>` | Exact math with Ghaith's rental rules and Ahmad's 3 JOD delivery; AI explains. Browser-tested |
| 8 | AI Availability Assistant | A | REVIEW | `/ai/availability` | Free text → item, quantity, dates; per-day stock with the rental blocking rule; split across companies when one is short. Browser-tested; "Rent these dates" hands off to Rental Checkout (Login for guests) |
| 9 | AI Seller Assistant | B | REVIEW | `/company/ai/seller-assistant` | Built and committed in 4c73960 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge) |
| 10 | AI Product Image Enhancer | B | REVIEW | `/company/ai/image-enhancer` | Built and committed in 4c73960 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge). Ghaith chose canvas: edits run in the browser |
| 11 | AI Equipment Condition Checker | B | REVIEW | `/company/ai/condition-check` | Built and committed in 2803b64 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge) |
| 12 | AI Package Builder | B | REVIEW | `/company/ai/package-builder` | Endpoint tested 2026-12-09 through the app proxy on live MockAPI (test-company-1): catalog ids and prices, 2-day rental pricing, gaps listed. Browser and Publish not confirmed (no company login in this session). Publish goes through Lujain's PackagesApi |
| 13 | AI Event Schedule Generator | A | TODO | | |
| 14 | AI Customer Support | A | REVIEW | `/ai/support`, "Support" tab of the floating button | Team rules from AGENTS.md and task files; reads the signed-in customer's own rentals, orders and bookings; links to the right page. Signed-in lookups not tested (needs a login) |
| 15 | AI Visual Product Search | B | REVIEW | `/ai/visual-search` | Built and committed in 4c73960 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge) |
| 16 | AI Event Feasibility Analyzer | A | TODO | | |
| 17 | AI Venue Layout Optimizer | A | TODO | | |
| 18 | AI Contract & Quote Analyzer | B | REVIEW | `/ai/quote-analyzer` | Built and committed in 2803b64 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge) |
| 19 | AI Dynamic Pricing Advisor | B | REVIEW | `/company/ai/pricing-advisor` | Endpoint tested 2026-12-09 through the app proxy on live MockAPI (test-company-1, 3 products): per-product demand, stock use, competitor averages, season; suggestions clamped to ±30%. 3 of 3 final runs answered on the first attempt (18–38 s); the server retries up to 3 times on a bad AI shape, then shows an error. `npm run build` passes. Browser not confirmed (no company login in this session). Read only: prices are changed in Saif's Manage Products |
| 20 | AI Risk & Contingency Planner | A | TODO | | |
| 21 | AI Sustainability Advisor | A | TODO | | |
| 22 | RFQ & Vendor Bidding System | B | REVIEW | `/rfqs`, `/company/rfqs` | Built and committed in 2803b64 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge). Saved in localStorage until the new MockAPI project exists |
| 23 | Smart Inventory & Equipment Tracking | B | REVIEW | `/company/equipment` | Built and committed in 2803b64 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge). Saved in localStorage for now |
| 24 | Digital Contracts & Rental Deposits | B | REVIEW | `/contracts`, `/company/contracts` | Built and committed in 2803b64 by the previous Agent B session. This session ran `npm run build` (passes) but did not run the endpoint or open the page; browser test pending (the lead tests before the merge). Saved in localStorage until the new MockAPI project exists |
| 25 | Event Management Dashboard | A | TODO | | |
| 26 | Event Collaboration & Team Management | A | TODO | | |
| 27 | Multi-Event Management | A | TODO | | |
| 28 | Real-Time Notifications & Alerts | A | TODO | | |
| 29 | Supplier Performance & Quality Score | A | TODO | | Moved to Agent A on 2026-12-09 (Ghaith) |
| 30 | Post-Event Analytics & Performance Reports | A | TODO | | |
| 31 | Multi-Language & Multi-Currency Support | A | TODO | | Moved to Agent A on 2026-12-09 (Ghaith) |

## Cross-owner edits (for the final report)

| File | Owner | Change | By |
|---|---|---|---|
| `src/app/app.routes.ts` | shared | Spread the AI route lists into the company, admin and public children | A |
| `angular.json` | shared | `serve.options.proxyConfig` → `proxy.conf.mjs` | A |
| `package.json` | shared | Scripts `ai-server` and `dev` (no new dependencies) | A |
| `.gitignore` | shared | Ignore `server/.env*` except `.env.example` | A |
| `src/app/layouts/public-layout/*` | Ghaith (shared UI) | "AI" nav link and the floating assistant button | A |
