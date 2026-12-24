// NF-DOC-01: the README Status sentence about the Pages site and the optional "Live site:" line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { checkReadme } from './check-readme.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const DOCS = readdirSync(join(ROOT, 'docs')).filter((f) => f.endsWith('.md'));
const README = readFileSync(join(ROOT, 'README.md'), 'utf8');

test('T-DOC-010: the real README passes, links and images included', () => {
  assert.deepEqual(checkReadme(README, DOCS, ROOT), []);
});
test('T-DOC-011: the Status line says pages.yml deploys from main and the author opened it on a phone', () => {
  const status = README.split('\n').find((l) => l.startsWith('**Status:**'));
  assert.match(status, /`pages\.yml` deploys from `main`/);
  assert.match(status, /opened that site on a phone/);
});
test('T-DOC-012: the old sentence "did not open that site" is rejected', () => {
  const text = README.replace('The author opened that site on a phone.', 'Its author did not open that site.');
  assert.match(checkReadme(text, DOCS).join('\n'), /stale phrase/);
});
test('T-DOC-013: a Live site line must be an https link; the line is optional', () => {
  assert.deepEqual(checkReadme(README.replace(/^Live site:.*\n\n/m, ''), DOCS), []);
  const http = README.replace('Live site: https://', 'Live site: http://');
  assert.match(checkReadme(http, DOCS).join('\n'), /Live site.*https/);
  assert.match(checkReadme(README.replace('Live site: https://', 'Live site: '), DOCS).join('\n'), /Live site.*https/);
});
