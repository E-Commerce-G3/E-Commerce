// `npm run dev`: starts the AI server (port 3100) and `ng serve` together; Ctrl+C stops both.
// Extra arguments go to ng serve, e.g. `npm run dev -- --port 4310`.
// Set AI_SERVER_PORT to run a second copy next to the first (both processes read it).
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const children = [];

function start(label, command, args, useShell = false, optional = false) {
  // Windows needs a shell for npx (a .cmd file); pass one command string then.
  const child = useShell
    ? spawn([command, ...args].join(' '), { cwd: root, stdio: ['inherit', 'pipe', 'pipe'], shell: true })
    : spawn(command, args, { cwd: root, stdio: ['inherit', 'pipe', 'pipe'] });
  const prefix = (stream, out) =>
    stream.on('data', (chunk) => {
      for (const line of chunk.toString().split(/\r?\n/)) if (line) out.write(`[${label}] ${line}\n`);
    });
  prefix(child.stdout, process.stdout);
  prefix(child.stderr, process.stderr);
  child.on('exit', (code) => {
    console.log(`[${label}] exited with code ${code}`);
    if (!optional) stopAll(code ?? 0); // an optional helper (Stripe) stopping leaves the app running
  });
  children.push(child);
}

let stopping = false;
function stopAll(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null) {
      if (isWindows) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      else child.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(code), 500);
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

// Stripe test checkout: only when .env.local (git-ignored) holds a test key; otherwise the payment page
// hides the Stripe option and card / cash on delivery still work.
const envFile = join(root, '.env.local');
if (existsSync(envFile) && /^STRIPE_SECRET_KEY=sk_test_/m.test(readFileSync(envFile, 'utf8'))) {
  start('stripe', process.execPath, ['--env-file=.env.local', 'server/stripe/main.mts'], false, true);
}

// --watch restarts the AI server when a server file changes.
start('ai', process.execPath, ['--watch', 'server/main.ts']);
const ngArgs = process.argv.slice(2).filter((a) => /^[\w.:=/-]+$/.test(a));
start('ng', 'npx', ['ng', 'serve', ...ngArgs], isWindows);
