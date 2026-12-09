# AI-assisted development workflow

Mandatory for every team member and every AI coding assistant (Claude Code, Codex, Cursor or any other repository-aware agent). `AGENTS.md` is the single instruction file for all tools; `CLAUDE.md` only loads it for Claude Code. There are no tool-specific rule files.

To start a session, copy the prompt in [`ai-task-prompt.md`](ai-task-prompt.md) and fill in your name, task file and task ID.

## 1. Identify the member and the task

Every session works on **one member** and **one task ID** (e.g. `GHA-03`), both stated by the team member in the prompt. Task files:

| Member | Task file | Prefix |
|---|---|---|
| Ahmad (P1) | [`tasks/ahmad.md`](../tasks/ahmad.md) | `AHM-` |
| Ghaith (P2) | [`tasks/ghaith.md`](../tasks/ghaith.md) | `GHA-` |
| Abdallah (P3) | [`tasks/abdallah.md`](../tasks/abdallah.md) | `ABD-` |
| Saif (P4) | [`tasks/saif.md`](../tasks/saif.md) | `SAI-` |
| Lujain (P5) | [`tasks/lujain.md`](../tasks/lujain.md) | `LUJ-` |
| Amani (P6) | [`tasks/amani.md`](../tasks/amani.md) | `AMA-` |
| Ruaa (P7) | [`tasks/ruaa.md`](../tasks/ruaa.md) | `RUA-` |

If the member or task ID is missing, or the task ID's prefix does not match the member, ask before doing anything.

## 2. Mandatory reading order

1. [`AGENTS.md`](../AGENTS.md).
2. [`CLAUDE.md`](../CLAUDE.md) when using Claude Code (it only loads `AGENTS.md`).
3. [`tasks/README.md`](../tasks/README.md).
4. The member's task file (sections A–E and H).
5. The selected task section, including its prerequisites and quoted brief requirement.
6. [`docs/shared-contracts.md`](shared-contracts.md).
7. [`docs/mockapi-resources.md`](mockapi-resources.md) when the task involves data or APIs.
8. [`docs/page-registry.md`](page-registry.md) when the task involves pages, components or routing.
9. The relevant tasks in other members' task files when the task integrates with their work.
10. The relevant requirements of `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` (page requirements are quoted in each page task).
11. Before UI work, the design system in the order given in `AGENTS.md`: `design-system/USAGE.md`, `DESIGN.md`, `tokens.css`, `components.html` / `components.manifest.json`, `preview/`.
12. The existing implementation: the task's component folder, `src/app/services/`, `src/app/models/`, `src/app/shared/`, `src/app/app.routes.ts`, `src/environments/environment.ts`.

Do not start implementing until the selected task and its dependencies are understood. If required documentation is **missing or conflicting**, stop and report the issue; do not invent a contract. Open decisions are listed in `docs/shared-contracts.md`. An agent must not resolve them on its own.

## 3. Implementation boundaries

Full Integration Mode applies (see `AGENTS.md`): ownership defines responsibility, not exclusive editing rights. Make every change the requested work needs, in any member's files, and record it in `docs/integration-report.md`.

- Implement the requested task completely, including the changes it needs in other members' files.
- Do not modify unrelated pages, components or services. Inspect, reconcile and preserve uncommitted work by other team members.
- Do not replace the project structure or redesign the supplied design system.
- Do not add dependencies or technologies without team approval (the Firebase SDK in ABD-02 also needs approval).
- Do not create duplicate API resources or local copies of another member's data.
- When a shared field name, type or status value changes, update `AGENTS.md` in the same change so the team sees it.
- Never hard-code MockAPI URLs in components; use `environment.api.<key>` through the owner's service.
- Reuse existing shared components, services and models.
- Firebase rules and configuration may be changed and the database rules deployed when a requested feature needs it. Keep `firebase/database.rules.json` identical to the live rules and never weaken security unnecessarily.
- Never store credentials or real payment details in MockAPI.
- Change shared data only when a requested feature needs it, after checking dependencies and saving a recoverable backup. Never use real shared data for destructive tests.
- No Git commits, pushes, merges or deployments unless the member explicitly asks.
- Do not build AI-powered product features (brief items 1–21) or deferred items 22–31.

Changing another member's API, service, shared component or contract is allowed when the task needs it. Keep existing consumers working, update `AGENTS.md` for contract changes, and record the change in `docs/integration-report.md`.

## 4. Task execution workflow

### Step 1 — Understand

Read the documents above, the selected task and its dependencies.

### Step 2 — Inspect

Inspect the repository state, relevant files, existing functionality and any uncommitted changes (`git status`). Do not overwrite unrelated work.

### Step 3 — Plan

Give a short plan: selected task, objective, relevant files, required dependencies, expected changes, potential blockers. Keep it specific to the task. If a prerequisite is missing, propose a temporary in-component sample that follows the documented contract, or setting the task to `BLOCKED`. Never propose a substitute resource.

### Step 4 — Implement

Implement the selected task and every change it needs to work end to end, in any file (Full Integration Mode).

### Step 5 — Verify

Check every acceptance criterion. Run `npm run build` and the tests, then run the app and test the affected workflows in the browser; a build or test run alone doesn't prove a feature works. Never claim a build or test passed unless it was actually run and passed; report failures with their output.

### Step 6 — Report

- Task ID
- Completed functionality
- Files created
- Files modified
- Shared functionality reused
- Verification results (commands run and their outcome)
- Remaining issues
- Required coordination with other members

### Step 7 — Update task status

Change only the selected task's `**Status:**` line in the member's own task file:

- `IN_PROGRESS` while working.
- `BLOCKED` when an unresolved dependency prevents completion; add a `Blocked by:` line.
- `REVIEW` when implementation and available verification are complete.
- `DONE` only after the team has reviewed and accepted the task against its acceptance criteria.

Never mark unrelated tasks, or other members' tasks, as complete.
