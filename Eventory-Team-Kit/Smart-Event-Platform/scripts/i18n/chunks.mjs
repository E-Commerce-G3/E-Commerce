// Splits the untranslated strings into numbered chunks (scripts/i18n/chunks/NN.en.txt, one string per line,
// most-seen areas first) and turns each finished NN.<lang>.txt (same line order, an empty line = not
// translated) into scripts/i18n/<lang>/NN.json.
// node scripts/i18n/chunks.mjs split       → appends .en.txt chunks for what ar/ is still missing (never renumbers)
// node scripts/i18n/chunks.mjs zip [lang]  → checks every NN.<lang>.txt (default ar) against NN.en.txt, writes <lang>/NN.json
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
const dir = join(here, 'chunks');
mkdirSync(dir, { recursive: true });
const SIZE = 150;
const ORDER = ['layouts', 'shared', 'app.routes.ts', 'models', 'data', 'pages/public', 'pages/marketplace', 'pages/auth', 'pages/account',
  'pages/commerce', 'pages/rentals', 'pages/services', 'pages/booking-flow', 'pages/events', 'pages/company', 'pages/provider',
  'pages/delivery', 'pages/admin', 'services', 'pages/ai'];
const area = (f) => {
  const p = f.split('/');
  if (p.includes('layouts')) return 'layouts';
  if (p.includes('shared')) return 'shared';
  if (p.includes('pages')) return 'pages/' + p[p.indexOf('pages') + 1];
  return p[2] ?? f;
};
const lines = (s) => s.replace(/\r/g, '').split('\n').filter((l, i, a) => !(i === a.length - 1 && l === ''));

if (process.argv[2] === 'split') {
  const known = new Set();
  for (const n of readdirSync(join(here, 'ar')).filter((n) => n.endsWith('.json'))) Object.keys(JSON.parse(readFileSync(join(here, 'ar', n), 'utf8'))).forEach((k) => known.add(k));
  const words = new Set(Object.keys(JSON.parse(readFileSync(join(here, 'ar', 'words.json'), 'utf8'))));
  const s = JSON.parse(readFileSync(join(here, 'strings.json'), 'utf8'));
  const todo = [...s.exact, ...s.patterns]
    .filter((x) => !known.has(x.text) && !words.has(x.text) && !x.text.includes('\n'))
    .sort((a, b) => (ORDER.indexOf(area(a.file)) + 99) % 99 - (ORDER.indexOf(area(b.file)) + 99) % 99);
  const start = readdirSync(dir).filter((n) => n.endsWith('.en.txt')).length;
  for (let i = 0; i * SIZE < todo.length; i++) {
    const name = String(start + i + 1).padStart(2, '0');
    writeFileSync(join(dir, `${name}.en.txt`), todo.slice(i * SIZE, (i + 1) * SIZE).map((x) => x.text).join('\n') + '\n');
  }
  console.log(`${todo.length} strings in ${Math.ceil(todo.length / SIZE)} chunks, from ${String(start + 1).padStart(2, '0')}`);
} else if (process.argv[2] === 'zip') {
  const lang = process.argv[3] ?? 'ar';
  mkdirSync(join(here, lang), { recursive: true });
  for (const n of readdirSync(dir).filter((n) => n.endsWith(`.${lang}.txt`)).sort()) {
    const id = n.slice(0, 2);
    const en = lines(readFileSync(join(dir, `${id}.en.txt`), 'utf8'));
    const ar = lines(readFileSync(join(dir, n), 'utf8'));
    if (en.length !== ar.length) {
      console.error(`${id}: ${en.length} English lines but ${ar.length} Arabic lines; not written`);
      continue;
    }
    const holes = (s) => [...s.matchAll(/\{(\d+)\}/g)].map((m) => m[1]).sort().join(',');
    const bad = en.map((e, i) => (ar[i].trim() && holes(e) !== holes(ar[i]) ? `${i + 1}: ${e}` : '')).filter(Boolean);
    if (bad.length) {
      console.error(`${id}: placeholders differ on lines\n  ${bad.join('\n  ')}`);
      continue;
    }
    writeFileSync(join(here, lang, `${id}.json`), JSON.stringify(Object.fromEntries(en.map((e, i) => [e, ar[i].trim()]).filter(([, a]) => a)), null, 1));
    console.log(`${id}: ${en.length} strings`);
  }
}
