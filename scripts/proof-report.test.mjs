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

test('T-PROOF-018: a passed flows step says what it showed, from the measured data only', async () => {
  const { buildReport, validateReport } = await import('./proof-report.mjs');
  const base = { layout_shift: [{ page: '/', value: 0, measured: true }, { page: '/classes', value: 0.01, measured: true }] };
  const data = buildReport(base, { start: 'success', flows: 'success', restart: 'success' });
  const flows = data.steps.find((s) => s.key === 'flows');
  assert.match(flows.observed, /2 layout-shift measurements/);
  assert.equal(data.steps.find((s) => s.key === 'start').observed, undefined, 'nothing measured for the start step');
  assert.ok(!validateReport(data).some((p) => /observed/.test(p)));
  const empty = buildReport({}, { start: 'success', flows: 'success', restart: 'success' }).steps.find((s) => s.key === 'flows');
  assert.equal(empty.observed, undefined, 'no measurement, no statement');
  const failed = buildReport(base, { start: 'success', flows: 'failure', restart: 'skipped' }).steps.find((s) => s.key === 'flows');
  assert.equal(failed.observed, undefined, 'a failed step states no result');
  data.steps[1].observed = 7;
  assert.match(validateReport(data).join(' '), /observed/);
});

test('T-PROOF-018: the report checks the request counts and the corpus results when they are present', async () => {
  const { buildReport, validateReport } = await import('./proof-report.mjs');
  const outcomes = { start: 'success', flows: 'success', restart: 'success' };
  const good = {
    requests: { measured: true, per_scope: { catalog_read: 3 }, rate_limited: 0, per_test: { 'T-SEC-051': { per_scope: { catalog_read: 3 }, rate_limited: 0, duration_ms: 10 } } },
    corpus: { measured: true, sinks: { 'details-name': { 'H-001': 'checked' }, 'review-name': { 'H-001': 'shown as text' } }, modes: { 'details-name': 'full', 'review-name': 'sampled (13 of 54)' } },
  };
  const problems = (base) => validateReport(buildReport(base, outcomes)).filter((p) => /requests|corpus/.test(p));
  assert.deepEqual(problems(good), []);
  assert.deepEqual(problems({}), [], 'a report without the sections is still valid');
  assert.match(problems({ ...good, requests: { ...good.requests, measured: false } }).join(' '), /requests.*measured/);
  assert.match(problems({ ...good, requests: { ...good.requests, per_scope: { catalog_read: 1.5 } } }).join(' '), /requests.*per_scope/);
  assert.match(problems({ ...good, requests: { ...good.requests, per_scope: { catalog_read: -1 } } }).join(' '), /requests.*per_scope/);
  assert.match(problems({ ...good, requests: { ...good.requests, rate_limited: 'x' } }).join(' '), /requests.*rate_limited/);
  assert.match(problems({ ...good, requests: { ...good.requests, per_test: { 'T-X': { per_scope: {}, rate_limited: 0 } } } }).join(' '), /requests.*T-X/);
  assert.match(problems({ ...good, corpus: { ...good.corpus, measured: undefined } }).join(' '), /corpus.*measured/);
  assert.match(problems({ ...good, corpus: { measured: true, sinks: { s: { e: 'passed' } }, modes: { s: 'full' } } }).join(' '), /corpus.*s e/);
  assert.match(problems({ ...good, corpus: { ...good.corpus, modes: undefined } }).join(' '), /corpus has no modes/);
  assert.match(problems({ ...good, corpus: { ...good.corpus, modes: { 'details-name': 'full' } } }).join(' '), /corpus review-name has no mode/);
  for (const bad of ['sampled', 'sampled (0 of 5)', 'sampled (6 of 5)', 'partial', 7]) {
    assert.match(problems({ ...good, corpus: { ...good.corpus, modes: { ...good.corpus.modes, 'details-name': bad } } }).join(' '), /corpus details-name has no mode/, String(bad));
  }
  assert.match(problems({ ...good, corpus: { ...good.corpus, modes: { ...good.corpus.modes, ghost: 'full' } } }).join(' '), /mode of ghost/);
  const failed = problems({ ...good, corpus: { measured: true, sinks: { 'details-name': { 'H-009': 'failed: window.__pwned was set' } }, modes: { 'details-name': 'full' } } });
  assert.equal(failed.length, 1);
  assert.match(failed[0], /details-name H-009.*failed/);
});
