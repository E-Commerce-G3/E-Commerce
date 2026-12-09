import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { firebaseIdentity } from './firebase.mts';
import { PasskeyService, PasskeyError } from './service.mts';
import { PasskeyStore } from './store.mts';

const emulator = process.env.PASSKEY_EMULATOR === '1';
const project = emulator ? 'demo-eventory-passkeys' : 'eventory-jo';
const authEmulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const databaseEmulator = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
if (emulator) {
  if (authEmulator !== '127.0.0.1:9291' || databaseEmulator !== '127.0.0.1:9292') {
    throw new Error('Passkey emulator mode requires both loopback Firebase emulators on ports 9291 and 9292.');
  }
} else {
  if (authEmulator || databaseEmulator) throw new Error('Live passkeys cannot use Firebase emulators.');
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.PASSKEY_SIGNING_SERVICE_ACCOUNT) {
    throw new Error('Configure a Firebase Admin credential before starting live passkeys. See docs/passkeys.md.');
  }
}

const origin = new URL(process.env.PASSKEY_ORIGIN || 'http://localhost:4200');
if (origin.origin !== origin.href.slice(0, -1) ||
    (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && origin.hostname === 'localhost'))) {
  throw new Error('PASSKEY_ORIGIN must be an HTTPS origin or http://localhost with a port.');
}
if (emulator && origin.hostname !== 'localhost') {
  throw new Error('The passkey emulator only accepts a localhost origin.');
}
const port = Number(process.env.PASSKEY_PORT || 4315);
const dbPath = resolve(process.env.PASSKEY_DATABASE || `.eventory-private/${project}-passkeys.sqlite`);
mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 });
const store = new PasskeyStore(dbPath, `${project} ${origin.origin}`);
const identity = firebaseIdentity(project, emulator
  ? `http://${databaseEmulator}?ns=${project}-default-rtdb`
  : 'https://eventory-jo-default-rtdb.europe-west1.firebasedatabase.app', emulator);
const passkeys = new PasskeyService(store, identity, origin.origin, origin.hostname);

function send(res: ServerResponse, status: number, payload: unknown) {
  res.writeHead(status, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(payload));
}

async function readBody(req: IncomingMessage) {
  if (req.headers['content-type'] !== 'application/json') {
    throw new PasskeyError(415, 'invalid-body', 'Expected JSON.');
  }
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > 65_536) throw new PasskeyError(413, 'invalid-body', 'Passkey request is too large.');
    chunks.push(chunk);
  }
  try {
    const json = JSON.parse(Buffer.concat(chunks).toString());
    if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error();
    return json;
  } catch {
    throw new PasskeyError(400, 'invalid-body', 'Invalid passkey request.');
  }
}

const server = createServer({ requestTimeout: 20_000, headersTimeout: 10_000 }, async (req, res) => {
  if (req.method === 'GET' && req.url === '/api/passkeys/health') {
    return send(res, 200, { available: true });
  }
  if (req.method !== 'POST' || req.headers.origin !== origin.origin) {
    return send(res, 403, { message: 'Open Eventory on its configured address to manage passkeys.' });
  }
  try {
    const token = req.headers.authorization?.match(/^Bearer ([^ ]+)$/)?.[1] ?? '';
    const body = await readBody(req);
    switch (req.url) {
      case '/api/passkeys/enroll/options':
        return send(res, 200, await passkeys.enrollOptions(token));
      case '/api/passkeys/enroll/verify':
        return send(res, 200, await passkeys.enrollVerify(token, body.requestId, body.response));
      case '/api/passkeys/login/options':
        return send(res, 200, await passkeys.loginOptions());
      case '/api/passkeys/login/verify':
        return send(res, 200, await passkeys.loginVerify(body.requestId, body.response));
      case '/api/passkeys/list':
        return send(res, 200, await passkeys.list(token));
      case '/api/passkeys/remove':
        return send(res, 200, await passkeys.remove(token, body.id));
      default:
        return send(res, 404, { message: 'Unknown passkey action.' });
    }
  } catch (error) {
    if (error instanceof PasskeyError) {
      return send(res, error.status, { code: error.code, message: error.message });
    }
    console.error('[passkeys] Request failed:', error instanceof Error ? error.name : 'UnknownError');
    return send(res, 503, { message: 'Passkey sign-in is unavailable. Try again or use your normal login.' });
  }
});

server.listen(port, '127.0.0.1', () => console.log(`Passkey API available for ${origin.origin} (${project}).`));
