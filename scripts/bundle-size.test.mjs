// NF-PERF-01: the size script prints each initial file and the total in bytes, and enforces a budget (batch 2.5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkBudget, initialFiles, measure } from './bundle-size.mjs';

const index = '<!doctype html><html><head><base href="/"><script src="theme-init.js"></script><link rel="stylesheet" href="styles-AAAA.css"></head>' +
  '<body><app-root></app-root><script src="main-BBBB.js" type="module"></script><link rel="modulepreload" href="chunk-CCCC.js"></body></html>';

function build(sizes = { 'theme-init.js': 10, 'styles-AAAA.css': 200, 'main-BBBB.js': 3000, 'chunk-CCCC.js': 40, 'lazy-DDDD.js': 99999 }) {
  const dir = mkdtempSync(join(tmpdir(), 'bundle-'));
  writeFileSync(join(dir, 'index.html'), index);
  for (const [name, n] of Object.entries(sizes)) writeFileSync(join(dir, name), 'x'.repeat(n));
  return dir;
}

test('T-PERF-001: the initial files are the scripts, stylesheets and preloads of index.html', () => {
  assert.deepEqual(initialFiles(index), ['theme-init.js', 'styles-AAAA.css', 'main-BBBB.js', 'chunk-CCCC.js']);
});

test('T-PERF-001: measure gives the bytes of each initial file and the total, not the lazy chunks', () => {
  const m = measure(build());
  assert.deepEqual(m.files.map((f) => [f.name, f.bytes]), [['theme-init.js', 10], ['styles-AAAA.css', 200], ['main-BBBB.js', 3000], ['chunk-CCCC.js', 40]]);
  assert.equal(m.total, 3250);
});

test('T-PERF-001: the command prints each file and the total in bytes', () => {
  const r = spawnSync('node', ['scripts/bundle-size.mjs', build()], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /main-BBBB\.js\s+3000 bytes/);
  assert.match(r.stdout, /total\s+3250 bytes/);
});

test('T-PERF-001: a folder without index.html is an error, not a zero', () => {
  const r = spawnSync('node', ['scripts/bundle-size.mjs', mkdtempSync(join(tmpdir(), 'bundle-'))], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /index\.html/);
});

test('T-PERF-002: a total above the budget fails and names both numbers', () => {
  assert.match(checkBudget(3250, 3000)[0], /3250 bytes is above the budget of 3000 bytes/);
});

test('T-PERF-002: a total equal to or below the budget passes', () => {
  assert.deepEqual(checkBudget(3250, 3250), []);
  assert.deepEqual(checkBudget(3000, 3250), []);
});

test('T-PERF-002: the command exits non-zero above the budget file and zero within it', () => {
  const dir = build();
  const budget = join(mkdtempSync(join(tmpdir(), 'budget-')), 'budget.json');
  writeFileSync(budget, JSON.stringify({ initialTotalBytes: 3000 }));
  const over = spawnSync('node', ['scripts/bundle-size.mjs', dir, '--budget', budget], { encoding: 'utf8' });
  assert.equal(over.status, 1);
  assert.match(over.stderr, /above the budget/);
  writeFileSync(budget, JSON.stringify({ initialTotalBytes: 3250 }));
  assert.equal(spawnSync('node', ['scripts/bundle-size.mjs', dir, '--budget', budget], { encoding: 'utf8' }).status, 0);
});

test('T-PERF-002: a budget file without a positive number is refused', () => {
  const budget = join(mkdtempSync(join(tmpdir(), 'budget-')), 'budget.json');
  writeFileSync(budget, JSON.stringify({ initialTotalBytes: 'big' }));
  const r = spawnSync('node', ['scripts/bundle-size.mjs', build(), '--budget', budget], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /initialTotalBytes/);
});
