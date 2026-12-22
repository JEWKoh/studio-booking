// NF-CI-02: PROGRESS.md has at most 25 lines and four required lines.
import { readFileSync } from 'node:fs';
import { isMain, report, lineCount } from './lib.mjs';

export const MAX_LINES = 25;

export function checkDocs(text) {
  const problems = [];
  const lines = text === '' ? [] : (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n');
  if (lineCount(text) > MAX_LINES) {
    problems.push(`rule max-lines: PROGRESS.md has ${lineCount(text)} lines, at most ${MAX_LINES} allowed`);
  }
  for (const start of ['Last completed Part:', 'Next step:', 'Open problems:']) {
    if (!lines.some((l) => l.startsWith(start))) problems.push(`rule required-line: no line starts with "${start}"`);
  }
  const branch = lines.filter((l) => l.startsWith('Branch:'));
  if (branch.length === 0) problems.push('rule required-line: no line starts with "Branch:"');
  else if (!branch.some((l) => l.includes('Pull request'))) {
    problems.push('rule branch-pull-request: the "Branch:" line does not contain "Pull request"');
  }
  return problems;
}

if (isMain(import.meta.url)) {
  const file = process.argv[2] ?? 'PROGRESS.md';
  process.exitCode = report('check-docs', checkDocs(readFileSync(file, 'utf8')));
}
