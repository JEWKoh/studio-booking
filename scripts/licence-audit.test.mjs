import { test } from 'node:test';
import assert from 'node:assert/strict';
import { licenceAllowed, auditNpm, auditPip, loadExceptions } from './licence-audit.mjs';

test('T-CI-009: accepts every allowed id', () => {
  for (const id of ['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', '0BSD', 'BlueOak-1.0.0', 'CC0-1.0', 'Unlicense']) assert.ok(licenceAllowed(id), id);
});
test('T-CI-010: refuses other ids, empty and unknown', () => {
  for (const id of ['GPL-3.0-only', 'MPL-2.0', 'LGPL-3.0-only', 'CC-BY-4.0', '', 'UNKNOWN', undefined]) assert.ok(!licenceAllowed(id), String(id));
});
test('T-CI-011: OR needs one allowed alternative, AND needs every part', () => {
  assert.ok(licenceAllowed('(MIT OR GPL-3.0-only)'));
  assert.ok(!licenceAllowed('(GPL-3.0-only OR MPL-2.0)'));
  assert.ok(licenceAllowed('(Apache-2.0 AND BSD-3-Clause)'));
  assert.ok(!licenceAllowed('(MIT AND GPL-3.0-only)'));
  assert.ok(licenceAllowed('MIT OR (GPL-2.0 AND MPL-2.0)'));
  assert.ok(!licenceAllowed('(MIT'));
  assert.ok(!licenceAllowed('MIT AND'));
});
const lock = (pkgs) => ({ packages: { '': { name: 'root' }, ...pkgs } });
test('T-CI-010: npm audit names package, version and licence', () => {
  const out = auditNpm(lock({ 'node_modules/ok': { version: '1.0.0', license: 'MIT' }, 'node_modules/bad': { version: '2.1.0', license: 'GPL-3.0-only' } }));
  assert.deepEqual(out, ['npm bad@2.1.0 licence GPL-3.0-only']);
});
test('T-CI-010: npm audit fails a package with no licence field', () => {
  assert.equal(auditNpm(lock({ 'node_modules/x': { version: '1.0.0' } })).length, 1);
});
test('T-CI-012: npm audit uses the recorded exceptions and nothing wider', () => {
  const ex = loadExceptions();
  const pk = lock({
    'node_modules/axe-core': { version: '4.14.1', license: 'MPL-2.0' },
    'node_modules/lightningcss-linux-x64-gnu': { version: '1.33.0', license: 'MPL-2.0' },
    'node_modules/caniuse-lite': { version: '1.0.30001835', license: 'CC-BY-4.0' },
    'node_modules/@bufbuild/protobuf': { version: '2.17.0', license: '(Apache-2.0 AND BSD-3-Clause)' },
  });
  assert.deepEqual(auditNpm(pk, ex), []);
  assert.equal(auditNpm(lock({ 'node_modules/caniuse-lite': { version: '1.0.30009999', license: 'CC-BY-4.0' } }), ex).length, 1);
  assert.equal(auditNpm(lock({ 'node_modules/other': { version: '1.0.0', license: 'MPL-2.0' } }), ex).length, 1);
});
test('T-CI-010: pip audit maps unambiguous names and refuses "BSD License"', () => {
  const rows = [
    { Name: 'a', Version: '1', License: 'MIT License' },
    { Name: 'b', Version: '2', License: 'Apache Software License' },
    { Name: 'c', Version: '3', License: 'BSD License' },
    { Name: 'd', Version: '4', License: 'GPL-2.0-or-later' },
    { Name: 'e', Version: '5', License: 'BSD-3-Clause' },
  ];
  assert.deepEqual(auditPip(rows), ['pip c@3 licence BSD License', 'pip d@4 licence GPL-2.0-or-later']);
});
test('T-CI-012: the exceptions file has no pip entry and every npm entry has a ref', () => {
  const ex = loadExceptions();
  assert.deepEqual(ex.pip, []);
  assert.ok(ex.npm.every((e) => e.ref && e.licence));
});
