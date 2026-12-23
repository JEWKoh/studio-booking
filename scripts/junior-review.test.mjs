// NF-PRC-02 (features/quality.feature): the junior-style review at the end of Part 8 is recorded in
// .kiro/specs/part-8-proof/review-junior.md, every finding has a label and a file and line, and every Critical and
// Required finding says it was fixed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { checkReviewNote } from './check-review-note.mjs';

const FILE = join(resolve(import.meta.dirname, '..'), '.kiro/specs/part-8-proof/review-junior.md');

test('T-PRC-003: the junior review is recorded and says how it was done', () => {
  assert.ok(existsSync(FILE), 'review-junior.md exists');
  const text = readFileSync(FILE, 'utf8');
  assert.match(text, /junior-style/i);
  assert.match(text, /NF-PRC-02/);
  assert.match(text, /not run/i, 'the note says what was not run');
});
test('T-PRC-004: every finding has a label and a file and line', () => {
  assert.deepEqual(checkReviewNote(readFileSync(FILE, 'utf8')), []);
});
test('T-PRC-004: every Critical and Required finding says it was fixed', () => {
  const items = readFileSync(FILE, 'utf8').split('\n').filter((l) => /^- (Critical|Required)\b/.test(l));
  for (const l of items) assert.match(l, /Fixed in /, l);
});
