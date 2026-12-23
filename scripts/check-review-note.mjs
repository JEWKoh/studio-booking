// NF-PRC-01: a review note has a label (Critical, Required, Optional, Nit) and a file and line on every finding.
// Usage: check-review-note.mjs <note.md>
// A finding is a list item ("- ", "* " or "1. "). A note with no findings must say "No findings." on its own line.
import { readFileSync } from 'node:fs';
import { isMain, report } from './lib.mjs';

export const LABELS = ['Critical', 'Required', 'Optional', 'Nit'];
const FILE_LINE = /[\w@./-]+\.[A-Za-z0-9]+:\d+(?:-\d+)?/;

export function checkReviewNote(text) {
  const problems = [];
  const lines = text.split('\n');
  const items = lines.map((l, i) => ({ l, n: i + 1 })).filter(({ l }) => /^\s*(?:[-*]|\d+\.)\s+/.test(l));
  for (const { l, n } of items) {
    const body = l.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').replace(/^[*_`[]+/, '');
    if (!LABELS.some((lab) => new RegExp(`^${lab}(?![A-Za-z])`).test(body))) problems.push(`line ${n}: finding without a label (${LABELS.join(', ')})`);
    if (!FILE_LINE.test(l)) problems.push(`line ${n}: finding without a file and line (path:number)`);
  }
  if (items.length === 0 && !lines.some((l) => l.trim() === 'No findings.')) {
    problems.push('the note has no findings and no "No findings." line');
  }
  return problems;
}

if (isMain(import.meta.url)) {
  process.exitCode = report('check-review-note', checkReviewNote(readFileSync(process.argv[2], 'utf8')));
}
