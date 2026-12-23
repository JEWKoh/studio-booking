import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
test('T-PRC-002: a label must be a whole word', () => {
  assert.match(checkReviewNote('- Criticality: odd (a.ts:1)')[0], /without a label/);
  assert.match(checkReviewNote('- Nitpick: odd (a.ts:1)')[0], /without a label/);
  assert.deepEqual(checkReviewNote('- **Critical**: odd (a.ts:1)\n- Nit (b.ts:2)\n'), []);
});
test('T-PRC-001: the command line exits 0 for a good note and 1 for a bad one', () => {
  const dir = mkdtempSync(join(tmpdir(), 'review-note-'));
  try {
    const good = join(dir, 'good.md');
    const bad = join(dir, 'bad.md');
    writeFileSync(good, '- Required: add a test (a.ts:1)\n');
    writeFileSync(bad, '- Criticality: odd (a.ts:1)\n');
    const run = (f) => spawnSync(process.execPath, ['scripts/check-review-note.mjs', f], { encoding: 'utf8' });
    assert.equal(run(good).status, 0);
    assert.equal(run(bad).status, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
