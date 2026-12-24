// K-8.12.4, F-PROOF-08: one failure must not hide the other tests. In the last two GitHub runs "21 did not run" and "19 did not run": proof.e2e.ts set
// test.describe.configure({ mode: 'serial', ... }) for the whole file, and in serial mode Playwright skips every later test of the file after the first
// failure. (playwright.config.ts has no maxFailures and no dependency between the projects, e2e.yml runs plain `playwright test`.) Now the tests run in
// file order with the same single worker, and a test that really needs an earlier result is skipped only when that result is not there.
// Playwright starts a new worker after a failed test, so what the later checks judge is written to PROOF_DIR as it happens. Playwright runs in GitHub
// Actions only, so these tests run the helpers in Node and read the text of the files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { appendSuite, corpusRecordMissing, keepSuite, noteRequest, overLimit, readSuite, recordCorpus, SUITE_KINDS } from '../frontend/e2e/proof-lib.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const E2E = read('frontend/e2e/proof.e2e.ts');
const CONFIG = read('frontend/playwright.config.ts');
const LIB = join(ROOT, 'frontend/e2e/proof-lib.mjs');
const dir = () => mkdtempSync(join(tmpdir(), 'proof-'));
const section = (from, to) => E2E.slice(E2E.indexOf(`'${from}:`), E2E.indexOf(`'${to}:`));

test('T-PROOF-018: no test of proof.e2e.ts is serial, and nothing in the config or the workflow stops the run at the first failure', () => {
  assert.doesNotMatch(E2E, /mode:\s*'serial'|describe\.serial|test\.describe\.configure\(\{[^}]*serial/, 'serial mode skips every later test after a failure');
  assert.match(E2E, /test\.describe\.configure\(\{ mode: 'default', timeout: 30 \* 60 \* 1000 \}\);/, 'the 30 minute timeout stays');
  for (const [name, text] of [['playwright.config.ts', CONFIG], ['frontend/package.json', read('frontend/package.json')], ['e2e.yml', read('.github/workflows/e2e.yml')]]) {
    assert.doesNotMatch(text, /maxFailures|max-failures|--bail|npx playwright test -x\b/, `${name} stops at the first failure`);
  }
  assert.doesNotMatch(CONFIG, /dependencies/, 'no project waits for another and is skipped when it fails');
  assert.doesNotMatch(read('frontend/e2e/text-sinks.e2e.ts'), /mode:\s*'serial'/);
});

test('T-PROOF-018: the order of the tests, the one worker and the order of the projects are unchanged', () => {
  assert.match(CONFIG, /workers: 1,/);
  assert.match(CONFIG, /fullyParallel: false,/);
  assert.match(CONFIG, /retries: 0,/);
  assert.ok(CONFIG.indexOf("name: 'sinks'") > 0 && CONFIG.indexOf("name: 'sinks'") < CONFIG.indexOf("name: 'proof'"), 'the sinks project is first');
  assert.doesNotMatch(E2E, /mode:\s*'parallel'|fullyParallel/);
  const ids = [...E2E.matchAll(/^test\('((?:T-PROOF|T-PERF)-\d{3}):/gm)].map((m) => m[1]);
  const proof = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `T-PROOF-${String(from + i).padStart(3, '0')}`);
  assert.deepEqual(ids, [...proof(1, 17), 'T-PERF-003', 'T-PERF-004', ...proof(18, 20)], 'every test of the file, in the order it had');
});

test('T-PROOF-009: the test skips only when T-SEC-051 left no record, says why, and judges a record that is there in full', () => {
  const body = section('T-PROOF-009', 'T-PROOF-010');
  assert.match(body, /test\.skip\(corpusRecordMissing\(PROOF_DIR\), 'skipped: T-SEC-051 wrote no record/);
  assert.equal([...body.matchAll(/test\.skip\(/g)].length, 1);
  assert.ok(body.indexOf('test.skip(') < body.indexOf('corpusProblems('), 'the skip comes before the judgement');
  assert.match(body, /expect\(corpusProblems\(readCorpus\(PROOF_DIR\)/);
  assert.match(body, /expect\(samplingProblems\(readCorpusModes\(PROOF_DIR\), readCorpus\(PROOF_DIR\)/);
});

test('T-PROOF-018: the test skips only when there is no request record, says why, and fails on a record that is over a limit, has a 429 or cannot be read', () => {
  const body = section('T-PROOF-018', 'T-PROOF-019');
  assert.match(body, /test\.skip\(record === null \|\| record\.api\.length === 0, 'skipped: no request record of the proof run/);
  assert.equal([...body.matchAll(/test\.skip\(/g)].length, 1);
  assert.match(body, /const record = readSuite\(PROOF_DIR\);/);
  assert.ok(body.indexOf('test.skip(') < body.indexOf('overLimit('));
  // These two are the only skips of the file: no other test is switched off.
  assert.equal([...E2E.matchAll(/\btest\.(skip|fixme|fail|slow)\(/g)].length, 2);
  assert.doesNotMatch(E2E, /\bit\.skip|test\.only|describe\.only/);
});

test('T-PROOF-009: corpusRecordMissing is true with no report or no corpus section, false with one, and an error for a report that is not JSON', () => {
  const d = dir();
  assert.equal(corpusRecordMissing(d), true, 'no file');
  writeFileSync(join(d, 'proof-report.json'), JSON.stringify({ requests: { measured: true } }));
  assert.equal(corpusRecordMissing(d), true, 'no corpus section');
  recordCorpus(d, { 'review-name': { 'H-001': 'shown as text' } }, { 'review-name': 'full' });
  assert.equal(corpusRecordMissing(d), false);
  writeFileSync(join(d, 'proof-report.json'), '{"corpus": ');
  assert.throws(() => corpusRecordMissing(d), /not JSON/);
});

test('T-PROOF-018: the request record has no file until something is written, and holds every kind in the order written', () => {
  const d = dir();
  assert.equal(readSuite(d), null);
  appendSuite(d, 'api', { scope: 'catalog_read', at: 1 });
  appendSuite(d, 'request', 'http://127.0.0.1:8000/');
  appendSuite(d, 'throttled', 'http://127.0.0.1:8000/api/v1/classes/');
  appendSuite(d, 'bypass', 'x-real-ip on http://127.0.0.1:8000/');
  appendSuite(d, 'csp', 'script-src blocked');
  appendSuite(d, 'api', { scope: 'quote', at: 2 });
  assert.deepEqual(readSuite(d), {
    api: [{ scope: 'catalog_read', at: 1 }, { scope: 'quote', at: 2 }],
    request: ['http://127.0.0.1:8000/'],
    throttled: ['http://127.0.0.1:8000/api/v1/classes/'],
    bypass: ['x-real-ip on http://127.0.0.1:8000/'],
    csp: ['script-src blocked'],
  });
  assert.deepEqual(SUITE_KINDS, ['api', 'request', 'throttled', 'bypass', 'csp']);
  assert.throws(() => appendSuite(d, 'other', 1), /no kind other/);
});

test('T-PROOF-018: a record that is there but cannot be read fails the reader, it is not taken for a missing record', () => {
  const d = dir();
  appendSuite(d, 'api', { scope: 'quote', at: 1 });
  appendFileSync(join(d, 'suite-record.jsonl'), 'not json\n');
  assert.throws(() => readSuite(d), /line 2 is not JSON/);
  const e = dir();
  appendFileSync(join(e, 'suite-record.jsonl'), `${JSON.stringify({ kind: 'other', value: 1 })}\n`);
  assert.throws(() => readSuite(e), /known kind/);
  const f = dir();
  appendFileSync(join(f, 'suite-record.jsonl'), `${JSON.stringify({ kind: 'api', value: { scope: 'quote' } })}\n`);
  assert.throws(() => readSuite(f), /needs a scope and a time/);
});

test('T-PROOF-018: a record over a limit is a failure and a record within the limits is not (the check of the test, on the record)', () => {
  const d = dir();
  const limits = { catalog_read: 60, booking_create: 10 };
  for (let i = 0; i < 61; i++) appendSuite(d, 'api', { scope: 'catalog_read', at: 1000 + i * 100 });
  assert.deepEqual(overLimit(readSuite(d).api, limits), [{ scope: 'catalog_read', count: 61, limit: 60 }]);
  const ok = dir();
  for (let i = 0; i < 60; i++) appendSuite(ok, 'api', { scope: 'catalog_read', at: 1000 + i * 100 });
  assert.deepEqual(overLimit(readSuite(ok).api, limits), []);
});

test('T-PROOF-018: the record outlives the worker: a second process reads what the first one wrote, noteRequest writes it only after keepSuite', () => {
  const d = dir();
  const run = (code) => spawnSync(process.execPath, ['--input-type=module', '-e', `import * as lib from ${JSON.stringify(LIB)}; ${code}`], { encoding: 'utf8' });
  const first = run(`lib.noteRequest('quote'); lib.keepSuite(${JSON.stringify(d)}); lib.noteRequest('catalog_read'); lib.noteRequest('catalog_read'); lib.appendSuite(${JSON.stringify(d)}, 'request', 'http://127.0.0.1:8000/classes');`);
  assert.equal(first.status, 0, first.stderr);
  const second = run(`console.log(JSON.stringify(lib.readSuite(${JSON.stringify(d)})));`);
  assert.equal(second.status, 0, second.stderr);
  const record = JSON.parse(second.stdout);
  assert.deepEqual(record.api.map((e) => e.scope), ['catalog_read', 'catalog_read'], 'the call before keepSuite is not in it (the sinks worker never calls it)');
  assert.deepEqual(record.request, ['http://127.0.0.1:8000/classes']);
  // In this process nothing was kept, so noteRequest writes nothing.
  noteRequest('quote');
  assert.equal(readSuite(dir()), null);
  assert.equal(typeof keepSuite, 'function');
});

test('T-PROOF-012: the checks of the whole run read the record, not an array of one worker', () => {
  assert.doesNotMatch(E2E, /const (throttled|requests|bypassHeaders|cspViolations)\b/, 'the arrays of one worker are gone');
  assert.match(section('T-PROOF-012', 'T-PROOF-013'), /readSuite\(PROOF_DIR\)\?\.csp/);
  assert.match(section('T-PROOF-013', 'T-PROOF-014'), /readSuite\(PROOF_DIR\)\?\.request/);
  assert.match(E2E.slice(E2E.indexOf("'T-PROOF-020:")), /readSuite\(PROOF_DIR\)\?\.bypass/);
  const track = E2E.slice(E2E.indexOf('function track'), E2E.indexOf('/** Reads the CSP violations'));
  for (const kind of ['request', 'bypass', 'throttled']) assert.match(track, new RegExp(`appendSuite\\(PROOF_DIR, '${kind}'`));
  assert.match(E2E.slice(E2E.indexOf('async function collectViolations')), /appendSuite\(PROOF_DIR, 'csp', violation\)/);
});

test('T-PROOF-004: a sweep that a failed test did not finish is done again by the next test, so the check of all six sweeps still holds after a restart', () => {
  const four = section('T-PROOF-004', 'T-PROOF-005');
  assert.match(four, /for \(const theme of THEMES\) for \(const width of WIDTHS\) await sweep\(/);
  assert.match(four, /expect\(\[\.\.\.swept\]\.sort\(\)\)\.toEqual\(/);
  assert.match(E2E, /const key = `\$\{theme\} \$\{width\}`;\n\s+if \(swept\.has\(key\)\) return;/);
});
