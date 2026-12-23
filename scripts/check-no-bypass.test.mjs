import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkNoBypass, parseSpecRates } from './check-no-bypass.mjs';

const SPEC = [
  '### 5.4 Throttle scopes (the numbers, written once)',
  '',
  '| Scope | Applies to | Rate |',
  '|---|---|---|',
  '| catalog_read | GET classes | 60/min |',
  '| booking_create | POST bookings | 10/min |',
  '',
  '### 5.5 Input rules',
  '| other | x | 99/min |',
  '',
].join('\n');

const GOOD = `REST_FRAMEWORK = {\n    "NUM_PROXIES": 0,\n    "DEFAULT_THROTTLE_RATES": {\n        "catalog_read": "60/min",\n        "booking_create": "10/min",\n    },\n}\n`;

function project(settings, extraTestFile) {
  const root = mkdtempSync(join(tmpdir(), 'bypass-'));
  mkdirSync(join(root, 'backend', 'studio'), { recursive: true });
  mkdirSync(join(root, 'backend', 'tests'), { recursive: true });
  writeFileSync(join(root, 'backend', 'studio', 'settings.py'), settings);
  writeFileSync(join(root, 'SPEC.md'), SPEC);
  if (extraTestFile) writeFileSync(join(root, 'backend', 'tests', extraTestFile.name), extraTestFile.text);
  return { backend: join(root, 'backend'), spec: join(root, 'SPEC.md'), settings: join(root, 'backend', 'studio', 'settings.py') };
}

const run = (p) => checkNoBypass({ settings: p.settings, backend: p.backend, spec: p.spec });

test('T-RATE-008: the rates are read from the table of SPEC.md 5.4', () => {
  assert.deepEqual(parseSpecRates(SPEC), { catalog_read: '60/min', booking_create: '10/min' });
});

test('T-RATE-007: a rate read from the environment fails', () => {
  const bad = GOOD.replace('"60/min"', 'os.environ.get("CATALOG_RATE", "60/min")');
  const problems = run(project(bad));
  assert.ok(problems.some((p) => /environment/.test(p)), problems.join('\n'));
  const viaName = 'import os\nCATALOG_RATE = os.getenv("RATE", "60/min")\n' + GOOD;
  assert.ok(run(project(viaName)).some((p) => /environment/.test(p)));
});

test('T-RATE-008: rates equal to SPEC.md 5.4 pass', () => {
  assert.deepEqual(run(project(GOOD)), []);
});

test('T-RATE-008: a rate that differs, a missing scope and an extra scope fail', () => {
  assert.ok(run(project(GOOD.replace('"10/min"', '"100/min"'))).some((p) => /booking_create/.test(p)));
  assert.ok(run(project(GOOD.replace('"booking_create": "10/min",', ''))).some((p) => /booking_create/.test(p)));
  assert.ok(run(project(GOOD.replace('}', '"extra": "5/min",\n    }'))).some((p) => /extra/.test(p)));
  assert.ok(run(project('REST_FRAMEWORK = {}\n')).length > 0);
});

test('T-RATE-009: a test file that overrides a throttle rate or the proxy count fails', () => {
  const override = { name: 'test_x.py', text: 'def test_a(settings):\n    settings.REST_FRAMEWORK = {"DEFAULT_THROTTLE_RATES": {"booking_create": "1000/min"}}\n' };
  assert.ok(run(project(GOOD, override)).some((p) => /test_x\.py:2/.test(p)));
  const patch = { name: 'conftest.py', text: 'ScopedRateThrottle.THROTTLE_RATES = {}\n' };
  assert.ok(run(project(GOOD, patch)).some((p) => /conftest\.py:1/.test(p)));
  const proxies = { name: 'test_y.py', text: 'NUM_PROXIES = 1\n' };
  assert.ok(run(project(GOOD, proxies)).some((p) => /NUM_PROXIES|proxy/i.test(p)));
});

test('T-RATE-009: ordinary tests pass and a missing file is reported', () => {
  assert.deepEqual(run(project(GOOD, { name: 'test_ok.py', text: 'def test_a():\n    assert 1\n' })), []);
  const p = project(GOOD);
  assert.equal(checkNoBypass({ ...{ settings: p.settings, backend: p.backend }, spec: p.spec + '.nope' }).length, 1);
});
