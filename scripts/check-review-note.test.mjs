import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkReviewNote } from './check-review-note.mjs';

test('T-PRC-001: every finding has a label and a file and line', () => {
  const note = '# Review of Part 1\n\n- Critical: no limit on bookings (backend/api/views.py:42)\n- Nit: spacing in frontend/src/app/app.ts:7-9\n1. Required: fix `scripts/a.mjs:3`\n';
  assert.deepEqual(checkReviewNote(note), []);
});
test('T-PRC-002: a finding without a label fails', () => {
  assert.match(checkReviewNote('- looks odd (a.ts:1)')[0], /without a label/);
});
test('T-PRC-002: a finding without file and line fails', () => {
  assert.match(checkReviewNote('- Required: add a test')[0], /without a file and line/);
  assert.ok(checkReviewNote('- Required: see a.ts').length > 0);
});
test('T-PRC-002: a note with no findings must say so', () => {
  assert.equal(checkReviewNote('# Review').length, 1);
  assert.deepEqual(checkReviewNote('# Review\n\nNo findings.\n'), []);
});
