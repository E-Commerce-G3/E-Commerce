#!/usr/bin/env node
// Idempotent category seed for Ruaa's Administration API (P7). Dry run by default.
//
//   node scripts/seed-categories.mjs           # show what would be created
//   node scripts/seed-categories.mjs --apply   # create only the missing categories
//
// Matching is by type plus case- and space-normalized name. Existing records are never updated,
// renamed or deleted, and their IDs are kept. Run --apply only with Ruaa's approval and after
// saving a backup (the dry run prints one as JSON with --backup <file>).
import { writeFileSync } from 'node:fs';

const API = 'https://6b1837b4130972d84bdd260d.mockapi.io/categories';

// Product categories: the seven equipment groups in the project brief, section 4.
// Service categories: the Eventory catalog taxonomy selected by P7 on 2026-12-09 (AGENTS.md).
// The brief's venue and catering groups are separate resources (venues, catering), not categories.
export const APPROVED = [
  ['product', 'Furniture & Venue Setup'],
  ['product', 'Sound & Lighting'],
  ['product', 'Screens & Display'],
  ['product', 'Stages/Platforms/Exhibition'],
  ['product', 'Decoration & Styling'],
  ['product', 'Photography & Documentation'],
  ['product', 'Other'],
  ['service', 'Event Planning & Coordination'],
  ['service', 'Photography & Videography'],
  ['service', 'Decoration & Styling'],
  ['service', 'Sound & Lighting'],
  ['service', 'Music & Entertainment'],
  ['service', 'Floral Design'],
  ['service', 'Invitations & Stationery'],
  ['service', 'Makeup & Beauty'],
  ['service', 'Transportation'],
  ['service', 'Staffing & Security'],
  ['service', 'Other Services'],
  // Integration 2026-12-09 (Ahmad, P1): delivery providers partner with companies (AGENTS.md).
  ['service', 'Delivery'],
];

const normalize = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const backup = args.includes('--backup') ? args[args.indexOf('--backup') + 1] : null;

const response = await fetch(API, { signal: AbortSignal.timeout(15000) });
if (!response.ok) {
  console.error(`Could not read categories (HTTP ${response.status}). Nothing was changed.`);
  process.exit(1);
}
const existing = await response.json();
if (backup) writeFileSync(backup, JSON.stringify(existing, null, 2));

const byKey = new Map();
for (const category of existing) {
  const key = category.type + '|' + normalize(category.name);
  byKey.set(key, [...(byKey.get(key) ?? []), category]);
}

const missing = [];
console.log(`Existing records: ${existing.length}. Approved categories: ${APPROVED.length}.\n`);
for (const [type, name] of APPROVED) {
  const matches = byKey.get(type + '|' + normalize(name)) ?? [];
  if (matches.length > 1) console.log(`DUPLICATE ${type} "${name}": ids ${matches.map((c) => c.id).join(', ')} (report to Ruaa)`);
  else if (matches.length === 1) console.log(`keep      ${type} "${name}" (id ${matches[0].id})`);
  else {
    console.log(`create    ${type} "${name}"`);
    missing.push({ name, type, image: '', description: '' });
  }
}
const approvedKeys = new Set(APPROVED.map(([type, name]) => type + '|' + normalize(name)));
for (const category of existing) {
  if (!approvedKeys.has(category.type + '|' + normalize(category.name))) {
    console.log(`unlisted  ${category.type} "${category.name}" (id ${category.id}) - left unchanged`);
  }
}

if (!missing.length) {
  console.log('\nNothing to create.');
} else if (!apply) {
  console.log(`\nDry run: ${missing.length} would be created. Re-run with --apply after approval.`);
} else {
  for (const category of missing) {
    const created = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(category),
      signal: AbortSignal.timeout(15000),
    });
    if (!created.ok) {
      console.error(`Stopped: creating "${category.name}" failed (HTTP ${created.status}). Re-run to continue; it skips existing names.`);
      process.exit(1);
    }
    console.log(`created   ${category.type} "${category.name}" (id ${(await created.json()).id})`);
  }
}
