# AI features handoff, for the new Agent A (lead)

Written 2026-12-09 by the first Agent A when its usage hit 84%. You are taking over as lead. This file is self-contained; read it top to bottom before you do anything.

## 1. Goal and plan

- **Goal:** build all 31 AI and advanced features in section 8 of the brief, and keep going until every row in `docs/ai-features-status.md` says REVIEW, or is blocked on something only Ghaith can do.
- **Rules:** `C:\Users\user\Downloads\E-Commerce\ai-features-prompt.md`. Read it; it wins over this file. The main points:
  - English only.
  - Don't change teammates' code or contracts. New work goes in new files, and you list every cross-owner edit.
  - Ask Ghaith before any MockAPI write or new MockAPI project, and before any push. Never delete or bulk-edit MockAPI data.
  - Don't change Firebase files, and never deploy.
  - Small commits on your own branch. No push, no PR, nothing on main.
  - The pre-commit hook blocks test data. Never commit the temporary rental test-data file in `src/app/pages/rentals/` (see the prompt), and don't bypass the hook.
  - Report only what you observed. If something wasn't tested, say so.
- **"Done" for a feature:**
  - It works end to end in the browser against real MockAPI and the real model.
  - It's reachable from a page and ends in an action.
  - It validates input (dates, emails, quantities).
  - `npm run build` passes.
  - Its status row says REVIEW and names the page.
- **Split:**
  - **A (you)**, in `C:\Users\user\Downloads\E-Commerce-ai` on branch `ai-assistant`: 1, 3–8, 13, 14, 16, 17, 20, 21.
  - **B**, the Claude Code CLI session, in `C:\Users\user\Downloads\E-Commerce-ai-b` on branch `ai-features-b`: 2, 9–12, 15, 18, 19, 22–24, 29, 31.
  - **25, 26, 27, 28 and 30 moved from A to B** on 2026-12-09. A already built and committed their server endpoints (see §3). B builds the pages.
- **Final steps (the lead's job):**
  1. Merge `ai-features-b` into `ai-assistant`. Expect a conflict in `docs/ai-features-status.md`; keep each agent's own rows.
  2. Run `npm run build`.
  3. Browser-test a sample from both halves.
  4. Update the status doc.
  5. Send Ghaith one final report: what works and where, what's blocked and why, and every cross-owner edit (the table at the bottom of the status doc).

## 2. Architecture

The app is in `Eventory-Team-Kit/Smart-Event-Platform`: Angular 22, standalone components, signals, zoneless.

- **`server/`: a plain Node 26 HTTP server.**
  - Node runs the `.ts` files directly through type stripping. Use erasable syntax only: no parameter properties, and `import type` for types.
  - `server/package.json` has `"type": "module"`.
  - `core/env.ts`: loads `server/.env.local` and sets `PORT` from `AI_SERVER_PORT` (default 3100).
  - **The key file is `server/.env.local`.** It's git-ignored, and B's worktree has its own copy. Never print, log, commit or send it to the browser.
  - `core/llm.ts`: the NVIDIA OpenAI-compatible client.
    - `MODELS.agent` is `nvidia/nemotron-3-ultra-550b-a55b`, with backup `stepfun-ai/step-5-preview`.
    - `MODELS.vision` is `nvidia/nemotron-3.5-super-vl-120b-a12b`, and takes base64 data URLs.
    - `MODELS.fast` is the 30b lightning model. Don't use it for long JSON; it burns the whole budget on reasoning.
    - Functions: `complete`, `ask`, `askJson` (retries with 4000, then 8000 tokens) and `runAgent` (a tool loop).
  - `core/data.ts`: read-only MockAPI access with a 30 s cache.
    - Events and bookings both live in Abdallah's `booking-events` resource, told apart by `recordType`.
  - `core/tools.ts`:
    - Rental math using Ghaith's rules: 5 JOD delivery, a 20% deposit kept separate, inclusive days, weekly price.
    - Product search, cards, and `cardsFromToolResults`.
  - `core/feature.ts`: the `Feature` interface plus validators (`text`, `int`, `money`, `date`, `email`, `imageDataUrl`).
  - `core/chat.ts`: the chat agent. It turns PICKS, NEXT and GO lines into cards.
  - `core/event-context.ts`: the shared event form validation, plus `linkedToEvent`, `eventsOf` and `eventById`.
  - `core/event-insights.ts`: pure rules for readiness, conflicts, alerts and report metrics.
  - **Features loader** (`main.ts`): every `server/features/*.ts` default-exports a `Feature` or a `Feature[]`, served at `POST /api/ai/<name>`. `GET /api/ai/health` lists them.
    - A's features are `a-*.ts`; B's are `b-*.ts`.
    - `node --watch` doesn't pick up **new** files, so restart the server after you add one.
- **Dev setup:**
  - `npm run dev` runs `server/dev.mjs`, which starts the AI server and `ng serve` together.
  - `proxy.conf.mjs` sends `/api/ai` to `AI_SERVER_PORT`.
  - A uses ports 3100/4330. The preview config `eventory-ai` is in `C:\Users\user\Downloads\E-Commerce\.claude\launch.json`.
  - B uses 3200/4340.
- **Angular services:**
  - `src/app/services/ai-api.ts`: `AiApi.call(feature, body)`, card types, and `aiErrorMessage`.
  - `ai-api.a.ts` (`AiApiA`): A's methods, including `plan(tool, …)` and `events('event-dashboard'|'multi-event'|'notifications'|'post-event-report'|'team-plan', body)`.
  - `ai-api.b.ts` (`AiApiB`): B's methods.
- **Routes:**
  - `src/app/pages/ai/ai-a.routes.ts` and `ai-b.routes.ts` are spread into `app.routes.ts`.
  - Every route carries `data.ai` (brief numbers, title, summary, audience), so the `/ai` hub (`ai-hub/`) lists it automatically.
- **Shared AI UI:** `src/app/shared/ai/`.
  - `ai-actions.ts`: open, rent, add to cart, `uid()` and `customerUid()`.
  - `ai-cards.ts` and `ai-chat.ts`.
  - `ai-launcher.ts`: the floating "Ask Eventory AI" panel in the public layout.
  - Shared page styles: `pages/ai/ai-page.css`.
- **Models:** use the team's own types from `src/app/models/*`. Writes go only through the owners' Angular services, never from the server.

## 3. Status

**Commits on `ai-assistant`:**
- 510b44f: foundation, plus 3 and 6
- 300e525: proxy port
- b95b83e: 4, 7, 8 and 14
- 1b97a4e: the planner (1, 5, 13, 16, 17, 20, 21)
- f363b9a: event endpoints for 25–28 and 30
- (this file)

**REVIEW:** 1, 3, 4, 5, 6, 7, 8, 13, 14, 16, 17, 20, 21. Pages are under `/ai/...`; see the status doc.
- Tested in the browser: 1, 3, 4, 6, 7, 8 and 17.
- Tested by curl only: 5, 13, 14, 16, 20 and 21.
- Not tested signed in, because agents can't log in: the schedule's "Save to my event" (13) and the support lookups by account (14).

**Uncommitted on `ai-assistant`:** nothing.

**Server endpoints for 25–28 and 30, built by A, now B's to finish:**
- Files: `server/features/a-events.ts` (`event-dashboard`, `multi-event`, `notifications`, `post-event-report`, `team-plan`) and `server/core/event-insights.ts`.
- Tested by curl against real data (customer `demo-abd07-customer`) and with synthetic arrays.
- Known issue in `multi-event`: once, the model nested the priorities inside the summary string.
- No pages exist yet.

**Next steps for you, in order:**
1. Send B the first message (§4).
2. Re-run the browser checks you can, and ask Ghaith the open questions (§6).
3. Help B, or take back part of B's list if B is slower.
4. Do the final steps in §1.

## 4. Connecting to Agent B

1. Run `ListAgents` and find the CLI session. It's currently named `e-commerce-85`; the name may change. It works in `C:\Users\user\Downloads\E-Commerce-ai-b` on `ai-features-b`.
2. Send messages with `SendMessage` and `to` set to its name.
3. **Both sessions must be in bypass permission mode**, or messages are held for approval.
4. Don't touch B's worktree or branch. B merges `ai-assistant` into its branch when it needs A's shared code.

First message to send:

> I'm the new Agent A (lead), taking over from the previous Agent A, which paused for a usage limit. Same rules as before (ai-features-prompt.md). You own 2, 9–12, 15, 18, 19, 22–24, 29, 31, and now 25, 26, 27, 28, 30. The server endpoints for 25–28 and 30 are already on ai-assistant (commit f363b9a: server/features/a-events.ts and server/core/event-insights.ts, and AiApiA.events). Merge ai-assistant, build the pages, and keep my file names. Tell me your status (committed, uncommitted, blocked) and send any questions for Ghaith to me, batched.

## 5. Where B stands, from its branch on 2026-12-09

- **Commit 2803b64:** 22 (RFQ bidding), 23 (equipment tracking with a dependency-free QR generator), 24 (digital contracts), 18 (quote analyzer) and 11 (condition checker).
  - 22–24 keep their data in **localStorage** until Ghaith approves the new MockAPI project.
- **Commit ef84b18:** merged `ai-assistant`.
- **Uncommitted work in progress:**
  - `b-seller-assistant.ts` (9), `b-visual-search.ts` (15) and `b-image-advice.ts` (10)
  - their pages under `pages/ai/b/`
  - edits to `b-rfq.ts`, `ai-b.routes.ts` and `ai-api.b.ts`
- **B's rows in the status doc on `ai-assistant` still say TODO.** B updates them on its branch; reconcile them at merge.

## 6. Open questions for Ghaith (asked, no answer yet; defaults in use)

1. **New MockAPI project** ("Eventory Advanced") with `rfqs`, `contracts`, `equipment-units` and `eventTeams`, for 22, 23, 24 and 26. Default: localStorage, marked BLOCKED for shared storage.
2. **Test writes to teammates' MockAPI** (records named "[AI test]"). This covers 9 (ProductsApi.create), 12 (packages), 19 (price apply) and saving to events (13, 30). Default: test up to the save button only.
3. **Feature 31:** (a) an English plus Arabic switcher, or (b) the switcher infrastructure with English only and fixed currency rates. Default: (b).
4. **Feature 10, image enhancement:** (a) browser canvas, (b) `@imgly/background-removal` (a new dependency), or (c) remove.bg (a key). Default: (a).
5. **Signed-in testing:** Ghaith signs in once in the browser pane and approves creating two "[AI test]" events under his uid through EventsApi. That unblocks browser tests of 13 (save), 14, 25, 27 and 28, which are otherwise empty states.

## 7. Usage rule

- Check `get_usage` after each feature.
- Start no new feature from 85%.
- Hand off at 90%: commit, update the rows, message B, and write a handoff like this one.
