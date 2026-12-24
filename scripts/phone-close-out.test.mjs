// Part 9c close-out tests (batch 9c.6): the budget, the contrast script and the honest note are checked by scripts, so a later edit that
// raises the budget without a decision, adds a colour pair that is not checked, or drops the "no browser ran" statement fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const CAP = 351953; // D-103
const PART_9B = 334021; // the initial total at the end of Part 9b

test('T-VIS-062: the budget is at most the cap of D-103 and a decision names the bytes before and after Part 9c', () => {
  const { initialTotalBytes } = JSON.parse(read('scripts/bundle-budget.json'));
  assert.ok(initialTotalBytes <= CAP, `${initialTotalBytes} is above ${CAP}`);
  if (initialTotalBytes > PART_9B) {
    const decisions = read('DECISIONS.md');
    const bodies = [...decisions.matchAll(/^### D-\d+ [^\n]*budget[^\n]*\n([\s\S]*?)(?=^### |$(?![\s\S]))/gim)].map((m) => m[1]);
    assert.ok(bodies.some((b) => b.includes(String(initialTotalBytes)) && b.includes(String(PART_9B))), `no budget decision names ${PART_9B} and ${initialTotalBytes}`);
  }
});

test('T-VIS-064: the contrast script passes on tokens.css and on the UIUX.md table, and Part 9c adds no colour value outside the tokens', () => {
  for (const args of [['frontend/src/styles/tokens.css'], []]) {
    const run = spawnSync(process.execPath, ['scripts/check-contrast.mjs', ...args], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stdout + run.stderr);
  }
  const run = spawnSync(process.execPath, ['scripts/check-no-hardcoded-colour.mjs'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test('T-VIS-065: SPEC.md, design.md and the decisions of Part 9c say that no browser ran', () => {
  const spec = read('SPEC.md').split('### 4.12 Part 9c')[1].split('## 5.')[0];
  assert.match(spec, /No browser ran/);
  assert.match(read('.kiro/specs/part-9c-phone-fixes/design.md'), /No browser ran/);
  const decisions = read('DECISIONS.md');
  for (const id of ['D-104', 'D-106', 'D-109']) {
    const body = decisions.split(new RegExp(`^### ${id} `, 'm'))[1]?.split(/^### /m)[0] ?? '';
    assert.match(body, /browser|unverified|no number is claimed|estimate|calculat|measured/i, `${id} says nothing about the missing browser`);
  }
  assert.ok(!read('PROGRESS.md').includes('\u2014'), 'an em dash');
});

test('T-VIS-077: SPEC.md, design.md, requirements.md and D-113 say that Part 9e was not seen in a browser', () => {
  const spec = read('SPEC.md').split('### 4.13 Part 9e')[1].split('## 5.')[0];
  assert.match(spec, /No browser ran/);
  assert.match(read('.kiro/specs/part-9e-display-bugs/design.md'), /No browser ran/);
  assert.match(read('.kiro/specs/part-9e-display-bugs/requirements.md'), /no browser/i);
  const body = read('DECISIONS.md').split(/^### D-113 /m)[1]?.split(/^### /m)[0] ?? '';
  assert.match(body, /unverified|not seen|no browser/i, 'D-113 says nothing about the missing browser');
  assert.match(body, /2085/);
});

test('T-VIS-082: SPEC.md, design.md, requirements.md and D-115 say that Part 9f was not seen in a browser and give the measured numbers', () => {
  const spec = read('SPEC.md').split('### 4.14 Part 9f')[1].split('## 5.')[0];
  assert.match(spec, /No browser ran/);
  assert.match(read('.kiro/specs/part-9f-sticky-footer/design.md'), /No browser ran/);
  assert.match(read('.kiro/specs/part-9f-sticky-footer/requirements.md'), /no browser/i);
  const body = read('DECISIONS.md').split(/^### D-115 /m)[1]?.split(/^### /m)[0] ?? '';
  assert.match(body, /unverified|not seen|no browser/i, 'D-115 says nothing about the missing browser');
  for (const n of ['844', '730', '627']) assert.ok(body.includes(n), `D-115 does not name ${n}`);
});
