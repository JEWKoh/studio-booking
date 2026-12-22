// NF-DB-02: no SQL built from strings in the backend. Fails on raw(), RawSQL, extra(), RunSQL, formatted cursor.execute
// and SQL keywords inside f-strings, % formatting, .format and concatenation, unless listed in
// scripts/raw-sql-allowlist.json with a DECISIONS.md ref (starts empty). Pattern based, cannot follow data flow.
// Usage: check-no-raw-sql.mjs [--backend <dir>] [--allowlist <file>]
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain, report } from './lib.mjs';
import { scanDir, loadAllowlist } from './check-no-unsafe-html.mjs';

const SQL = '(?:SELECT\\b[^\'"]*\\bFROM|INSERT\\s+INTO|UPDATE\\s+\\w+\\s+SET|DELETE\\s+FROM|DROP\\s+TABLE|ALTER\\s+TABLE)';
export const RULES = [
  ['raw-call', /\.raw\s*\(/],
  ['RawSQL', /\bRawSQL\b/],
  ['extra-call', /\.extra\s*\(/],
  ['RunSQL', /\bRunSQL\b/],
  ['execute-formatted', /\.execute(?:many)?\s*\(\s*(?:f['"]|['"][^'"]*['"]\s*(?:%|\+|\.format\b)|[A-Za-z_]\w*\s*[,)])/],
  ['sql-in-fstring', new RegExp(`\\bf(['"])[^'"]*${SQL}`, 'i')],
  ['sql-formatted', new RegExp(`['"][^'"]*${SQL}[^'"]*['"]\\s*(?:%|\\+|\\.format\\b)`, 'i')],
];

export function checkBackend(dir, allowlist = []) {
  return scanDir(dir, RULES, /\.py$/, allowlist);
}

if (isMain(import.meta.url)) {
  const a = process.argv.slice(2);
  const opt = (n, d) => (a.includes(n) ? a[a.indexOf(n) + 1] : d);
  const allow = loadAllowlist(opt('--allowlist', join(dirname(fileURLToPath(import.meta.url)), 'raw-sql-allowlist.json')));
  process.exitCode = report('check-no-raw-sql', checkBackend(opt('--backend', 'backend'), allow));
}
