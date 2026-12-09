# services/ (shared folder)

Commerce data access is available through `CartsApi` and `OrdersApi`. See the [Commerce resource reference](../../../docs/mockapi-resources.md#commerce-api--p1-ahmad-apicommerce) for available methods.

When you start your pages, add your own data-access service here, for example `products-api.ts` (Saif) or `rentals-api.ts` (Ghaith):

- Read the base URL from `environment.api.<key>` (`src/environments/environment.ts`). Never hard-code a MockAPI URL.
- One resource has exactly one owner and one endpoint (`docs/mockapi-resources.md`). Call a teammate's resource through their URL; never copy their data into your own API.
- `provideHttpClient(withFetch())` is registered once, centrally, in `src/app/app.config.ts`.

## Shared Firebase authentication

Inject `AuthService` from `services/auth` in your Angular component or service.

- `currentUser()` and `currentUid()` are signals. Call `await auth.ready()` before an
  initial one-time read so Firebase can restore the browser session.
- `await auth.sessionAccess()` reads account details and the admin flag. It returns
  `null` for a guest and rejects inactive or incomplete accounts. Use the Firebase
  uid for MockAPI `customerId` and `userId` fields.
- `await auth.signOut()` clears the Firebase session.
- For Ruaa: `await auth.updateAccountStatus(uid, 'active' | 'pending' | 'suspended')`
  changes the existing RTDB `users/{uid}/status`. It requires an administrator
  whose Firebase uid is listed under `admins/` in the console.

### Device unlock (ABD-06)

From the account menu, open **Device unlock** while signed in to enroll or turn it
off. The browser chooses the available platform verification method (for example,
Windows Hello, Touch ID, Face ID or a device PIN). Eventory stores a WebAuthn
credential ID per Firebase UID in this browser and requests device verification
again in a new tab or after a reload. An unlocked tab can be locked from the same page.

Device unlock is a client-side gate on a remembered Firebase session. It requires
a live token refresh and current account and admin records from Firebase. WebAuthn
credentials are scoped to the browser's site, and no assertion or biometric data
is sent to Firebase. Full sign-out, an expired session or unavailable verification
can be handled through regular email/password or Google login. Turning off device
unlock removes Eventory's local enrollment for the account.

Registration writes Firebase Auth and RTDB first. The MockAPI user profile syncs
when `environment.api.auth` is configured. The same user can resubmit the form
with their original account type and credentials to retry profile sync. For a company or provider, registration also attempts to create a listing on Amani’s configured Companies API after syncing the user profile.

## MockAPI user profiles

Inject `UsersApi` from `services/users-api`. Use `findByFirebaseUid(uid)` for
lookup, `create(profile)` for registration, and `update(profile.id, updates)`
for profile and address changes. `profile.id` is the MockAPI record ID. Lookup
returns `null` for no match and raises an error if a uid has multiple profiles.
The service uses `environment.api.auth`; address entries use the provisional `UserAddress` shape in `models/user-profile.ts` pending AMA-06 review.

For company and provider registration, `CompanyRegistrationApi` looks up the listing
by Firebase uid before creating it. If the API is unavailable, the same registration
can be retried with the same credentials once `environment.api.companies` is set.
The initial hidden listing and contact fields follow the proposal in AGENTS.md.
