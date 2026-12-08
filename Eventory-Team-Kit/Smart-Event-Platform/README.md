# Eventory: team kit

Smart Event Planning & E-Commerce Marketplace (Angular + MockAPI + Firebase).

> **Status: scaffold only.** This folder is a runnable Angular starter with all 59 required pages as **placeholders**. No business logic, login, Firebase code, API calls or mock data exist yet. Each member designs and builds their own pages.

## Start here

1. Read **`AGENTS.md`**. It has the stack, who owns which pages, shared IDs and status values, the Firebase login setup, and the design rules.
2. Find your row (P1–P7) in the Ownership table in `AGENTS.md`, then open your task file in `tasks/` (index: `tasks/README.md`).
3. Open `design-system/preview/` in a browser to see the colors, fonts and spacing.
4. Accept the Firebase invitation email and turn on 2-Step Verification on your Google account, or the Firebase console won't open.
5. Create your MockAPI project(s) and put the base URL in the table in `AGENTS.md` and in `src/environments/environment.ts`.

## What's in this folder

| Item | What it is |
|---|---|
| `AGENTS.md` | Team rules. AI agents (Claude Code, Codex) read it automatically. |
| `CLAUDE.md` | Loads `AGENTS.md` for Claude Code. |
| `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` | Requirements |
| `Event_Planning_Team_Distribution.pdf` | Who does what. `AGENTS.md` wins where they differ. |
| `design-system/` | The Meta (Store) design system: `DESIGN.md`, `tokens.css`, components, previews |
| `firebase/web-config.json` | Firebase config for the Angular app (public, not secret) |
| `firebase/database.rules.json` | Realtime Database security rules |
| `firebase.json`, `.firebaserc` | Link this folder to the Firebase project `eventory-jo` |
| `docs/` | Ownership, page registry, MockAPI resources, shared contracts, AI workflow and task prompt |
| `tasks/` | One task file per member (authoritative task list and status) plus the index |
| `src/` | The Angular application (see below) |
| `angular.json`, `package.json`, `tsconfig*.json` | Angular CLI workspace configuration |

## Firebase console

https://console.firebase.google.com/project/eventory-jo/overview

---

## Angular starter

### Versions

| Tool | Version |
|---|---|
| Angular (framework) | 22.3.x (installed: 22.3.2) |
| Angular CLI | 22.3.0 |
| TypeScript | ~6.0 (installed: 6.0.3) |
| Node.js | **^22.22.3, ^24.15.0 or >=26** (required by Angular 22). Built and tested with Node 24.21.0 |
| npm | 11.19.0 used for the lockfile |

Standalone components, zoneless change detection, the 2025 Angular file naming style (`rental-details.ts`, not `rental-details.component.ts`), plain CSS. No SSR, no extra UI framework, no state library.

### Install and run

```bash
npm install
npm start          # ng serve → http://localhost:4200
npm run build      # production build into dist/eventory
```

The app opens on the scaffold Home Page. It needs no login, no API URLs and no Firebase connection. Montserrat is loaded from Google Fonts; offline, the Helvetica/Arial fallback is used.

> npm 11 may print an `install-scripts ... not yet covered by allowScripts` warning for `esbuild`, `lmdb`, `@parcel/watcher` and `msgpackr-extract`. The build and dev server work without approving them.

### Navigating the placeholders

- **Development page directory:** the collapsible bar at the top of every page lists all 59 pages by section, with number and owner. It is navigation only (not page 60); remove it before release.
- **Public header, company sidebar, admin sidebar:** temporary development navigation, labelled "Dev nav".
- Detail routes open with the literal id `demo-id` (for example `/products/demo-id`). Nothing is loaded.
- `/company` → `/company/dashboard`, `/admin` → `/admin/dashboard`, unknown URLs → `/`.
- Full list: [`docs/page-registry.md`](docs/page-registry.md).

Every placeholder shows the page number, owner, area, intended user, route, the specific TODOs, the MockAPI resources involved, related pages and the owner's handoff file.

### Project structure

```text
src/
├── app/
│   ├── app.ts / app.html        # root: dev page directory + router outlet
│   ├── app.config.ts            # router only (no HttpClient yet)
│   ├── app.routes.ts            # all 59 lazy-loaded routes (shared file)
│   ├── layouts/                 # public, company and admin layouts + dev page directory
│   ├── pages/
│   │   ├── public/              # 01–05
│   │   ├── marketplace/         # 06–10
│   │   ├── rentals/             # 11–15
│   │   ├── services/            # 16–19
│   │   ├── venues/              # 20–22
│   │   ├── catering/            # 23–25
│   │   ├── events/              # 26–29
│   │   ├── commerce/            # 30–35
│   │   ├── auth/                # 36–37
│   │   ├── account/             # 38–40
│   │   ├── company/             # 41–50
│   │   └── admin/               # 51–59
│   ├── shared/                  # shared UI; page-placeholder for now
│   ├── services/                # empty (README); data-access services go here
│   ├── models/                  # empty (README); interfaces go here
│   └── guards/                  # empty (README); owned by Abdallah
├── environments/environment.ts  # the one MockAPI base URL file
├── styles.css                   # global base styles
└── index.html
public/                          # static assets (images/ for later)
```

Each page lives in its own folder, e.g. `src/app/pages/rentals/rental-details/rental-details.{ts,html,css}`. To start a page, replace `<app-page-placeholder>` in the `.html` file and remove the `assignment` object from the `.ts` file.

### Team documentation

**Working with an AI assistant:** pick a task in your `tasks/` file, copy the prompt from `docs/ai-task-prompt.md`, fill in your name, task file and task ID, and follow `docs/ai-workflow.md`.

| File | Contents |
|---|---|
| [`docs/team-ownership.md`](docs/team-ownership.md) | Allocation, page and API counts, company dashboard ownership, shared files, deferred items 22–31 |
| [`docs/page-registry.md`](docs/page-registry.md) | All 59 pages: owner, route, demo URL, component path, task IDs |
| [`docs/mockapi-resources.md`](docs/mockapi-resources.md) | 10 projects, 17 resources, fields, endpoints, dependencies, URL checklist |
| [`docs/shared-contracts.md`](docs/shared-contracts.md) | Firebase vs MockAPI, IDs, statuses, validation, open team decisions |
| [`docs/ai-workflow.md`](docs/ai-workflow.md) | Mandatory AI-assisted workflow: reading order, boundaries, execution steps, status updates |
| [`docs/ai-task-prompt.md`](docs/ai-task-prompt.md) | Reusable prompt to start any task with any AI coding assistant |
| [`tasks/README.md`](tasks/README.md) | Task index: members, prefixes, statuses, overall order, dependencies |
| [`tasks/ahmad.md`](tasks/ahmad.md) | P1 — Ahmad: Purchase, Cart & Inventory (`AHM-`) |
| [`tasks/ghaith.md`](tasks/ghaith.md) | P2 — Ghaith: Rental Management (`GHA-`) |
| [`tasks/abdallah.md`](tasks/abdallah.md) | P3 — Abdallah: Booking, Events & Authentication (`ABD-`) |
| [`tasks/saif.md`](tasks/saif.md) | P4 — Saif: Products & Public Pages (`SAI-`) |
| [`tasks/lujain.md`](tasks/lujain.md) | P5 — Lujain: Services, Venues & Catering (`LUJ-`) |
| [`tasks/amani.md`](tasks/amani.md) | P6 — Amani: Profiles & Companies (`AMA-`) |
| [`tasks/ruaa.md`](tasks/ruaa.md) | P7 — Ruaa: Admin Dashboard (`RUA-`) |

### Design system setup

`design-system/tokens.css` is loaded **once**, globally, through `angular.json` → `styles` (before `src/styles.css`). Don't copy it into pages; use its CSS variables. The only override, in `src/styles.css`, sets the font tokens to the agreed Montserrat → Helvetica → Arial stack (`AGENTS.md`, Project adaptations). Use logical CSS properties so layouts work in RTL. Follow `design-system/USAGE.md` and `DESIGN.md` for real page design.

### Adding your MockAPI base URL

1. Create your project(s) on mockapi.io with the resources and fields in `docs/mockapi-resources.md`.
2. Paste the base URL into your key in `src/environments/environment.ts` (e.g. `rentals: 'https://<project-id>.mockapi.io/<prefix>'`).
3. Update the table in `AGENTS.md` and tell the team. Don't edit other members' keys.

### Firebase onboarding

Firebase (project `eventory-jo`) is used only for login, registration and account status. The config and rules in `firebase/` are unchanged, and the scaffold does not initialise Firebase. Abdallah (P3) adds the SDK when building Login/Register. Rules are deployed with `firebase deploy --only database` — only after a team decision. See `AGENTS.md` and `docs/shared-contracts.md`.

### Current limitations

- All 59 pages are placeholders (status: Not Implemented).
- No authentication, guards, HTTP client, API services, models or mock data.
- No AI features (brief 1–21); items 22–31 deferred until the instructor confirms.
- No unit-test runner is configured (the workspace was generated with `--skip-tests`). Add one with the Angular CLI if the team wants tests.
- MockAPI gives no real security and no real-time sync between users.

### Sharing the project

Commit everything except what `.gitignore` excludes (`node_modules/`, `dist/`, `.angular/cache`, local secrets). To make a ZIP for the team without generated files, zip the folder after deleting `node_modules/`, `dist/` and `.angular/`, or use `git archive` once it is committed.
