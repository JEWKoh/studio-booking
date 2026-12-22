import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPrBody, bodyFromEvent } from './check-pr-body.mjs';

const good = 'Adds the thing.\nNoticed, not changed: a\nSkipped: b';

test('T-CI-006: passes a short body with both lines', () => {
  assert.deepEqual(checkPrBody(good), []);
});
test('T-CI-007: allows 10 lines and refuses 11', () => {
  const body = (n) => good + '\nx'.repeat(n - 3);
  assert.deepEqual(checkPrBody(body(10)), []);
  assert.match(checkPrBody(body(11))[0], /max-lines/);
});
test('T-CI-008: needs exactly one of each line', () => {
  assert.ok(checkPrBody('Skipped: b').some((p) => p.includes('Noticed, not changed:')));
  assert.ok(checkPrBody('Noticed, not changed: a').some((p) => p.includes('Skipped:')));
  assert.ok(checkPrBody(good + '\nSkipped: c').some((p) => p.includes('Skipped:')));
});
test('T-CI-008: fails on a missing or empty body and says why', () => {
  for (const b of [null, undefined, '', '  \n']) assert.match(checkPrBody(b)[0], /missing-description/);
});
test('T-CI-006: handles CRLF', () => {
  assert.deepEqual(checkPrBody(good.replace(/\n/g, '\r\n')), []);
});
test('T-CI-008: reads the body from a pull_request event and null from a push event', () => {
  assert.equal(bodyFromEvent({ pull_request: { body: 'x' } }), 'x');
  assert.equal(bodyFromEvent({ ref: 'refs/heads/a' }), null);
});
