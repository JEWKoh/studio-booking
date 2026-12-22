// NF-SEC-03: fail on unsafe HTML sinks in the Angular code and in the Django code.
// Usage: check-no-unsafe-html.mjs [--frontend <dir>] [--backend <dir>] [--allowlist <file>]
// Defaults: frontend/src, backend, scripts/unsafe-html-allowlist.json (starts empty; every entry needs a DECISIONS.md ref).
// Pattern based: it finds these shapes only and cannot follow data flow.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain, report, walk } from './lib.mjs';

export const FRONTEND_RULES = [
  ['bind-innerHTML', /\[(?:inner|outer)HTML\]/],
  ['bypassSecurityTrust', /\bbypassSecurityTrust(?:Html|Script|Style|Url|ResourceUrl)\b/],
  ['innerHTML', /\binnerHTML\b/],
  ['outerHTML', /\bouterHTML\b/],
  ['insertAdjacentHTML', /\binsertAdjacentHTML\b/],
  ['document-write', /\bdocument\s*\.\s*write(?:ln)?\s*\(/],
  ['eval', /\beval\s*\(/],
  ['new-Function', /\bnew\s+Function\s*\(/],
  ['nativeElement-write', /\bnativeElement\s*\.\s*(?:textContent|innerText|innerHTML|outerHTML|src|href|srcdoc|style\s*\.\s*cssText)\s*=(?!=)/],
];

export const BACKEND_RULES = [
  ['mark_safe', /\bmark_safe\b/],
  ['SafeString', /\bSafeString\b/],
  ['safe-filter', /\|\s*safe\b/],
  ['autoescape-off', /\{%\s*autoescape\s+off\b/],
  // format_html whose first argument is not a plain string literal, or a literal built with f-string, %, .format or +
  ['format_html-variable', /\bformat_html\s*\(\s*(?!['"])/],
  ['format_html-built-string', /\bformat_html\s*\(\s*(?:f['"]|['"][^'"]*['"]\s*(?:%|\+|\.format\b))/],
];

const FRONTEND_EXT = /\.(?:ts|html|js|mjs)$/;
const BACKEND_EXT = /\.(?:py|html|txt)$/;

export function scanText(text, rules) {
  const hits = [];
  text.split('\n').forEach((line, i) => {
    for (const [rule, re] of rules) if (re.test(line)) hits.push({ line: i + 1, rule });
  });
  return hits;
}

export function scanDir(dir, rules, ext, allowlist = []) {
  if (!existsSync(dir)) return [`${dir} does not exist (the check needs the directory it guards)`];
  const problems = [];
  for (const file of walk(dir).filter((f) => ext.test(f))) {
    for (const h of scanText(readFileSync(file, 'utf8'), rules)) {
      if (allowlist.some((a) => a.file === file && a.rule === h.rule && a.ref)) continue;
      problems.push(`${file}:${h.line} rule ${h.rule}`);
    }
  }
  return problems;
}

export function loadAllowlist(path) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [];
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (name, dflt) => (args.includes(name) ? args[args.indexOf(name) + 1] : dflt);
  const allow = loadAllowlist(opt('--allowlist', join(dirname(fileURLToPath(import.meta.url)), 'unsafe-html-allowlist.json')));
  const problems = [
    ...scanDir(opt('--frontend', 'frontend/src'), FRONTEND_RULES, FRONTEND_EXT, allow),
    ...scanDir(opt('--backend', 'backend'), BACKEND_RULES, BACKEND_EXT, allow),
  ];
  process.exitCode = report('check-no-unsafe-html', problems);
}
