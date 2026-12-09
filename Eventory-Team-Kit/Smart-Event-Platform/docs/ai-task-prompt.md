# Reusable AI task prompt

Copy the prompt below into your AI coding assistant (Claude Code, Codex, Cursor or another repository-aware agent) at the start of every task. Replace only the three placeholders: `<MEMBER NAME>`, `<TASK FILE>` and `<TASK ID>`.

Example values: `Ghaith`, `tasks/ghaith.md`, `GHA-03`.

```text
I am <MEMBER NAME>, a member of the Eventory team. My task file is <TASK FILE>.
Work on task <TASK ID> only.

1. Read, in this order: AGENTS.md (CLAUDE.md just loads it), tasks/README.md,
   <TASK FILE> (sections A–E and H, then task <TASK ID> in full),
   docs/ai-workflow.md and docs/shared-contracts.md. Also read
   docs/mockapi-resources.md if the task uses data or APIs,
   docs/page-registry.md if it touches pages or routing, the related tasks
   of other members if it integrates with their work, and the design-system
   files listed in AGENTS.md before any UI work.
2. Inspect the current implementation: the task's files, src/app/services,
   src/app/models, src/app/shared, src/app/app.routes.ts,
   src/environments/environment.ts, and `git status` for uncommitted work.
3. Before changing anything, give me a short plan: objective, files to
   create or modify, dependencies, and blockers. If documentation is missing
   or conflicting, or an open team decision blocks the task, stop and tell me
   instead of inventing a contract.
4. Implement <TASK ID> completely. Full Integration Mode applies (AGENTS.md):
   change any member's files the task needs, record them in
   docs/integration-report.md, keep uncommitted teammate work; reuse
   shared services, models and components; use environment.api keys, never
   hard-coded MockAPI URLs; follow the design system; add no new dependencies,
   AI features or deferred features without approval; never store
   credentials or real payment data; back up shared data before changing
   it; do not commit or push unless I ask.
5. Verify against every acceptance criterion of <TASK ID> and run
   `npm run build` (and tests if they exist). Report only results you
   actually observed.
6. Report: task ID, completed functionality, files created, files modified,
   shared functionality reused, verification results, remaining issues, and
   coordination needed with other members.
7. Update only the **Status:** line of <TASK ID> in <TASK FILE>: REVIEW if
   complete and verified, BLOCKED (with a "Blocked by:" line) if a dependency
   prevents completion. Never set DONE yourself and never change other tasks.
```
