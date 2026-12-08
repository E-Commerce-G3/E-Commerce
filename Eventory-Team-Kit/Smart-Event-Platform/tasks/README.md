# Team task index

Central index of all development tasks. **Each member's task file is the only place where task status is recorded.** This index never lists statuses.

Start every AI-assisted session with [`docs/ai-task-prompt.md`](../docs/ai-task-prompt.md) and follow [`docs/ai-workflow.md`](../docs/ai-workflow.md).

## Members

| Member | Responsibility | Pages | Count | Owned API projects → resources | Prefix | Tasks | Task file |
|---|---|---|---:|---|---|---:|---|
| P1 — Ahmad | Purchase, Cart & Inventory | 30–35, 44, 48 | 8 | Commerce API (`commerce`) → `carts`, `orders` | `AHM-` | 10 | [`ahmad.md`](ahmad.md) |
| P2 — Ghaith | Rental Management | 11–15, 43, 47 | 7 | Rental API (`rentals`) → `rentals` | `GHA-` | 10 | [`ghaith.md`](ghaith.md) |
| P3 — Abdallah | Booking, Events & Authentication | 18, 19, 22, 25–29, 36, 37, 46 | 11 | Booking & Events API (`events`) → `bookings`, `events`; Auth API (profiles only) (`auth`) → `users` | `ABD-` | 17 | [`abdallah.md`](abdallah.md) |
| P4 — Saif | Products & Public Pages | 1–3, 6–10, 42 | 9 | Products API (`products`) → `products`, `reviews`; Engagement API (`engagement`) → `wishlists`, `comments` | `SAI-` | 11 | [`saif.md`](saif.md) |
| P5 — Lujain | Services, Venues & Catering | 16, 17, 20, 21, 23, 24, 45 | 7 | Services API (`services`) → `services`, `packages`; Venues & Catering API (`venuesCatering`) → `venues`, `catering` | `LUJ-` | 9 | [`lujain.md`](lujain.md) |
| P6 — Amani | Profiles & Companies | 4, 5, 38–41, 49, 50 | 8 | Companies API (`companies`) → `companies` | `AMA-` | 10 | [`amani.md`](amani.md) |
| P7 — Ruaa | Admin Dashboard | 51–59 | 9 | Administration API (`admin`) → `categories`, `contactMessages` | `RUA-` | 10 | [`ruaa.md`](ruaa.md) |
| **Total** | | **01–59** | **59** | **10 projects, 17 resources** | | **77** | |

Abdallah also owns Firebase Authentication, the RTDB account records, the authentication service and route guards.

## Task statuses

| Status | Meaning |
|---|---|
| TODO | Not started |
| IN_PROGRESS | Currently being implemented |
| BLOCKED | Waiting for a dependency or clarification (write the reason under the status line) |
| REVIEW | Implementation completed and awaiting review |
| DONE | Verified and accepted |

## Choosing and starting a task

1. Open your task file and read section **G. Development Order**.
2. Pick the first `TODO` task whose prerequisites are met (or can be worked around with in-component samples that follow the documented contract).
3. Change only that task's line to `**Status:** IN_PROGRESS` and commit it with your work (or tell the team).
4. Copy the prompt in [`docs/ai-task-prompt.md`](../docs/ai-task-prompt.md), fill in your name, task file and task ID, and give it to your AI assistant.

## Updating task status

- Update **only** the `**Status:**` line of the task you worked on, in your own task file.
- `BLOCKED`: add one line under the status, e.g. `Blocked by: SAI-01 (products API not published yet)`.
- `REVIEW`: implementation and available checks (build, tests) are done; a teammate reviews against the acceptance criteria.
- `DONE`: only after review confirms the acceptance criteria. Never mark tasks you did not complete, and never edit other members' statuses.

## Recommended overall order

1. **Agree contracts first** (open decisions in [`docs/shared-contracts.md`](../docs/shared-contracts.md)): nested shapes, enum values, statuses, date format, guard table, shared UI ownership.
2. **APIs in dependency order:** ABD-01 (Auth) + AMA-01 (Companies) → RUA-01 (Administration) → SAI-01 (Products/Engagement) → LUJ-01 (Services/Venues & Catering) → AHM-01 (Commerce) → GHA-01 (Rentals) → ABD-07 (Booking & Events). Publish each URL as soon as it exists.
3. **Foundations others need:** ABD-02 (auth service), AMA-10 (company record contract), RUA-02 (categories), SAI-02 (products), LUJ-02 (catalog).
4. **Pages in parallel:** everyone builds their pages against documented contracts.
5. **Integration checks:** AHM-10 (purchase), GHA-10 (rental), ABD-17 and LUJ-09 (booking); ABD-05 guards once routes and roles are agreed.

## Cross-member dependencies (summary)

- **Identity:** everyone uses Abdallah's auth service for the current Firebase uid (`customerId` / `userId`) and his guards.
- **Catalog:** Saif's `products` and Lujain's `services` / `venues` / `catering` / `packages` feed carts, rentals, bookings, events, dashboards and admin pages.
- **Companies:** Amani's `companies` provide `companyId` / `providerId` for every listing and transaction.
- **Categories and contact:** Ruaa's `categories` are used by Saif and Lujain; Saif's Contact Us writes Ruaa's `contactMessages`.
- **Transactions:** Ahmad's `orders`, Ghaith's `rentals` and Abdallah's `bookings` are read by Amani's dashboards and reports, Abdallah's events and Ruaa's admin pages.
- **Approval:** Ruaa approves/suspends accounts in RTDB through Abdallah's auth service; `companies.status` is visibility only.

Flows (future work):

- Purchase: Abdallah registers → Ruaa approves → Saif adds/browses product → Ahmad handles cart, payment, inventory and order management → Ruaa monitors.
- Rental: Saif adds/browses equipment → Ghaith handles rental, availability and return → Ahmad handles inventory → Ruaa monitors.
- Booking: Lujain adds/browses service/venue/catering → Abdallah handles booking, events and provider approval → Ruaa monitors.

Detailed per-member dependencies: section **E** of each task file and [`docs/mockapi-resources.md`](../docs/mockapi-resources.md).
