// NF-UX-01 (SPEC.md 4.10, D-85, D-87): no visitor-visible source string says demo or one of its relatives.
// Usage: check-no-demo-text.mjs [dir]   default frontend (reads <dir>/src and <dir>/public*)
//
// What is read (visible text): string literals and template text of the non-spec .ts and .js files, the text and the
// attribute values of the .html files (page titles and meta tags included), and the .xml and .txt files of public*/.
// What is not read: comments, import and export paths, class, id, for, href, src and rel attributes, Angular bindings
// ([x]="...", (x)="...", *x="..."), {{ interpolations }}, @if/@for headers, ${ } holes, spec files, src/testing and
// identifiers (DemoBookingApi, DEMO_MODE, a property called demo). Pattern based: it cannot follow data flow, so a
// string built from pieces at run time is not seen.
// Banned (case-insensitive): demo, SAMPLE RATES, fictional, fake, not real, made up.
//
// ALLOW is the whole allow list. An entry removes the exact text from a string before the check; the rest of the
// string is still checked, so "kc.demo.v1 is a demo key" fails. Add an entry only with a reason and a DECISIONS.md entry.
// T-UX-006 (check-no-demo-text.test.mjs) runs this check on the real tree, because .github/workflows is not edited
// in Part 9 (D-85): the check runs wherever node --test "scripts/*.test.mjs" runs.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain, report, walk } from './lib.mjs';

export const ALLOW = [
  {
    text: 'kc.demo.v1',
    reason: 'D-87: the localStorage key name is stored data and cannot be renamed; the Privacy page lists it verbatim (SPEC.md 5.10).',
  },
  {
    file: /core\/api\/demo-rates\.ts$/,
    text: 'SAMPLE RATES: not real, for display only; the studio charges SGD',
    reason: 'The API label field of the generated rates data (D-85): the UI writes its own estimate line and never renders this label.',
  },
  {
    file: /core\/api\/demo-seed\.ts$/,
    text: "The six fictional classes (SPEC.md 5.7) and the three sample discount codes (SPEC.md 5.6). The seed command and DemoBookingApi both read this file, so the Django database and the demo hold the same content. Original text written for this project; prices and sizes are design values of a fictional studio.",
    reason: 'The top-level description of the generated seed data (D-86): it is a note for developers, no page renders it.',
  },
];

const BANNED = /demo|sample rates|fictional|\bfake\b|not real|made up/i;
const ALLOW_RES = ALLOW.map((a) => ({ file: a.file, re: new RegExp(`(?<![\\w.-])${a.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w.-])`, 'g') }));
// A constant name such as DEMO_MODE (an injection token description) is an identifier, not visible text.
const IDENTIFIER = /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g;

const blank = (s) => s.replace(/[^\n]/g, ' ');

// Blank out what is not visible text of an Angular template or an html file (offsets and line breaks are kept).
function blankMarkup(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/\{\{[\s\S]*?\}\}/g, blank)
    .replace(/\$\{[^}]*\}/g, blank)
    .replace(/@(?:if|for|else if|switch|case)\s*\([^)]*\)/g, blank)
    .replace(/(?<=\s)(?:\[[^\]\s]+\]|\([^)\s]+\)|\*[\w]+|\[\([^)\s]+\)\])\s*=\s*(?:"[^"]*"|'[^']*')/g, blank)
    .replace(/(?<=\s)(?:class|id|for|href|src|rel|routerLink)\s*=\s*(?:"[^"]*"|'[^']*')/g, blank);
}

function hitsOf(text, firstLine, file = '') {
  const hits = [];
  let t = text.replace(IDENTIFIER, blank);
  for (const a of ALLOW_RES) if (!a.file || a.file.test(file)) t = t.replace(a.re, blank);
  for (const m of t.matchAll(new RegExp(BANNED.source, 'gi'))) {
    const line = firstLine + (t.slice(0, m.index).match(/\n/g) ?? []).length;
    const start = t.lastIndexOf('\n', m.index) + 1;
    const end = t.indexOf('\n', m.index);
    if (hits.some((h) => h.line === line)) continue;
    hits.push({ line, text: t.slice(start, end === -1 ? undefined : end).trim() });
  }
  return hits;
}

// The string literals and template literals of a TypeScript or JavaScript text, with comments and module paths left out.
export function literalsOf(text) {
  const out = [];
  let i = 0;
  let line = 1;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && next === '/') { while (i < n && text[i] !== '\n') i++; continue; }
    if (c === '/' && next === '*') {
      i += 2;
      while (i < n && !(text[i] === '*' && text[i + 1] === '/')) { if (text[i] === '\n') line++; i++; }
      i += 2;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      const startLine = line;
      const before = text.slice(Math.max(0, i - 40), i);
      const modulePath = /(?:\bfrom|\bimport\s*\(?|\brequire\s*\()\s*$/.test(before);
      let j = i + 1;
      let depth = 0;
      while (j < n) {
        const d = text[j];
        if (d === '\\') { if (text[j + 1] === '\n') line++; j += 2; continue; }
        if (d === '\n') line++;
        if (c === '`' && d === '$' && text[j + 1] === '{') { depth++; j += 2; continue; }
        if (c === '`' && depth > 0 && d === '}') { depth--; j++; continue; }
        if (depth === 0 && d === c) break;
        if (c !== '`' && d === '\n') break;
        j++;
      }
      if (!modulePath) out.push({ line: startLine, value: text.slice(i + 1, j) });
      i = j + 1;
      continue;
    }
    i++;
  }
  return out;
}

export function scanSource(name, text) {
  const hits = [];
  for (const lit of literalsOf(text)) hits.push(...hitsOf(blankMarkup(lit.value), lit.line, name));
  return hits;
}

export function scanHtml(name, text) {
  return hitsOf(blankMarkup(text), 1, name);
}

export function scanPlain(name, text) {
  return hitsOf(text, 1, name);
}

export function checkFile(file, text) {
  if (/\.(ts|js)$/.test(file)) return scanSource(file, text);
  if (/\.html$/.test(file)) return scanHtml(file, text);
  return scanPlain(file, text);
}

export function checkDir(dir) {
  if (!existsSync(join(dir, 'src'))) return [`${dir}/src does not exist (the check needs the directory it guards)`];
  const problems = [];
  const files = walk(dir, ['node_modules', '.git', 'dist', '.angular', 'e2e', 'testing']).filter((f) => {
    const rel = f.slice(dir.length + 1).replace(/\\/g, '/');
    if (/\.spec\.ts$|\.d\.ts$/.test(rel)) return false;
    if (rel.startsWith('src/')) return /\.(ts|html)$/.test(rel);
    if (rel.startsWith('public')) return /\.(html|js|xml|txt)$/.test(rel);
    return false;
  });
  for (const file of files) {
    for (const h of checkFile(file, readFileSync(file, 'utf8'))) problems.push(`${file}:${h.line} visible text has a banned word: ${h.text.slice(0, 100)}`);
  }
  return problems;
}

if (isMain(import.meta.url)) process.exitCode = report('check-no-demo-text', checkDir(process.argv[2] ?? 'frontend'));
