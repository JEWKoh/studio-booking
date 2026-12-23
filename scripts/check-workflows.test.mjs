import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allowedActions, checkRequiredSteps, checkWorkflow } from './check-workflows.mjs';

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

// NF-SEO-06 R1, D-40: the build job of ci.yml runs check-seo on the demo build.
const SEO_COMMAND = 'node scripts/check-seo.mjs frontend/dist/demo/browser --base /studio-booking/';
const ci = (steps) => `name: ci\npermissions:\n  contents: read\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n${steps}  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo test\n`;
const demoBuild = '      - name: Build the demo frontend\n        working-directory: frontend\n        run: npm run build:demo\n';
const seoStep = (cmd = SEO_COMMAND, name = 'SEO check on the demo build') => `      - name: ${name}\n        run: ${cmd}\n`;

test('T-SEO-013: ci.yml with the SEO step after the demo build passes', () => {
  assert.deepEqual(checkRequiredSteps('ci.yml', ci(demoBuild + seoStep())), []);
});
test('T-SEO-013: ci.yml without the SEO step fails and names the step', () => {
  assert.match(checkRequiredSteps('ci.yml', ci(demoBuild))[0], /SEO check on the demo build/);
});
test('T-SEO-013: a step with another command or in another job fails', () => {
  assert.match(checkRequiredSteps('ci.yml', ci(demoBuild + seoStep('node scripts/check-seo.mjs frontend/dist'))).join('\n'), /command/);
  const inTest = ci(demoBuild).replace('      - run: echo test\n', '      - run: echo test\n' + seoStep());
  assert.match(checkRequiredSteps('ci.yml', inTest)[0], /build job/);
});
test('T-SEO-013: the step must come after the demo build step', () => {
  assert.match(checkRequiredSteps('ci.yml', ci(seoStep() + demoBuild)).join('\n'), /after/);
});
test('T-SEO-013: other workflows have no required step', () => {
  assert.deepEqual(checkRequiredSteps('pages.yml', 'name: pages\n'), []);
});
test('T-SEO-013: the committed ci.yml has the SEO step', () => {
  assert.deepEqual(checkRequiredSteps('ci.yml', readFileSync('.github/workflows/ci.yml', 'utf8')), []);
});
