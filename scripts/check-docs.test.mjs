import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDocs } from './check-docs.mjs';

const good = ['Last completed Part: 0', 'Branch: x. Pull request: y', 'Next step: z', 'Open problems: none'].join('\n') + '\n';

test('T-CI-003: passes with four lines and Pull request on the Branch line', () => {
  assert.deepEqual(checkDocs(good), []);
});
test('T-CI-004: passes at exactly 25 lines and fails at 26', () => {
  const pad = (n) => good + 'x\n'.repeat(n - 4);
  assert.deepEqual(checkDocs(pad(25)), []);
  assert.match(checkDocs(pad(26))[0], /max-lines/);
});
test('T-CI-005: names each missing line', () => {
  for (const start of ['Last completed Part:', 'Next step:', 'Open problems:', 'Branch:']) {
    const text = good.split('\n').filter((l) => !l.startsWith(start)).join('\n');
    assert.ok(checkDocs(text).some((p) => p.includes(start)), start);
  }
});
test('T-CI-005: fails when Branch has no Pull request', () => {
  assert.match(checkDocs(good.replace('Pull request', 'PR'))[0], /branch-pull-request/);
});
test('T-CI-005: requires the line to START with the text', () => {
  assert.ok(checkDocs(good.replace('Next step:', ' Next step:')).length > 0);
});
test('T-CI-005: fails on an empty file', () => {
  assert.equal(checkDocs('').length, 4);
});
