import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPackageJson, checkRequirements } from './check-pins.mjs';

test('T-CI-014: exact npm versions pass', () => {
  assert.deepEqual(checkPackageJson('{"dependencies":{"a":"1.2.3"},"devDependencies":{"b":"0.0.1-rc.1"}}'), []);
});
test('T-CI-014: npm ranges, tags and urls fail', () => {
  for (const v of ['^1.2.3', '~1.2.3', '>=1.0.0', '1.x', '*', 'latest', '1.2.3 || 2.0.0', '1.2', 'github:a/b']) {
    assert.equal(checkPackageJson(`{"dependencies":{"a":"${v}"}}`).length, 1, v);
  }
});
test('T-CI-014: pinned requirements with hashes pass', () => {
  const text = '# comment\n--require-hashes\nDjango==6.1.4 \\\n    --hash=sha256:abc\nasgiref==3.9.1 ; python_version >= "3.12"\n';
  assert.deepEqual(checkRequirements(text), []);
});
test('T-CI-014: Python ranges fail', () => {
  for (const l of ['Django>=6.1', 'Django~=6.1', 'Django', 'Django<7', 'Django==6.*']) assert.equal(checkRequirements(l).length, 1, l);
});
