// Russian (brief 31, second language): turns each finished chunks/NN.ru.txt (same line order as NN.en.txt)
// into ru/NN.json keyed by the English text, so later renumbering of the chunks can't misalign it.
// Before writing it checks every line pair for drift: placeholders, digits, the Latin words that must stay
// (Eventory, AI, JOD…), emails, and the trailing ? … : ·. Several bad lines in a row means a line was
// skipped or merged: the chunk is not written.
// node scripts/i18n/ru-zip.mjs           → writes ru/NN.json for every clean chunk and reports coverage
// node scripts/i18n/ru-zip.mjs --missing → also writes ru-missing.json (strings.json texts with no Russian)
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = import.meta.dirname;
const chunks = join(here, 'chunks');
const out = join(here, 'ru');
mkdirSync(out, { recursive: true });
const lines = (s) => s.replace(/\r/g, '').split('\n').filter((l, i, a) => !(i === a.length - 1 && l === ''));
const KEEP = /\b(Eventory|AI|JOD|USD|MockAPI|Stripe|Face ID|Google|PDF|CSV|SVG|ID|QR|URL|API)\b|[\w.+-]+@[\w-]+\.[\w.]+|m²/g;
const sig = (s) => ({
  holes: [...s.matchAll(/\{(\d+)\}/g)].map((m) => m[1]).sort().join(','),
  digits: (s.replace(/\{\d+\}/g, '').match(/\d+/g) ?? []).join(','),
  keep: [...new Set(s.match(KEEP) ?? [])].sort().join(','),
  end: (s.trim().match(/[?…:·]$/) ?? [''])[0],
});

let total = 0;
for (const name of readdirSync(chunks).filter((n) => n.endsWith('.ru.txt')).sort()) {
  const id = name.slice(0, 2);
  const en = lines(readFileSync(join(chunks, `${id}.en.txt`), 'utf8'));
  const ru = lines(readFileSync(join(chunks, name), 'utf8'));
  if (en.length !== ru.length) {
    console.error(`${id}: ${en.length} English lines but ${ru.length} Russian lines; not written`);
    continue;
  }
  const bad = [];
  let run = 0;
  let drift = false;
  en.forEach((e, i) => {
    if (!ru[i].trim()) return;
    const a = sig(e);
    const b = sig(ru[i]);
    const why = ['holes', 'digits', 'keep', 'end'].filter((k) => a[k] !== b[k]);
    if (why.length) {
      bad.push(`${i + 1} [${why.join(',')}]: ${e}  →  ${ru[i]}`);
      run++;
      if (run >= 3) drift = true;
    } else run = 0;
  });
  if (bad.some((b) => b.includes('[holes')) || drift) {
    console.error(`${id}: ${drift ? 'lines look shifted' : 'placeholders differ'}; not written\n  ${bad.join('\n  ')}`);
    continue;
  }
  if (bad.length) console.warn(`${id}: check\n  ${bad.join('\n  ')}`);
  const data = Object.fromEntries(en.map((e, i) => [e, ru[i].trim()]).filter(([, r]) => r));
  writeFileSync(join(out, `${id}.json`), JSON.stringify(data, null, 1));
  total += Object.keys(data).length;
}

const known = new Set();
for (const n of readdirSync(out).filter((n) => n.endsWith('.json'))) Object.keys(JSON.parse(readFileSync(join(out, n), 'utf8'))).forEach((k) => known.add(k.replace(/\s+/g, ' ').trim()));
const s = JSON.parse(readFileSync(join(here, 'strings.json'), 'utf8'));
const all = [...s.exact, ...s.patterns];
const missing = all.filter((x) => !known.has(x.text.replace(/\s+/g, ' ').trim()));
if (process.argv.includes('--missing') && existsSync(here)) writeFileSync(join(here, 'ru-missing.json'), JSON.stringify(missing, null, 1));
console.log(`written now ${total}; Russian known ${known.size}; strings.json ${all.length}; missing ${missing.length}`);
