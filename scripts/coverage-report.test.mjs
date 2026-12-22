import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverageReport, TARGETS } from './coverage-report.mjs';

test('T-TST-003: targets are 90, 80 and 70', () => {
  assert.deepEqual(TARGETS, { domain: 90, api: 80, ui: 70 });
});
test('T-TST-003: exactly at the target passes, just below fails', () => {
  assert.deepEqual(coverageReport([{ package: 'd', kind: 'domain', covered: 90, total: 100 }]).problems, []);
  const r = coverageReport([{ package: 'd', kind: 'domain', covered: 899, total: 1000 }]);
  assert.match(r.problems[0], /d 89\.9 percent is below the target 90/);
});
test('T-TST-004: prints one line per package', () => {
  const r = coverageReport([{ package: 'a', kind: 'api', covered: 80, total: 100 }, { package: 'u', kind: 'ui', covered: 69, total: 100 }]);
  assert.equal(r.lines.length, 2);
  assert.equal(r.problems.length, 1);
});
test('T-TST-003: rejects an unknown kind and a zero total', () => {
  assert.equal(coverageReport([{ package: 'x', kind: 'other', covered: 1, total: 1 }]).problems.length, 1);
  assert.equal(coverageReport([{ package: 'x', kind: 'ui', covered: 0, total: 0 }]).problems.length, 1);
});
