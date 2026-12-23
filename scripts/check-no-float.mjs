// NF-PRICE-01: no float in money code. Fails on float(), a float literal and a float type (FloatField, ": float",
// "-> float") in the Python code of backend/booking. Strings and comments are ignored. Migrations are generated and skipped.
// Pattern based, cannot follow data flow. Usage: check-no-float.mjs [--backend <dir>]
import { existsSync, readFileSync } from 'node:fs';
import { isMain, report, walk } from './lib.mjs';

export const RULES = [
  ['float-call', /\bfloat\s*\(/],
  ['float-literal', /(?<![\w.])(?:\d+\.\d*|\.\d+|\d+(?=[eE][+-]?\d))(?:[eE][+-]?\d+)?(?![\w.])/],
  ['float-type', /\bFloatField\b|(?::|->)\s*float\b/],
];

// Blank out comments and strings (keeping the line breaks) so that prose such as "SPEC.md 5.6" is not read as code.
function stripStringsAndComments(text) {
  return text
    .replace(/("""|''')[\s\S]*?\1/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, (m) => ' '.repeat(m.length))
    .replace(/#.*$/gm, '');
}

export function scanMoneyText(text) {
  const hits = [];
  stripStringsAndComments(text).split('\n').forEach((line, i) => {
    for (const [rule, re] of RULES) if (re.test(line)) hits.push({ line: i + 1, rule });
  });
  return hits;
}

export function checkMoneyCode(dir) {
  if (!existsSync(dir)) return [`${dir} does not exist (the check needs the directory it guards)`];
  const problems = [];
  for (const file of walk(dir, ['migrations', '__pycache__']).filter((f) => /\.py$/.test(f))) {
    for (const h of scanMoneyText(readFileSync(file, 'utf8'))) problems.push(`${file}:${h.line} rule ${h.rule}`);
  }
  return problems;
}

if (isMain(import.meta.url)) {
  const a = process.argv.slice(2);
  process.exitCode = report('check-no-float', checkMoneyCode(a.includes('--backend') ? a[a.indexOf('--backend') + 1] : 'backend/booking'));
}
