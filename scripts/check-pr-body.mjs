// NF-CI-03: pull request description has at most 10 lines, one "Noticed, not changed:" line and one "Skipped:" line.
// Usage: check-pr-body.mjs --event <event.json> | --body-file <file>
// The description is read from a file, never interpolated into a shell command.
import { readFileSync } from 'node:fs';
import { isMain, report } from './lib.mjs';

export const MAX_LINES = 10;

export function checkPrBody(body) {
  if (typeof body !== 'string' || body.trim() === '') {
    return ['rule missing-description: the pull request description is missing or empty'];
  }
  const text = body.replace(/\r\n/g, '\n').replace(/\n+$/, '');
  const lines = text.split('\n');
  const problems = [];
  if (lines.length > MAX_LINES) problems.push(`rule max-lines: ${lines.length} lines, at most ${MAX_LINES} allowed`);
  for (const start of ['Noticed, not changed:', 'Skipped:']) {
    const n = lines.filter((l) => l.startsWith(start)).length;
    if (n !== 1) problems.push(`rule one-line: ${n} lines start with "${start}", exactly 1 required`);
  }
  return problems;
}

export function bodyFromEvent(event) {
  return event?.pull_request?.body ?? null;
}

if (isMain(import.meta.url)) {
  const [flag, file] = process.argv.slice(2);
  let body = null;
  if (flag === '--event') body = bodyFromEvent(JSON.parse(readFileSync(file, 'utf8')));
  else if (flag === '--body-file') body = readFileSync(file, 'utf8');
  else console.error('usage: check-pr-body.mjs --event <event.json> | --body-file <file>');
  process.exitCode = report('check-pr-body', checkPrBody(body));
}
