# services/ (shared folder)

Empty on purpose. No API services exist yet and no HTTP calls are made by the scaffold.

When you start your pages, add your own data-access service here, for example `products-api.ts` (Saif) or `rentals-api.ts` (Ghaith):

- Read the base URL from `environment.api.<key>` (`src/environments/environment.ts`). Never hard-code a MockAPI URL.
- One resource has exactly one owner and one endpoint (`docs/mockapi-resources.md`). Call a teammate's resource through their URL; never copy their data into your own API.
- `provideHttpClient()` is not registered yet. The first member who needs HTTP adds it to `src/app/app.config.ts` and tells the team.
