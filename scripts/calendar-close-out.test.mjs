// Part 10 close-out (K-10.6.1, NF-CAL-03): the bundle stays under the cap with a decision that names the bytes, and the documents of the Part
// are as true as a script can read them: every requirement has a scenario, every test ID of the design is in a test file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const CAP = 351953; // D-103
const BEFORE = 337284; // Part 9g
const BASELINE = 314244; // Part 9

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === 'node_modules' || name === 'dist' || name === '.angular') return [];
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

test('T-CAL-048: the budget is at or under the cap of D-103 and D-119 names the bytes before and after Part 10', () => {
  const { initialTotalBytes } = JSON.parse(read('scripts/bundle-budget.json'));
  assert.ok(initialTotalBytes <= CAP, `${initialTotalBytes} is above ${CAP}`);
  if (initialTotalBytes > BEFORE) {
    // Since Part 10b (D-121) the budget may move again: D-119 names the bytes of Part 10, and a later budget decision names the new value (same protection, K-10b.4.1).
    const decisions = read('DECISIONS.md');
    const body = /^### D-119 [^\n]*budget[^\n]*\n([\s\S]*?)(?=^### |$(?![\s\S]))/im.exec(decisions)?.[1] ?? '';
    for (const bytes of [BEFORE, BASELINE]) assert.ok(body.includes(String(bytes)), `D-119 does not name ${bytes}`);
    const bodies = [...decisions.matchAll(/^### D-\d+ [^\n]*budget[^\n]*\n([\s\S]*?)(?=^### |$(?![\s\S]))/gim)].map((m) => m[1]);
    assert.ok(bodies.some((b) => b.includes(String(initialTotalBytes))), `no budget decision names ${initialTotalBytes}`);
  }
});

// The 22 direct packages of Part 9g. Part 10 builds its calendar itself: no date library, no new package.
const PACKAGES = [
  '@angular/cdk', '@angular/common', '@angular/compiler', '@angular/core', '@angular/forms', '@angular/platform-browser', '@angular/platform-server', '@angular/router', '@angular/ssr',
  '@ngrx/signals', 'rxjs', 'tslib', '@angular/build', '@angular/cli', '@angular/compiler-cli', '@axe-core/playwright', '@playwright/test', '@vitest/coverage-v8', 'axe-core', 'jsdom', 'typescript', 'vitest',
];

test('T-CAL-054: Part 10 adds no dependency: the direct packages are those of Part 9g, and none is a calendar or date library', () => {
  const pkg = JSON.parse(read('frontend/package.json'));
  const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  assert.deepEqual([...names].sort(), [...PACKAGES].sort());
  for (const name of names) assert.doesNotMatch(name, /date|calendar|moment|luxon|dayjs|temporal/i, name);
});

test('T-CAL-054: every requirement of Part 10 has a scenario of features/calendar.feature, and every scenario has one requirement tag and @part10', () => {
  const feature = read('features/calendar.feature');
  const required = [...read('.kiro/specs/part-10-calendar/requirements.md').matchAll(/^## ((?:NF-|F-)CAL-\d\d):/gm)].map((m) => m[1]);
  assert.equal(required.length, 11);
  for (const id of required) assert.match(feature, new RegExp(`@${id} @part10`), `${id} has no scenario`);
  const scenarios = feature.split(/\n(?=\s*@)/).filter((b) => /Scenario:/.test(b));
  for (const block of scenarios) {
    const tags = block.split('\n')[0].trim().split(/\s+/);
    assert.equal(tags.filter((t) => /^@(NF|F)-CAL-\d\d$/.test(t)).length, 1, block.split('\n')[0]);
    assert.ok(tags.includes('@part10'), block.split('\n')[0]);
  }
});

test('T-CAL-054: every T-CAL id of the design is named in a test file, and the design names every id that a test file uses', () => {
  const design = new Set([...read('.kiro/specs/part-10-calendar/design.md').matchAll(/^\| (T-CAL-\d{3}) \|/gm)].map((m) => m[1]));
  assert.equal(design.size, 54);
  const used = new Set();
  for (const file of [...walk(join(ROOT, 'frontend/src')), ...walk(join(ROOT, 'scripts'))].filter((f) => /\.(spec\.ts|test\.mjs)$/.test(f))) {
    for (const m of readFileSync(file, 'utf8').matchAll(/T-CAL-\d{3}/g)) used.add(m[0]);
  }
  assert.deepEqual([...design].filter((id) => !used.has(id)), []);
  assert.deepEqual([...used].filter((id) => !design.has(id)), []);
});
