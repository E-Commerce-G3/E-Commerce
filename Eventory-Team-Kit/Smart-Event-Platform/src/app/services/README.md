# services/ (shared folder)

Commerce data access is available through `CartsApi` and `OrdersApi`. See the [Commerce resource reference](../../../docs/mockapi-resources.md#commerce-api--p1-ahmad-apicommerce) for available methods.

When you start your pages, add your own data-access service here, for example `products-api.ts` (Saif) or `rentals-api.ts` (Ghaith):

- Read the base URL from `environment.api.<key>` (`src/environments/environment.ts`). Never hard-code a MockAPI URL.
- One resource has exactly one owner and one endpoint (`docs/mockapi-resources.md`). Call a teammate's resource through their URL; never copy their data into your own API.
- `provideHttpClient()` is registered centrally in `src/app/app.config.ts`.
