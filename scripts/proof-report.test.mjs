// NF-SEO-07 (features/seo.feature): a Lighthouse entry of proof-report.json needs the run that produced it, or "not run" with a reason.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLighthouse } from './proof-report.mjs';

test('T-SEO-015: a Lighthouse score with no run id fails', () => {
  assert.notDeepEqual(validateLighthouse({ status: 'run', scores: { performance: 0.9 } }), []);
  assert.match(validateLighthouse({ status: 'run', scores: { performance: 0.9 } }).join(' '), /run id/);
  assert.notDeepEqual(validateLighthouse({ scores: { performance: 0.9 } }), [], 'scores with no status');
  assert.notDeepEqual(validateLighthouse({ status: 'not run', reason: 'x', scores: { performance: 0.9 } }), [], 'a score next to "not run"');
  assert.deepEqual(validateLighthouse({ status: 'run', run_id: '123456789', scores: { performance: 0.9 } }), []);
});

test('T-SEO-016: "not run" with a reason passes, without a reason fails', () => {
  assert.deepEqual(validateLighthouse({ status: 'not run', reason: 'needs a pinned package that DECISIONS.md does not record' }), []);
  assert.notDeepEqual(validateLighthouse({ status: 'not run' }), []);
  assert.notDeepEqual(validateLighthouse({ status: 'not run', reason: '  ' }), []);
  assert.notDeepEqual(validateLighthouse(undefined), []);
});
