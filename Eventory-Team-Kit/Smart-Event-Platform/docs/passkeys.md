# Eventory passkeys

On [Login](http://localhost:4200/login), sign in normally, then open **Device unlock** from the
account menu or return to Login. Choose **Add a passkey** and complete the system prompt.
After signing out, choose **Sign in with a passkey**. Eventory uses the original Firebase UID
and checks the current account status and role. The browser or OS chooses the verification
method. It may offer Windows Hello, Touch ID, Face ID, a fingerprint reader, a device PIN, or
a compatible security key. Availability depends on the browser, OS and device configuration.

Choose **Remove passkey** and confirm to revoke it in Eventory. You can also remove the
browser or password manager copy from its own settings. Use Google or email/password to recover
access, then remove the old passkey and enroll a replacement. Adding and removing passkeys
requires a Firebase login within the last five minutes. Firebase session revocation newer than
an enrollment blocks that passkey. The separate **Set up device unlock** option on the same page
only gates a remembered session and is independent of server-verified passkey sign-in.

## Start against Eventory Firebase

Use Node 24 or later and an authorized Firebase Admin identity for `eventory-jo`. The identity
needs permission to read Auth user records and Realtime Database data for access checks. It also
needs a way to sign Firebase custom tokens. Use a keyless ADC identity authorized to call
`iam.serviceAccounts.signBlob` on the named service account, or use a service-account credential
file kept outside Git. For a local credential file, use the following in the server terminal:

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = 'C:/private/eventory-service-account.json'
npm run passkeys:server
```

For keyless signing, configure Application Default Credentials and set
`PASSKEY_SIGNING_SERVICE_ACCOUNT` to the service account email. The server reads local settings
from the ignored `.env.passkeys.local` if present. The Angular build must never receive these
credentials. The existing Spark plan and database rules are sufficient for this architecture.
[Firebase custom-token documentation](https://firebase.google.com/docs/auth/admin/create-custom-tokens)

In a second terminal run `npm start`. The development proxy forwards `/api/passkeys/**` to
the server on loopback port 4315. For a different frontend port, set `PASSKEY_ORIGIN` to its
exact localhost origin in the server terminal. For a hosted app, configure an HTTPS origin
and forward the same path from that origin to the private Node service. Passkeys are tied to the
WebAuthn site, and this installation stores them separately for each configured origin.

The backend stores passkey IDs, public keys, counters, and Firebase UIDs in SQLite under the
ignored `.eventory-private` directory. Set `PASSKEY_DATABASE` to a private persistent path
with access restricted to the service account and operators. Use a single persistent SQLite
database for each installation and back it up with access controls equivalent to the live file.
Losing that database requires users to recover with a normal Firebase login and enroll again.
It contains neither raw biometric data nor a device's private key.

## Isolated verification

Start the Firebase Auth and Database emulators first with Java and Firebase CLI available:

```powershell
node firebase/prepare-emulator-rules.mjs
npx firebase-tools@15.38.1 emulators:start --only auth,database --project demo-eventory-passkeys --config firebase/emulator.json
```

Start the passkey server in a separate terminal:

```powershell
$env:PASSKEY_EMULATOR = '1'
$env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9291'
$env:FIREBASE_DATABASE_EMULATOR_HOST = '127.0.0.1:9292'
$env:PASSKEY_ORIGIN = 'http://localhost:4306'
$env:PASSKEY_PORT = '4316'
npm run passkeys:server
```

Start the emulator build of Angular in a separate terminal, then open
[Emulator Login](http://localhost:4306/login). This build disables the shared MockAPI connections.

```powershell
$env:PASSKEY_PORT = '4316'
npm start -- --configuration auth-emulator --port 4306
```

Run the tests with Chrome installed for browser automation:

```powershell
node --test server/passkeys/service.test.mts
node server/passkeys/browser.test.mjs
$env:GCLOUD_PROJECT = 'demo-eventory-passkeys'
node firebase/rules.test.mjs
```
