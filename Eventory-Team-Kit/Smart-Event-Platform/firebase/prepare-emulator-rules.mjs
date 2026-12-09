#!/usr/bin/env node
// Writes firebase/.emulator-rules.json for local emulator tests only (git-ignored).
//
// database.rules.json is the exact copy of the live eventory-jo rules. The live engine accepts the
// email pattern's `\s`, but the Database emulator (firebase-tools 15.38.1) rejects it with
// "Illegal regular expression, 'whitespacechar' not found". The emulator copy replaces only that
// pattern with an equivalent one it can compile; every other rule is unchanged.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const live = readFileSync(join(here, 'database.rules.json'), 'utf8');
const livePattern = String.raw`/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/`;
const emulatorPattern = '/^[^@ ]+@[^@ ]+[.][^@ ]+$/';
if (!live.includes(livePattern)) {
  console.error('The live email pattern changed; update prepare-emulator-rules.mjs before testing.');
  process.exit(1);
}
writeFileSync(join(here, '.emulator-rules.json'), live.replace(livePattern, emulatorPattern));
console.log('Wrote firebase/.emulator-rules.json (emulator only).');
