# guards/ — owned by Abdallah (P3)

Empty on purpose. The scaffold has no authentication and no guards, so every page can be reviewed.

Abdallah adds route guards here when Login (36) and Register (37) are implemented:

- Signed-in check backed by the Firebase session.
- Account status check from RTDB `users/{uid}`: block `pending` and `suspended` accounts.
- Account type / admin checks: `customer`, `company`, `serviceProvider`, and admins (`admins/{uid}: true`).

Which routes need which guard is a team decision; record it in `AGENTS.md` before wiring guards into `src/app/app.routes.ts`.
