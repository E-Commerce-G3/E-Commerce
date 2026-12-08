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
| 2 | AI Room Scanner | B | TODO | | |
| 3 | AI Equipment Recommendation | A | REVIEW | `/ai/shopping-assistant`, floating "Ask Eventory AI" button | Same agent as 6. Event description → equipment list → real catalog search |
| 4 | AI Smart Offer Comparison | A | REVIEW | `/ai/compare` | Tested in the browser 2026-12-09: rent 40 chairs, ranked offers with reasons, stock for every day, rent and cart buttons. Test data has one company per item, so rankings are short |
| 5 | AI Budget Planner | A | REVIEW | `/ai/plan/budget` | Allocation normalised to the budget, over-budget flag, real items per category. Tested by curl 2026-12-09; browser-tested 2026-12-09 (plan, catalog cards with rent and add-to-cart buttons) |
| 6 | AI Shopping Assistant | A | REVIEW | `/ai/shopping-assistant`, floating "Ask Eventory AI" button | Tested in the browser 2026-12-09 against live MockAPI. Cards: View product, rent the chosen dates (Rental Checkout), Add to cart (Ahmad's CartsApi) |
| 7 | AI Rental Advisor | A | REVIEW | `/ai/rent-or-buy?productId=<id>` | Exact math with Ghaith's rental rules and Ahmad's 3 JOD delivery; AI explains. Browser-tested |
| 8 | AI Availability Assistant | A | REVIEW | `/ai/availability` | Free text → item, quantity, dates; per-day stock with the rental blocking rule; split across companies when one is short. Browser-tested; "Rent these dates" hands off to Rental Checkout (Login for guests) |
| 9 | AI Seller Assistant | B | TODO | | |
| 10 | AI Product Image Enhancer | B | TODO | | No NVIDIA image-editing model; needs a decision from Ghaith |
| 11 | AI Equipment Condition Checker | B | TODO | | |
| 12 | AI Package Builder | B | TODO | | |
| 13 | AI Event Schedule Generator | A | REVIEW | `/ai/plan/schedule` | Sessions, breaks, speakers, editable rows. "Save to my event" writes to the event description through EventsApi; not tested signed-in |
| 14 | AI Customer Support | A | REVIEW | `/ai/support`, "Support" tab of the floating button | Team rules from AGENTS.md and task files; reads the signed-in customer's own rentals, orders and bookings; links to the right page. Signed-in lookups not tested (needs a login) |
| 15 | AI Visual Product Search | B | TODO | | |
| 16 | AI Event Feasibility Analyzer | A | REVIEW | `/ai/plan/feasibility` | Facts and score computed on the server from live data (venue capacity and listed dates, catering dates, equipment free on the date, cost vs budget incl. venue, lead time); one model call writes verdict, challenges and next steps. Rejects past dates. Browser-tested 2026-12-09: same input scored 65 twice, 11–18 s per run (was ~2 min and 30 vs 70); wedding 120 guests scored 94 with venue, catering and rental cards |
| 17 | AI Venue Layout Optimizer | A | REVIEW | `/ai/plan/layout` | Tested in the browser 2026-12-09: 20×15 m, 120 guests → classroom, capacity 140, SVG plan to scale, safety and accessibility lists. Bad room sizes are rejected in the form |
| 18 | AI Contract & Quote Analyzer | B | TODO | | |
| 19 | AI Dynamic Pricing Advisor | B | TODO | | |
| 20 | AI Risk & Contingency Planner | A | REVIEW | `/ai/plan/risks` | Risks with likelihood, impact and backup plans; optional saved event pulls its bookings and rentals. Tested by curl; browser-tested 2026-12-09 (7 risks with backups, checklist, ~90 s). Fixed: planner cards skip out-of-stock products (a 0-stock tent was offered); re-tested by curl, tent gone |
| 21 | AI Sustainability Advisor | A | REVIEW | `/ai/plan/sustainability` | Rent-vs-buy reuse, local suppliers, waste and energy tips with real items. Tested by curl; browser-tested 2026-12-09 (green score, 7 actions, rental cards, ~50 s). Fixed: items under "Avoid" are no longer offered as cards (balloons were). Known: cards show quantity 1 |
| 22 | RFQ & Vendor Bidding System | B | TODO | | Needs a new MockAPI resource (ask Ghaith) |
| 23 | Smart Inventory & Equipment Tracking | B | TODO | | |
| 24 | Digital Contracts & Rental Deposits | B | TODO | | Needs a new MockAPI resource (ask Ghaith) |
| 25 | Event Management Dashboard | B | IN_PROGRESS | | Moved to B on 2026-12-09. Server endpoint `event-dashboard` done and curl-tested by A in `server/features/a-events.ts` (rules in `server/core/event-insights.ts`); `AiApiA.events('event-dashboard', …)` exists. Missing: the page, the route and a browser test |
| 26 | Event Collaboration & Team Management | B | IN_PROGRESS | | Moved to B on 2026-12-09. Server endpoint `team-plan` done and curl-tested by A in `server/features/a-events.ts` (rules in `server/core/event-insights.ts`); `AiApiA.events('team-plan', …)` exists. Missing: the page, the route and a browser test. Shared team storage BLOCKED on the eventTeams MockAPI resource (ask Ghaith); don't store it in the event `requirements` |
| 27 | Multi-Event Management | B | IN_PROGRESS | | Moved to B on 2026-12-09. Server endpoint `multi-event` done and curl-tested by A in `server/features/a-events.ts` (rules in `server/core/event-insights.ts`); `AiApiA.events('multi-event', …)` exists. Missing: the page, the route and a browser test. Known bug: the model once put the priorities inside the summary string, so priorities came back empty; tighten the prompt or parse it |
| 28 | Real-Time Notifications & Alerts | B | IN_PROGRESS | | Moved to B on 2026-12-09. Server endpoint `notifications` done and curl-tested by A in `server/features/a-events.ts` (rules in `server/core/event-insights.ts`); `AiApiA.events('notifications', …)` exists. Missing: the page, the route and a browser test. No model call by design; read state belongs in localStorage; bell can go in `shared/ai/ai-launcher.ts` |
| 29 | Supplier Performance & Quality Score | B | TODO | | |
| 30 | Post-Event Analytics & Performance Reports | B | IN_PROGRESS | | Moved to B on 2026-12-09. Server endpoint `post-event-report` done and curl-tested by A in `server/features/a-events.ts` (rules in `server/core/event-insights.ts`); `AiApiA.events('post-event-report', …)` exists. Missing: the page, the route and a browser test |
| 31 | Multi-Language & Multi-Currency Support | B | TODO | | |

## Cross-owner edits (for the final report)

| File | Owner | Change | By |
|---|---|---|---|
| `src/app/app.routes.ts` | shared | Spread the AI route lists into the company, admin and public children | A |
| `angular.json` | shared | `serve.options.proxyConfig` → `proxy.conf.mjs` | A |
| `package.json` | shared | Scripts `ai-server` and `dev` (no new dependencies) | A |
| `.gitignore` | shared | Ignore `server/.env*` except `.env.example` | A |
| `src/app/layouts/public-layout/*` | Ghaith (shared UI) | "AI" nav link and the floating assistant button | A |
