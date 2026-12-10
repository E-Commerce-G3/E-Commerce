// Collects the user-facing English text of the Angular app for the Arabic dictionary (brief 31).
// node scripts/i18n/extract.mjs  → writes scripts/i18n/strings.json: { exact: [...], patterns: [...] }
// - Templates (.html and inline `template:`) are parsed with Angular's own parser: static text and
//   text attributes are exact strings; text with {{ }} becomes a pattern with {0}, {1}… placeholders;
//   quoted strings inside bindings and interpolations ('Sign in', a ? 'Yes' : 'No') are exact strings.
// - TypeScript string literals that look like UI text (messages, labels, titles) are exact strings;
//   template literals with ${} become patterns.
import { parseTemplate } from '@angular/compiler';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const root = join(import.meta.dirname, '..', '..');
const app = join(root, 'src', 'app');
const exact = new Map(); // text → first file
const patterns = new Map();
const ATTRS = new Set(['placeholder', 'aria-label', 'title', 'alt', 'label', 'description', 'subtitle', 'text', 'heading', 'actionLabel', 'noun', 'emptyText']);

const CODE_ATTRS = /^(class|id|type|name|href|routerLink|routerLinkActive|src|srcset|for|role|autocomplete|inputmode|pattern|rel|target|style|method|action|accept|loading|decoding|sizes|lang|dir|tabindex|form|list|min|max|step|width|height|viewBox|d|fill|stroke|xmlns|data-.*|aria-(controls|labelledby|describedby|live|current|hidden|expanded|haspopup|owns)|queryParams|fragment|icon|variant|size|tone|kind|status|key|track|value|ngSrc)$/;
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const hasWords = (s) => /[A-Za-z]{2,}/.test(s);
function looksLikeUi(s) {
  if (!hasWords(s) || s.length > 400) return false;
  if (/^(https?:|mailto:|\/|\.|#|@|data:)/.test(s)) return false;
  if (/^[a-z][a-zA-Z0-9]*$/.test(s)) return false; // identifiers, keys, enum values
  if (/^[a-z0-9-]+(\s[a-z0-9-]+)*$/.test(s) && !/\s/.test(s)) return false;
  if (/[{};<>=]|=>|\$\{|\\n/.test(s)) return false;
  if (/\d(px|rem|em|ms|vh|vw)\b|var\(--|\(hover|pointer:|environment\.|\.api\b|localhost|^[a-z]+\/[a-z]/.test(s)) return false;
  if (/^[\w.-]+\.(ts|html|css|json|png|jpe?g|svg|webp|mjs)$/i.test(s)) return false;
  if (/^(btn|card|badge|alert|field|row|stack|ai-|ui-|is-|has-)/.test(s)) return false; // CSS classes
  if (/^[a-z-]+( [a-z-]+)+$/.test(s) && s.split(' ').every((w) => /-|^(btn|card|badge|row|grid|wide|muted|eyebrow)$/.test(w))) return false;
  return /^[A-Z"“(0-9€$£]/.test(s) || /\s/.test(s);
}
const add = (map, s, file) => {
  const t = norm(s);
  if (t && hasWords(t) && !map.has(t)) map.set(t, file);
};

function walkFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walkFiles(p, out);
    else if ((p.endsWith('.ts') && !p.endsWith('.spec.ts')) || p.endsWith('.html')) out.push(p);
  }
  return out;
}

// ---- Angular template AST ----
function strings(ast, file) {
  // Quoted literals inside an expression AST (ternaries, calls, pipes…).
  if (!ast || typeof ast !== 'object') return;
  if (ast.constructor?.name === 'LiteralPrimitive' && typeof ast.value === 'string') {
    if (looksLikeUi(ast.value)) add(exact, ast.value, file);
    return;
  }
  if (ast.constructor?.name === 'TemplateLiteral') {
    const parts = ast.elements.map((e) => e.text);
    if (ast.expressions.length) add(patterns, parts.map((p, i) => p + (i < ast.expressions.length ? `{${i}}` : '')).join(''), file);
    else if (looksLikeUi(parts.join(''))) add(exact, parts.join(''), file);
  }
  for (const [k, v] of Object.entries(ast)) {
    if (k === 'sourceSpan' || k === 'span' || k === 'nameSpan' || k === 'keySpan' || k === 'valueSpan') continue;
    if (Array.isArray(v)) v.forEach((x) => strings(x, file));
    else if (v && typeof v === 'object') strings(v, file);
  }
}

function visit(nodes, file) {
  for (const n of nodes ?? []) {
    const kind = n.constructor?.name;
    if (kind === 'Text$3' || kind === 'Text') add(exact, n.value, file);
    else if (kind === 'BoundText') {
      const interp = n.value?.ast ?? n.value;
      if (interp?.strings) {
        const s = interp.strings.map((p, i) => p + (i < interp.strings.length - 1 ? `{${i}}` : '')).join('');
        const bare = norm(interp.strings.join(''));
        if (bare && hasWords(bare)) add(patterns, s, file);
        interp.expressions?.forEach((e) => strings(e, file));
      }
    }
    // Static attributes and component inputs (note="…", intro="…"), except the ones that hold code.
    if (n.attributes) for (const a of n.attributes) if ((ATTRS.has(a.name) || !CODE_ATTRS.test(a.name)) && looksLikeUi(a.value) && /^[A-Z]|\s/.test(a.value)) add(exact, a.value, file);
    if (n.inputs) for (const i of n.inputs) strings(i.value, file);
    if (n.outputs) for (const o of n.outputs) strings(o.handler, file);
    for (const key of ['children', 'branches', 'cases', 'groups', 'expression']) {
      const v = n[key];
      if (Array.isArray(v)) visit(v, file);
      else if (v && key === 'expression') strings(v, file);
    }
    if (n.empty) visit([n.empty], file);
    if (n.placeholder) visit([n.placeholder], file);
    if (n.loading) visit([n.loading], file);
    if (n.error) visit([n.error], file);
  }
}

function template(src, file) {
  const parsed = parseTemplate(src, file, { preserveWhitespaces: false });
  visit(parsed.nodes, file);
}

// ---- TypeScript ----
function tsFile(src, file) {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
  const skip = (node) => {
    const p = node.parent;
    if (!p) return false;
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p)) return true;
    if (ts.isPropertyAssignment(p) && p.name === node) return true;
    if (ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && ['selector', 'templateUrl', 'styleUrl', 'styleUrls', 'styles', 'path', 'redirectTo', 'link', 'icon', 'route', 'loadComponent', 'type', 'kind', 'status', 'value', 'code', 'tool', 'key', 'id', 'resource', 'href', 'image', 'query'].includes(p.name.text)) return true;
    if (ts.isElementAccessExpression(p) || ts.isCaseClause(p)) return true;
    if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken].includes(p.operatorToken.kind)) return true;
    if (ts.isCallExpression(p) && /^(inject|import|require|querySelector|getElementById|getItem|setItem|removeItem|get|set|has|addEventListener|removeEventListener|includes|startsWith|endsWith|split|join|replace|test|match|params|append|delete|post|put|call|events|plan|navigate|navigateByUrl)$/.test(p.expression.name?.text ?? p.expression.text ?? '') && !/^(set)$/.test(p.expression.name?.text ?? '')) return true;
    return false;
  };
  const walk = (node) => {
    // Inline templates go through the Angular parser instead.
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) && node.name.text === 'template' && (ts.isNoSubstitutionTemplateLiteral(node.initializer) || ts.isStringLiteral(node.initializer))) {
      template(node.initializer.text, file);
      return;
    }
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) && node.name.text === 'styles') return;
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && !skip(node) && looksLikeUi(node.text)) add(exact, node.text, file);
    if (ts.isTemplateExpression(node) && !skip(node)) {
      const parts = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)];
      const s = parts.map((p, i) => p + (i < node.templateSpans.length ? `{${i}}` : '')).join('');
      if (hasWords(parts.join('')) && looksLikeUi(parts.join(' ').trim() || 'x')) add(patterns, s, file);
    }
    ts.forEachChild(node, walk);
  };
  walk(sf);
}

for (const file of walkFiles(app)) {
  const rel = relative(root, file).replace(/\\/g, '/');
  if (/\/dev\/|page-directory|\.sample[-]data|sample[-]data\.ts|i18n\/[a-z]{2}-dictionary|i18n\/translator/.test(rel)) continue;
  const src = readFileSync(file, 'utf8');
  try {
    if (file.endsWith('.html')) template(src, rel);
    else tsFile(src, rel);
  } catch (e) {
    console.error('skip', rel, e.message);
  }
}
// index.html <title>
add(exact, 'Eventory', 'src/index.html');

const out = {
  exact: [...exact].map(([text, file]) => ({ text, file })),
  patterns: [...patterns]
    .map(([text, file]) => ({ text: norm(text), file }))
    .filter((p) => /\{\d\}/.test(p.text) && hasWords(p.text.replace(/\{\d\}/g, ''))),
};
writeFileSync(join(import.meta.dirname, 'strings.json'), JSON.stringify(out, null, 1));
console.log(`exact ${out.exact.length}, patterns ${out.patterns.length}`);
