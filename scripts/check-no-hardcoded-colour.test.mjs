import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { checkFile, badValue } from './check-no-hardcoded-colour.mjs';

test('T-DM-008: a hex colour in a component style fails', () => {
  assert.equal(checkFile('a.ts', "@Component({ styles: ['a { color: #ff0000; }'] }) class A {}").length, 1);
  assert.equal(checkFile('a.css', '.x { background: #fff; }').length, 1);
});
test('T-DM-008: rgb, hsl and named colours fail, in css, html style attributes and svg attributes', () => {
  assert.equal(checkFile('a.css', '.x { color: rgb(0 0 0); }').length, 1);
  assert.equal(checkFile('a.css', '.x { border: 1px solid hsl(0 0% 0%); }').length, 1);
  assert.equal(checkFile('a.css', '.x { color: red; }').length, 1);
  assert.equal(checkFile('a.html', '<p style="color: blue">x</p>').length, 1);
  assert.equal(checkFile('a.svg', '<path fill="#123456"/>').length, 1);
  assert.equal(checkFile('a.html', '<p [style.color]="\'green\'">x</p>').length, 1);
});
test('T-DM-008: tokens, system colours, currentColor and ids pass', () => {
  assert.deepEqual(checkFile('a.css', '.x { color: var(--c-text); border: 1px solid ButtonText; outline: 3px solid Highlight; fill: currentColor; background: transparent; }'), []);
  assert.deepEqual(checkFile('a.html', '<a href="#main" class="skip">Skip</a><svg><path fill="currentColor"/></svg>'), []);
  assert.deepEqual(checkFile('a.css', '.red-note { padding: 0; } .x { color: var(--c-error, red); }'), []);
});
test('T-DM-008: tokens.css and spec files are exempt, a colour in a comment is ignored', () => {
  assert.deepEqual(checkFile('src/styles/tokens.css', ':root { --c-bg: #fff; color: #000; }'), []);
  assert.deepEqual(checkFile('a.spec.ts', "const css = 'color: #ff0000'; styles: ['color: red']"), []);
  assert.deepEqual(checkFile('a.css', '/* color: #ff0000; */ .x { color: var(--c-text); }'), []);
});
test('T-DM-008: badValue ignores words inside other words', () => {
  assert.equal(badValue('1px solid var(--c-border)'), false);
  assert.equal(badValue('url(redirect.svg)'), false);
});
test('T-DM-008: the command exits non-zero for a folder with "#ff0000" and zero for a clean one', () => {
  const bad = mkdtempSync(join(tmpdir(), 'colour-bad-'));
  writeFileSync(join(bad, 'a.css'), '.x { color: #ff0000; }');
  const r = spawnSync('node', ['scripts/check-no-hardcoded-colour.mjs', bad], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /#ff0000/);
  const good = mkdtempSync(join(tmpdir(), 'colour-good-'));
  writeFileSync(join(good, 'a.css'), '.x { color: var(--c-text); }');
  assert.equal(execFileSync('node', ['scripts/check-no-hardcoded-colour.mjs', good], { encoding: 'utf8' }).trim(), 'check-no-hardcoded-colour: ok');
});
