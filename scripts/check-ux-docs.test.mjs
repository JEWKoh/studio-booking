// F-PROOF-13 and NF-DOC-01 (features/proof.feature, features/quality.feature): the UX case study and the README are
// checked by scripts. The case study has five parts per decision, states its limit and names tests that exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { checkCaseStudy, findTestIds } from './check-case-study.mjs';
import { checkReadme } from './check-readme.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const GOOD = `# Case study\n\nNo usability test with real people was done.\n\n### One\n\n- Problem: p\n- Decision: d\n- Rejected: r\n- Heuristic: Nielsen, error prevention\n- Test: T-AAA-001\n`;
const IDS = new Set(['T-AAA-001']);

test('T-PROOF-032: a decision with all five parts passes', () => {
  assert.deepEqual(checkCaseStudy(GOOD, IDS), []);
});
test('T-PROOF-032: a decision without one of the five parts fails and names it', () => {
  for (const part of ['Problem', 'Decision', 'Rejected', 'Heuristic', 'Test']) {
    const bad = GOOD.split('\n').filter((l) => !l.startsWith(`- ${part}:`)).join('\n');
    assert.match(checkCaseStudy(bad, IDS).join('\n'), new RegExp(`no ${part} line`));
  }
});
test('T-PROOF-032: a document with no decision fails', () => {
  assert.match(checkCaseStudy('# Case study\n\nNo usability test with real people was done.\n', IDS)[0], /no decision/);
});
test('T-PROOF-033: the missing statement about real people fails', () => {
  assert.match(checkCaseStudy(GOOD.replace('No usability test with real people was done.', 'It is good.'), IDS)[0], /usability test/);
});
test('T-PROOF-034: a test ID that no test file holds fails', () => {
  assert.match(checkCaseStudy(GOOD.replace('T-AAA-001', 'T-ZZZ-999'), IDS).join('\n'), /T-ZZZ-999/);
});
test('T-PROOF-034: a Test line with no ID fails', () => {
  assert.match(checkCaseStudy(GOOD.replace('T-AAA-001', 'it works'), IDS).join('\n'), /no test ID/);
});
test('T-PROOF-034: findTestIds reads both T-BOOK-001 and test_T_BOOK_001 spellings', () => {
  const ids = findTestIds(ROOT);
  assert.ok(ids.has('T-BOOK-023'));
  assert.ok(ids.has('T-SESS-021'));
});
test('T-PROOF-032: the real docs/UX-CASE-STUDY.md passes', () => {
  assert.deepEqual(checkCaseStudy(readFileSync(join(ROOT, 'docs/UX-CASE-STUDY.md'), 'utf8'), findTestIds(ROOT)), []);
});

const DOCS = ['A.md', 'B.md'];
const README = (extra = '') => `# x\n\nThe Pages site is the demo build and has limits.\n\nNo proof has run yet.\n\nWhat was not tested: Playwright.\n\n[A](docs/A.md) [B](docs/B.md)\n${extra}`;

test('T-DOC-001: at most 70 lines', () => {
  assert.deepEqual(checkReadme(README(), DOCS), []);
  assert.match(checkReadme(README('x\n'.repeat(70)), DOCS)[0], /at most 70/);
});
test('T-DOC-002: the Pages build, the limits and a link to each doc are required', () => {
  assert.match(checkReadme(README().replace('demo build', 'site'), DOCS).join('\n'), /demo build/);
  assert.match(checkReadme(README().replace('not tested', 'ok'), DOCS).join('\n'), /not tested/i);
  assert.match(checkReadme(README().replace('docs/B.md', 'docs/C.md'), DOCS).join('\n'), /docs\/B\.md/);
});
test('T-DOC-003: with no run link the text must say no proof has run yet', () => {
  assert.match(checkReadme(README().replace('No proof has run yet.', ''), DOCS).join('\n'), /no proof has run yet/);
});
test('T-DOC-003: a link to a workflow run is accepted', () => {
  const text = README().replace('No proof has run yet.', 'Run: https://github.com/o/r/actions/runs/123');
  assert.deepEqual(checkReadme(text, DOCS), []);
});
test('T-DOC-001: the real README passes against the real docs folder', () => {
  const docs = readdirSync(join(ROOT, 'docs')).filter((f) => f.endsWith('.md'));
  assert.deepEqual(checkReadme(readFileSync(join(ROOT, 'README.md'), 'utf8'), docs), []);
});
