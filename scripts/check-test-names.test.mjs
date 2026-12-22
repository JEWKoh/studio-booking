import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPython, checkJs, checkTree } from './check-test-names.mjs';

test('T-TST-002: Python names need test_T_<AREA>_<NNN>_', () => {
  assert.deepEqual(checkPython('def test_T_CAT_004_lists_classes(client):\n    pass\n'), []);
  assert.deepEqual(checkPython('def test_lists_classes():\n  pass\nasync def test_T_X_1_a(): pass\ndef helper(): pass\n').map((b) => b.name), ['test_lists_classes', 'test_T_X_1_a']);
});
test('T-TST-002: JS names need "T-<AREA>-<NNN>:" and every call form is read', () => {
  assert.deepEqual(checkJs('it("T-SRCH-004: filters", () => {});\n test(\'T-CI-003: x\', () => {});\n it(`T-DM-010: y`, () => {});'), []);
  assert.deepEqual(checkJs('it("filters", () => {});\nit.skip("T-CI-3: x", f);\ntest.only(\'no id\', f);').map((b) => b.line), [1, 2, 3]);
});
test('T-TST-002: a missing directory is reported and the repository scripts pass', () => {
  assert.equal(checkTree({ backend: '/nonexistent-dir-x' }).length, 1);
  assert.deepEqual(checkTree({ scripts: new URL('.', import.meta.url).pathname }), []);
});
