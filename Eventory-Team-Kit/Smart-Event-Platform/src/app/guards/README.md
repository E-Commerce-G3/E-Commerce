# guards/ — owned by Abdallah (P3)

## Account guards

- `customerGuard`: active customer for the booking, rental, checkout, wishlist,
  and event routes listed by ABD-05.
- `signedInGuard`: active account (or a console-designated admin) for shared
  account pages.
- `companyGuard`: active company or service provider for `/company/**`.
- `adminGuard`: console-designated admin for `/admin/**`.

The guards wait for Firebase session restoration, check RTDB, and redirect to
`/login` with the requested URL on denial. Permission for RTDB writes is
enforced by Firebase rules. MockAPI does not authenticate these sessions.
