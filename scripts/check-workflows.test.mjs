import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowedActions, checkWorkflow } from './check-workflows.mjs';

const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
const allowed = allowedActions(`| actions/checkout | v7.0.1 | ${sha} |\n| actions/setup-node | v7.2.0 | 8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce |\n`);
const wf = (uses, perm = 'permissions:\n  contents: read\n') => `name: x\non: push\n${perm}jobs:\n  a:\n    steps:\n      - uses: ${uses}\n`;

test('T-CI-013: reads the Action table', () => {
  assert.equal(allowed.size, 2);
});
test('T-CI-013: a pinned recorded Action with permissions passes', () => {
  assert.deepEqual(checkWorkflow('a.yml', wf(`actions/checkout@${sha} # v7.0.1`), allowed), []);
});
test('T-CI-013: a tag or branch ref fails', () => {
  assert.match(checkWorkflow('a.yml', wf('actions/checkout@v7'), allowed)[0], /not pinned/);
  assert.match(checkWorkflow('a.yml', wf('actions/checkout@main'), allowed)[0], /not pinned/);
});
test('T-CI-013: a different SHA or an unrecorded Action fails', () => {
  assert.match(checkWorkflow('a.yml', wf(`actions/checkout@${'a'.repeat(40)}`), allowed)[0], /differs/);
  assert.match(checkWorkflow('a.yml', wf(`someone/else@${sha}`), allowed)[0], /not in DECISIONS/);
});
test('T-CI-015: a missing top-level permissions block fails', () => {
  assert.match(checkWorkflow('a.yml', wf(`actions/checkout@${sha}`, ''), allowed)[0], /no top-level permissions/);
});
