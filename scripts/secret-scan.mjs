// NF-CI-06: fail on a string that matches a listed token or key pattern in any tracked file.
// Prints file, line and rule name, never the matched text. The list is short on purpose and
// finds only these shapes (DECISIONS.md D-27); it is not a replacement for a mature scanner.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isMain, report } from './lib.mjs';

export const RULES = [
  ['aws-access-key-id', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['github-token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ['github-fine-grained-token', /\bgithub_pat_[A-Za-z0-9_]{50,}\b/],
  ['private-key-block', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ['slack-token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['google-api-key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['stripe-live-key', /\b[sr]k_live_[0-9A-Za-z]{16,}\b/],
  ['npm-token', /\bnpm_[A-Za-z0-9]{36}\b/],
  ['django-secret-key-literal', /\bSECRET_KEY\s*=\s*['"][^'"\s]{20,}['"]/],
  ['password-literal', /\b(?:password|passwd|secret|api_?key|token)\s*[:=]\s*['"][^'"\s$<{]{12,}['"]/i],
];

export function scanText(text) {
  const hits = [];
  text.split('\n').forEach((line, i) => {
    for (const [rule, re] of RULES) if (re.test(line)) hits.push({ line: i + 1, rule });
  });
  return hits;
}

export function isSkipped(path) {
  return path === '.local' || path.startsWith('.local/') || path.includes('/.local/');
}

export function scanFiles(files, read = (f) => readFileSync(f)) {
  const problems = [];
  for (const file of files) {
    if (isSkipped(file)) continue;
    const buf = read(file);
    if (buf.includes(0)) continue; // binary
    for (const h of scanText(buf.toString('utf8'))) problems.push(`${file}:${h.line} rule ${h.rule}`);
  }
  return problems;
}

if (isMain(import.meta.url)) {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  process.exitCode = report('secret-scan', scanFiles(files));
}
