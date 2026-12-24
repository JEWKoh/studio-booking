// F-PROOF-01 to F-PROOF-08, NF-PERF-02 (features/proof.feature, features/quality.feature): the Playwright suite of
// frontend/e2e/proof.e2e.ts runs only in GitHub Actions (batch 8.3 wires it into e2e.yml). Here the logic it uses
// (frontend/e2e/proof-lib.mjs) runs in Node with stand-in pages and a fake clock, and the spec file is checked for its
// structure: every e2e T-ID has a test of that name, no test sends a bypass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { EventEmitter } from 'node:events';
import {
  Budget, EXPECTED_CONSOLE, IDLE_MS, describePage, peekLimited, readWindow, safeText, waitShown, writeWindow, formatViolations, layoutShiftBudget, maxPerMinute, noteLimited, noteRequest, overLimit, readCorpus, readCorpusModes, recordCorpus,
  recordProof, recordRequests, scopeOf, sharedBudget, suiteLog, takeCounts, unexpectedConsole, violationsError, waitForRetryAfter, watchRequests,
} from '../frontend/e2e/proof-lib.mjs';
import { checkNoBypass, parseSpecRates } from './check-no-bypass.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const SPEC = readFileSync(join(ROOT, 'SPEC.md'), 'utf8');
const RATES = parseSpecRates(SPEC);
const E2E = readFileSync(join(ROOT, 'frontend/e2e/proof.e2e.ts'), 'utf8');
const PERMINUTE = Object.fromEntries(Object.entries(RATES).map(([scope, rate]) => [scope, Number(rate.split('/')[0])]));

const E2E_IDS = [...Array.from({ length: 20 }, (_, i) => `T-PROOF-${String(i + 1).padStart(3, '0')}`), 'T-PERF-003', 'T-PERF-004'];

/** A page stand-in with the three calls waitForRetryAfter uses: on, off and the events of a response. */
function fakePage() {
  const bus = new EventEmitter();
  return { on: (e, f) => bus.on(e, f), off: (e, f) => bus.off(e, f), respond: (status, headers = {}) => bus.emit('response', { status: () => status, headers: () => headers }) };
}

test('T-PROOF-001: the spec file holds one test for every end-to-end T-ID, and the walk by keyboard sends no pointer event', () => {
  for (const id of E2E_IDS) assert.match(E2E, new RegExp(`test\\(\\s*['"\`]${id}:`), `${id} has no test in proof.e2e.ts`);
  const keyboard = E2E.slice(E2E.indexOf("'T-PROOF-001:"), E2E.indexOf("'T-PROOF-002:"));
  assert.doesNotMatch(keyboard, /\.click\(|\.hover\(|page\.mouse|\.check\(|\.selectOption\(|\.fill\(/, 'the keyboard walk uses keys only');
  assert.match(keyboard, /pointer/i, 'the keyboard walk asserts that no pointer event was sent');
});

test('T-PROOF-002: the focus check names the header overlap rule and the indicator rule', () => {
  const focus = E2E.slice(E2E.indexOf("'T-PROOF-002:"), E2E.indexOf("'T-PROOF-003:"));
  assert.match(focus, /outline/);
  assert.match(focus, /header/);
});

test('T-PROOF-002: an element inside the header is not reported as covered by the header', () => {
  const problem = E2E.slice(E2E.indexOf('function focusProblem'), E2E.indexOf("'T-PROOF-002:"));
  assert.match(problem, /!header\.contains\(el\)/);
  assert.match(problem, /covered by the header/);
});

test('T-PROOF-003: axe runs at 320, 768 and 1280 px over every page and state', () => {
  const axe = E2E.slice(E2E.indexOf("'T-PROOF-003:"), E2E.indexOf("'T-PROOF-004:"));
  for (const width of ['320', '768', '1280']) assert.match(E2E, new RegExp(`\\b${width}\\b`));
  assert.match(axe, /WIDTHS/);
  assert.match(E2E, /wcag2a/);
  assert.match(E2E, /wcag22aa/);
});

test('T-PROOF-004: axe runs in the light and in the dark theme', () => {
  const themes = E2E.slice(E2E.indexOf("'T-PROOF-004:"), E2E.indexOf("'T-PROOF-005:"));
  assert.match(themes, /THEMES/);
  assert.match(E2E, /THEMES = \['light', 'dark'\]/);
});

test('T-PROOF-005: a violation fails the run and the report is attached', () => {
  const results = { violations: [{ id: 'image-alt', impact: 'critical', help: 'Images must have alternative text', nodes: [{ target: ['img'] }] }] };
  assert.match(formatViolations(results), /image-alt/);
  const error = violationsError('fixture at 320 px, light', results);
  assert.ok(error instanceof Error);
  assert.match(error.message, /fixture at 320 px, light/);
  assert.match(error.message, /image-alt/);
  assert.equal(violationsError('clean', { violations: [] }), null);
});

test('T-PROOF-006: the forced colours test emulates forcedColors "active" and takes a screenshot', () => {
  assert.match(E2E, /forcedColors: 'active'/);
  assert.match(E2E, /screenshot\(/);
});

test('T-PROOF-007: the reflow test covers 200 and 400 percent and 320 px and asserts no horizontal scroll', () => {
  const zoom = E2E.slice(E2E.indexOf("'T-PROOF-007:"), E2E.indexOf("'T-PROOF-008:"));
  assert.match(E2E, /ZOOMS = \[200, 400\]/);
  assert.match(zoom, /scrollWidth/);
});

test('T-PROOF-008: the text spacing test injects the four WCAG 1.4.12 values', () => {
  const spacing = E2E.slice(E2E.indexOf("'T-PROOF-008:"), E2E.indexOf("'T-PROOF-009:"));
  for (const value of ['line-height: 1.5', 'letter-spacing: 0.12em', 'word-spacing: 0.16em', 'margin-bottom: 2em']) assert.match(E2E, new RegExp(value));
  assert.match(spacing, /overflow/i);
});

test('T-PROOF-009: the corpus test of the form and the pages reads what the one full run of T-SEC-051 recorded and runs no sink itself', () => {
  const sinks = readFileSync(join(ROOT, 'frontend/e2e/text-sinks.e2e.ts'), 'utf8');
  assert.match(sinks, /T-SEC-051/);
  assert.match(sinks, /recordCorpus\(PROOF_DIR, /);
  assert.match(sinks, /finally/);
  const corpus = E2E.slice(E2E.indexOf("'T-PROOF-009:"), E2E.indexOf("'T-PROOF-010:"));
  assert.match(corpus, /__pwned/);
  assert.match(corpus, /loadCorpus/);
  assert.match(corpus, /readCorpus\(PROOF_DIR\)/);
  assert.match(corpus, /corpusProblems\(/);
  assert.match(corpus, /samplingProblems\(readCorpusModes\(PROOF_DIR\), readCorpus\(PROOF_DIR\)/, 'every category ran on every sink and only limited sinks were sampled, from the record');
  assert.doesNotMatch(corpus, /runCorpusThroughSinks\(/, 'T-SEC-051 already runs every sink');
  assert.doesNotMatch(corpus, /page\.goto|\{ page \}|\{ browser \}/, 'it needs no browser page');
});

test('T-PROOF-009: the playwright config runs the sinks project before the proof project, with no dependency between them', () => {
  const config = readFileSync(join(ROOT, 'frontend/playwright.config.ts'), 'utf8');
  const sinks = config.indexOf("name: 'sinks'");
  const proof = config.indexOf("name: 'proof'");
  assert.ok(sinks > 0 && proof > sinks, 'sinks comes first');
  assert.match(config, /testMatch: 'text-sinks\.e2e\.ts'/);
  assert.match(config, /testMatch: 'proof\.e2e\.ts'/);
  assert.doesNotMatch(config, /dependencies/, 'a failure of the first project must not skip the second');
  assert.match(config, /workers: 1/);
  assert.match(config, /fullyParallel: false/);
  assert.match(config, /retries: 0/);
});

test('T-SEC-051: one stuck action or page load fails after 30 s, and no test timeout was shortened', () => {
  const config = readFileSync(join(ROOT, 'frontend/playwright.config.ts'), 'utf8');
  const use = config.slice(config.indexOf('use: {'));
  assert.match(use, /actionTimeout: 30000,/);
  assert.match(use, /navigationTimeout: 30000,/);
  assert.doesNotMatch(config, /^\s*timeout:/m, 'the config sets no test timeout of its own');
  assert.match(readFileSync(join(ROOT, 'frontend/e2e/text-sinks.e2e.ts'), 'utf8'), /test\.setTimeout\(40 \* 60 \* 1000\)/);
  assert.match(readFileSync(join(ROOT, '.github/workflows/e2e.yml'), 'utf8'), /timeout-minutes: 45/);
});

test('T-PROOF-010: the calendar file test reads the .ics and allows only the expected properties', () => {
  const ics = E2E.slice(E2E.indexOf("'T-PROOF-010:"), E2E.indexOf("'T-PROOF-011:"));
  assert.match(ics, /download/);
  assert.match(ics, /BEGIN\|END/);
});

test('T-PROOF-011: the admin list test logs in with the staff password from the environment, never a literal', () => {
  const admin = E2E.slice(E2E.indexOf("'T-PROOF-011:"), E2E.indexOf("'T-PROOF-012:"));
  assert.match(admin, /DJANGO_ADMIN_PASSWORD/);
  assert.match(admin, /result_list/);
});

test('T-PROOF-012: the CSP check reads the violations the guard script collected', () => {
  const csp = E2E.slice(E2E.indexOf("'T-PROOF-012:"), E2E.indexOf("'T-PROOF-013:"));
  assert.match(csp, /__violations/);
});

test('T-PROOF-013: requests to another origin are found, requests to the own origin are not', () => {
  const origin = 'http://127.0.0.1:8000';
  assert.deepEqual(foreign(origin, ['http://127.0.0.1:8000/api/v1/classes/', 'data:image/png;base64,AA', 'blob:http://127.0.0.1:8000/x']), []);
  assert.deepEqual(foreign(origin, ['https://fonts.example.com/a.woff2', 'http://127.0.0.1:8000/']), ['https://fonts.example.com/a.woff2']);
});

function foreign(origin, urls) {
  return urls.filter((u) => !/^(data|blob):/.test(u) && new URL(u).origin !== origin);
}

test('T-PROOF-014: the console check passes on the expected list only and shows an unexpected message', () => {
  assert.deepEqual(unexpectedConsole([]), []);
  const odd = { type: 'error', text: 'Uncaught TypeError: x is not a function' };
  assert.deepEqual(unexpectedConsole([odd]), [odd]);
  assert.deepEqual(unexpectedConsole([{ type: 'log', text: 'anything' }, { type: 'info', text: 'anything' }]), []);
  for (const entry of EXPECTED_CONSOLE) assert.deepEqual(unexpectedConsole([{ type: entry.type, text: entry.sample }]), [], `sample of "${entry.reason}"`);
});

test('T-PROOF-015: every entry of the expected console list has a pattern and a reason', () => {
  for (const entry of EXPECTED_CONSOLE) {
    assert.ok(entry.pattern instanceof RegExp);
    assert.ok(typeof entry.reason === 'string' && entry.reason.trim().length >= 10, 'a reason of at least ten characters');
    assert.ok(['error', 'warning'].includes(entry.type));
  }
});

// K-8.12.2: the two tests below read the text of the first-frame helper (they used to look for `commit`, the moment the page was read from outside).
// The record is now taken in the page at its first animation frame; scripts/e2e-first-frame.test.mjs runs that script and its checks.
test('T-PROOF-016: the first frame is read from a dark page before the app runs', () => {
  const dark = E2E.slice(E2E.indexOf("'T-PROOF-016:"), E2E.indexOf("'T-PROOF-017:"));
  const helper = E2E.slice(E2E.indexOf('async function firstFrame'), E2E.indexOf("'T-PROOF-016:"));
  assert.match(dark, /theme: 'dark'/);
  assert.match(helper, /openPage\(browser, \{ colorScheme, theme \}\)/, 'the saved choice kc.theme is set by openPage');
  assert.match(helper, /page\.addInitScript\(FIRST_FRAME_SCRIPT\)/, 'the record is taken in the page at its first animation frame');
  assert.match(helper, /route\('\*\*\/main-\*\.js', \(route\) => route\.abort\(\)\)/, 'the app does not run');
  assert.match(helper, /__firstFrame/);
  assert.doesNotMatch(helper, /waitUntil/, 'no read at commit');
  assert.match(readFileSync(join(ROOT, 'frontend/e2e/proof-lib.mjs'), 'utf8'), /--c-bg/);
});

test('T-PROOF-017: the light choice wins over a dark system setting', () => {
  const light = E2E.slice(E2E.indexOf("'T-PROOF-017:"), E2E.indexOf("'T-PROOF-018:"));
  assert.match(light, /colorScheme: 'dark'/);
  assert.match(light, /theme: 'light'/);
  assert.match(light, /background: 'rgb\(251, 247, 242\)'/);
  assert.match(light, /firstFrame\(browser,/);
});

test('T-PROOF-018: the plan stays inside the limits of SPEC.md 5.4: the budget waits, the log is checked', () => {
  assert.deepEqual(RATES, { catalog_read: '60/min', quote: '30/min', discount_apply: '10/min', booking_create: '10/min', booking_lookup: '10/min', booking_change: '10/min' });
  assert.equal(scopeOf('GET', '/api/v1/classes/'), 'catalog_read');
  assert.equal(scopeOf('GET', '/api/v1/sessions/?class=x'), 'catalog_read');
  assert.equal(scopeOf('POST', '/api/v1/quotes/'), 'quote');
  assert.equal(scopeOf('POST', '/api/v1/discounts/apply/'), 'discount_apply');
  assert.equal(scopeOf('POST', '/api/v1/bookings/'), 'booking_create');
  assert.equal(scopeOf('GET', '/api/v1/bookings/KC-ABC123/'), 'booking_lookup');
  assert.equal(scopeOf('PATCH', '/api/v1/bookings/KC-ABC123/'), 'booking_change');
  assert.equal(scopeOf('GET', '/api/v1/health/'), null);
  assert.equal(scopeOf('GET', '/classes'), null);

  // A fake clock: the budget sleeps by moving the clock. 35 reservations of booking_create can never put more than 10 in one minute.
  let t = 0;
  const log = [];
  const budget = new Budget(PERMINUTE, { now: () => t, sleep: async (ms) => void (t += ms) });
  return (async () => {
    for (let i = 0; i < 35; i++) {
      await budget.reserve('booking_create', 1);
      log.push({ scope: 'booking_create', at: t });
    }
    assert.ok(maxPerMinute(log).booking_create <= PERMINUTE.booking_create);
    assert.deepEqual(overLimit(log, PERMINUTE), []);
    assert.ok(t > 0, 'the budget waited');
    const burst = Array.from({ length: 11 }, () => ({ scope: 'booking_create', at: 1000 }));
    assert.equal(overLimit(burst, PERMINUTE).length, 1, 'eleven creates in one minute are found');
    await assert.rejects(() => budget.reserve('booking_create', 11), /more than the limit/);
  })();
});

test('T-PROOF-019: the helper waits the seconds of Retry-After, tries once more, and also waits when the step threw after a 429', async () => {
  const waits = [];
  const sleep = async (ms) => void waits.push(ms);

  const page = fakePage();
  let runs = 0;
  await waitForRetryAfter(page, async () => {
    runs += 1;
    if (runs === 1) page.respond(429, { 'retry-after': '7' });
  }, { sleep });
  assert.equal(runs, 2);
  assert.deepEqual(waits, [8000]);

  // Review finding: a step that throws after the 429 (the page broke on the error answer) must wait and retry, not end the test.
  waits.length = 0;
  const page2 = fakePage();
  let runs2 = 0;
  await waitForRetryAfter(page2, async () => {
    runs2 += 1;
    if (runs2 === 1) {
      page2.respond(429, { 'retry-after': '3' });
      throw new Error('the page did not show the booking');
    }
  }, { sleep });
  assert.equal(runs2, 2);
  assert.deepEqual(waits, [4000]);

  // A step that throws with no 429 is a real failure and is thrown at once.
  const page3 = fakePage();
  let runs3 = 0;
  await assert.rejects(() => waitForRetryAfter(page3, async () => { runs3 += 1; throw new Error('real failure'); }, { sleep }), /real failure/);
  assert.equal(runs3, 1);

  // The listener is removed after every attempt.
  assert.equal(page.listenerCount?.('response') ?? 0, 0);

  // Limited five times in a row: gives up.
  const page4 = fakePage();
  await assert.rejects(() => waitForRetryAfter(page4, async () => page4.respond(429, { 'retry-after': '1' }), { sleep }), /still limited/);
});

test('T-PROOF-020: no bypass: the backend check passes and the e2e sources send no bypass', () => {
  const problems = checkNoBypass({ settings: join(ROOT, 'backend/studio/settings.py'), backend: join(ROOT, 'backend'), spec: join(ROOT, 'SPEC.md') });
  assert.deepEqual(problems, []);
  for (const name of ['proof.e2e.ts', 'proof-lib.mjs', 'sink-reach.ts', 'text-sinks.e2e.ts']) {
    const text = readFileSync(join(ROOT, 'frontend/e2e', name), 'utf8');
    assert.doesNotMatch(text, /DJANGO_THROTTLE|THROTTLE_RATES|NUM_PROXIES/, `${name} sets no bypass`);
  }
  const workflow = readFileSync(join(ROOT, '.github/workflows/e2e.yml'), 'utf8');
  assert.doesNotMatch(workflow, /THROTTLE|NUM_PROXIES/);
});

test('T-PERF-003: the layout shift is recorded as measured, with the page and the tool', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proof-'));
  recordProof(dir, 'layout_shift', { page: '/classes', value: 0.012, measured: true });
  recordProof(dir, 'layout_shift', { page: '/', value: 0, measured: true });
  const report = JSON.parse(readFileSync(join(dir, 'proof-report.json'), 'utf8'));
  assert.equal(report.layout_shift.length, 2);
  assert.ok(report.layout_shift.every((e) => e.measured === true));
  assert.throws(() => recordProof(dir, 'layout_shift', { page: '/x', value: 0.1 }), /measured/);
  assert.throws(() => recordProof(dir, 'layout_shift', { page: '/x', value: 'n/a', measured: true }), /number/);
});

test('T-PERF-004: the budget is set from the first run: no budget yet is not a failure, a later run is compared', () => {
  assert.deepEqual(layoutShiftBudget(0.02, null), { ok: true, budget: null, note: 'no budget yet: this first run sets it' });
  assert.equal(layoutShiftBudget(0.02, 0.05).ok, true);
  assert.equal(layoutShiftBudget(0.2, 0.05).ok, false);
});

// Review 2026-01-01 (issues 1 to 5): checks of the text of the suites that cannot run here (Playwright runs in GitHub Actions only).
const REACH = readFileSync(join(ROOT, 'frontend/e2e/sink-reach.ts'), 'utf8');
const section = (from, to) => E2E.slice(E2E.indexOf(`'${from}:`), E2E.indexOf(`'${to}:`));

test('T-PROOF-018: the reach actions of the corpus tests reserve from the same budget as the proof suite', () => {
  assert.match(REACH, /export function setReserve/);
  for (const scope of ['booking_create', 'booking_lookup', 'catalog_read']) assert.match(REACH, new RegExp(`reserve\\('${scope}'`), `sink-reach reserves ${scope}`);
  assert.match(E2E, /setReserve\(\(scope, n\) => budget\.reserve\(scope, n\)\)/);
  assert.match(E2E, /const budget = sharedBudget\(LIMITS, PROOF_DIR\)/);
  assert.doesNotMatch(E2E, /new Budget\(/, 'the two spec files draw from one budget');
  const sinks = readFileSync(join(ROOT, 'frontend/e2e/text-sinks.e2e.ts'), 'utf8');
  assert.match(sinks, /const budget = sharedBudget\(LIMITS, PROOF_DIR\)/);
  assert.match(sinks, /setReserve\(\(scope, n\) => budget\.reserve\(scope, n\)\)/);
  assert.match(sinks, /watchRequests\(page\)/);
  assert.match(sinks, /recordRequests\(PROOF_DIR, testInfo\.title\.split\(':'\)\[0\], takeCounts\(\), testInfo\.duration\)/);
  assert.match(E2E, /recordRequests\(PROOF_DIR, testInfo\.title\.split\(':'\)\[0\], takeCounts\(\), testInfo\.duration\)/);
  // K-8.12.4: T-PROOF-018 judges the record every worker of the proof project wrote (PROOF_DIR/suite-record.jsonl), not the array of one worker:
  // after a failed test Playwright starts a new worker, and its module state is empty.
  assert.match(E2E, /keepSuite\(PROOF_DIR\);/);
  assert.doesNotMatch(E2E, /const apiLog = suiteLog/);
  assert.match(section('T-PROOF-018', 'T-PROOF-019'), /overLimit\(record!\.api, LIMITS\)/);
  assert.match(section('T-PROOF-018', 'T-PROOF-019'), /expect\(record!\.throttled\)\.toEqual\(\[\]\)/);
  // book() reserves itself: callers must not reserve the same booking a second time.
  assert.doesNotMatch(E2E.slice(E2E.indexOf('async function bookOne'), E2E.indexOf('async function lookUp')), /reserve\('booking_create'/);
  assert.doesNotMatch(section('T-PROOF-011', 'T-PROOF-012'), /reserve\('booking_create'/);
  // The catalog read of openSession is a request the page event does not see: it is logged by hand (readSessions of sink-reach.ts, the one
  // place that reads the sessions of the suite since K-8.11.1; proof.e2e.ts has no copy of it).
  assert.doesNotMatch(E2E, /async function openSession/, 'proof.e2e.ts takes openSession from sink-reach.ts');
  assert.doesNotMatch(E2E, /apiLog\.push/);
  assert.match(REACH.slice(REACH.indexOf('async function readSessions')), /noteRequest\('catalog_read'\)/);
});

test('T-PROOF-004: the axe sweep visits the empty, loading, error and full states', () => {
  const sweep = E2E.slice(E2E.indexOf('async function checkStates'), E2E.indexOf("'T-PROOF-003:"));
  for (const state of ['empty', 'loading', 'error', 'full']) assert.match(sweep, new RegExp(`check\\('${state}`), `state ${state}`);
  assert.match(sweep, /skeleton-card/);
  assert.match(sweep, /sold-out|:disabled|\[disabled\]/);
});

test('T-PROOF-004: the held loading-state route ignores a request the page already cancelled', () => {
  const sweep = E2E.slice(E2E.indexOf('async function checkStates'), E2E.indexOf("'T-PROOF-003:"));
  assert.match(sweep, /await held; await route\.continue\(\)\.catch\(\(\) => undefined\);/);
});

test('T-PROOF-004: SWEEP_NAMES of the report script lists the same four states', async () => {
  const { SWEEP_NAMES } = await import('./proof-report.mjs');
  for (const state of ['empty', 'loading', 'error', 'full']) assert.ok(SWEEP_NAMES.some((n) => n.startsWith(state)), `state ${state}`);
});

test('T-PROOF-014: the console check judges the page of its own flow, not the messages of the corpus tests', () => {
  const check = section('T-PROOF-014', 'T-PROOF-015');
  assert.match(check, /consoleLog\.length/);
  assert.match(check, /consoleLog\.slice\(/);
  assert.doesNotMatch(check, /unexpectedConsole\(consoleLog\)/);
});

test('T-PROOF-011: the admin list test asserts that the hostile name is visible as text in the list', () => {
  assert.match(section('T-PROOF-011', 'T-PROOF-012'), /locator\('#result_list'\)[^;]*\.toContainText\(entry\.value\)/);
});

test('T-PROOF-001: a pointer event names the step after which it came', () => {
  const walk = section('T-PROOF-001', 'T-PROOF-002');
  assert.match(walk, /after \$\{last\}/);
  assert.match(walk, /expect\(pointer\(\), 'pointer events sent[^']*'\)\.toEqual\(\[\]\)/);
});

test('T-PROOF-001: frontend/e2e/package.json makes the e2e sources load as ES modules', () => {
  assert.deepEqual(JSON.parse(readFileSync(join(ROOT, 'frontend/e2e/package.json'), 'utf8')), { type: 'module' });
});

test('T-PROOF-018: the suite state is shared by every spec file of the worker: one budget, one log, counts per scope since the last take', async () => {
  const a = sharedBudget(PERMINUTE);
  assert.equal(sharedBudget(PERMINUTE), a, 'the same budget instance is returned again');
  assert.ok(a instanceof Budget);
  takeCounts();
  const before = suiteLog.length;
  noteRequest('catalog_read');
  noteRequest('catalog_read');
  noteRequest('quote');
  noteLimited();
  assert.equal(suiteLog.length, before + 3);
  assert.deepEqual(suiteLog.slice(before).map((e) => e.scope), ['catalog_read', 'catalog_read', 'quote']);
  assert.ok(suiteLog.slice(before).every((e) => typeof e.at === 'number'));
  assert.deepEqual(takeCounts(), { per_scope: { catalog_read: 2, quote: 1 }, rate_limited: 1 });
  assert.deepEqual(takeCounts(), { per_scope: {}, rate_limited: 0 }, 'a take starts a new count');
  assert.equal(globalThis[Symbol.for('kc.proof.suite')].suiteLog, suiteLog);
});

test('T-PROOF-018: watchRequests counts every throttled API request of the page and every 429, and nothing else', () => {
  takeCounts();
  const bus = new EventEmitter();
  watchRequests({ on: (e, f) => bus.on(e, f) });
  const request = (method, url) => bus.emit('request', { method: () => method, url: () => url });
  request('GET', 'http://127.0.0.1:8000/api/v1/classes/');
  request('POST', 'http://127.0.0.1:8000/api/v1/quotes/');
  request('GET', 'http://127.0.0.1:8000/classes');
  request('GET', 'http://127.0.0.1:8000/main.js');
  bus.emit('response', { status: () => 200 });
  bus.emit('response', { status: () => 429 });
  assert.deepEqual(takeCounts(), { per_scope: { catalog_read: 1, quote: 1 }, rate_limited: 1 });
});

test('T-PROOF-018: the request counts are recorded per scope and per test in proof-report.json and bad numbers are refused', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proof-'));
  recordRequests(dir, 'T-SEC-051', { per_scope: { catalog_read: 40, quote: 2 }, rate_limited: 0 }, 1200);
  recordRequests(dir, 'T-PROOF-003', { per_scope: { catalog_read: 5 }, rate_limited: 1 }, 800);
  const report = JSON.parse(readFileSync(join(dir, 'proof-report.json'), 'utf8'));
  assert.equal(report.requests.measured, true);
  assert.deepEqual(report.requests.per_scope, { catalog_read: 45, quote: 2 });
  assert.equal(report.requests.rate_limited, 1);
  assert.deepEqual(report.requests.per_test['T-SEC-051'], { per_scope: { catalog_read: 40, quote: 2 }, rate_limited: 0, duration_ms: 1200 });
  assert.deepEqual(report.requests.per_test['T-PROOF-003'].per_scope, { catalog_read: 5 });
  assert.throws(() => recordRequests(dir, 'T-X', { per_scope: { catalog_read: 1.5 }, rate_limited: 0 }, 1), /integer/);
  assert.throws(() => recordRequests(dir, 'T-X', { per_scope: { catalog_read: -1 }, rate_limited: 0 }, 1), /integer/);
  assert.throws(() => recordRequests(dir, 'T-X', { per_scope: {}, rate_limited: 'no' }, 1), /integer/);
  assert.throws(() => recordRequests(dir, 'T-X', { per_scope: {}, rate_limited: 0 }, Number.NaN), /number/);
  assert.equal(JSON.parse(readFileSync(join(dir, 'proof-report.json'), 'utf8')).requests.per_test['T-X'], undefined, 'nothing is written for a refused entry');
});

test('T-SEC-051: the result of every sink and entry is recorded in proof-report.json as measured, and a value that is no result is refused', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proof-'));
  assert.equal(readCorpus(dir), null, 'no report yet');
  recordProof(dir, 'layout_shift', { page: '/', value: 0, measured: true });
  assert.equal(readCorpus(dir), null, 'a report without a corpus section');
  const results = { 'details-name': { 'H-001': 'checked', 'H-002': 'failed: window.__pwned was set' }, 'review-name': { 'H-001': 'shown as text' } };
  const modes = { 'details-name': 'full', 'review-name': 'sampled (13 of 54)' };
  recordCorpus(dir, results, modes);
  const report = JSON.parse(readFileSync(join(dir, 'proof-report.json'), 'utf8'));
  assert.equal(report.corpus.measured, true);
  assert.deepEqual(report.corpus.sinks, results);
  assert.deepEqual(report.corpus.modes, modes, 'how much of its values each sink ran');
  assert.equal(report.layout_shift.length, 1, 'the other sections stay');
  assert.deepEqual(readCorpus(dir), results);
  for (const bad of ['passed', '', 7, null, undefined, 'Checked']) assert.throws(() => recordCorpus(dir, { s: { e: bad } }, { s: 'full' }), /result/, String(bad));
  for (const bad of ['sampled', 'sampled (0 of 5)', 'sampled (6 of 5)', 'partial', '', 7, undefined]) {
    assert.throws(() => recordCorpus(dir, { s: { e: 'checked' } }, { s: bad }), /mode/, String(bad));
  }
  assert.throws(() => recordCorpus(dir, { s: { e: 'checked' } }), /mode/, 'a sink without a mode');
  assert.deepEqual(readCorpus(dir), results, 'a refused record leaves the report as it was');
  assert.deepEqual(readCorpusModes(dir), modes);
  assert.equal(readCorpusModes(mkdtempSync(join(tmpdir(), 'proof-'))), null);
});

test('T-PROOF-009: every page-load reservation of proof.e2e.ts uses the shared PAGE_READS, no catalog_read page reserve is a literal 6', () => {
  const reach = readFileSync(join(ROOT, 'frontend/e2e/sink-reach.ts'), 'utf8');
  assert.match(reach, /^export const PAGE_READS = 3;$/m, 'PAGE_READS is exported from sink-reach.ts');
  assert.match(E2E, /import \{[^}]*\bPAGE_READS\b[^}]*\} from '\.\/sink-reach'/, 'proof.e2e.ts imports PAGE_READS');
  assert.equal([...E2E.matchAll(/reserve\('catalog_read', PAGE_READS\)/g)].length, 3, 'visit, lookUp and firstFrame');
  assert.doesNotMatch(E2E, /reserve\('catalog_read', 6\)/);
});

// ---------------------------------------------------------------------------------------------------------------------
// K-8.10.1: an empty rate window at the start of the proof tests, and a failed wait that explains itself.

/** A Budget on a fake clock: a sleep moves the clock. `slept` lists every sleep. */
function clockBudget(extra = {}) {
  const clock = { t: 0, slept: [] };
  const budget = new Budget(PERMINUTE, { now: () => clock.t, sleep: async (ms) => void ((clock.t += ms), clock.slept.push(ms)), ...extra });
  return { clock, budget };
}

test('T-PROOF-018: idle() waits until the last recorded call of every scope is 61 s old', async () => {
  const { clock, budget } = clockBudget();
  await budget.reserve('booking_create', 3); // t = 0
  clock.t = 20_000;
  await budget.reserve('booking_lookup', 1); // the last call of any scope, 20 s
  clock.t = 25_000;
  await budget.idle();
  assert.equal(clock.t, 20_000 + IDLE_MS, 'it returned when the last call was 61 s old, not before');
  assert.equal(IDLE_MS, 61_000);
  assert.deepEqual(clock.slept, [20_000 + IDLE_MS - 25_000], 'one sleep for the time that was left, no fixed sleep');
});

test('T-PROOF-018: idle() returns at once on an empty budget, and when the last call is already older than 61 s', async () => {
  const empty = clockBudget();
  await empty.budget.idle();
  assert.deepEqual(empty.clock.slept, []);
  assert.equal(empty.clock.t, 0);
  const old = clockBudget();
  await old.budget.reserve('quote', 2);
  old.clock.t = IDLE_MS;
  await old.budget.idle();
  assert.deepEqual(old.clock.slept, [], 'a call that is exactly 61 s old is outside the window');
});

test('T-PROOF-018: idle() never waits longer than 61 s after the last call, whatever the scope, and a late wake-up does not make it sleep again', async () => {
  for (const [scope, at] of [['catalog_read', 0], ['discount_apply', 7_000], ['booking_change', 59_999]]) {
    const { clock, budget } = clockBudget();
    clock.t = at;
    await budget.reserve(scope, 1);
    await budget.idle();
    assert.equal(clock.t, at + IDLE_MS, scope);
    assert.ok(clock.t - at <= IDLE_MS);
  }
  // A sleep that wakes up late: the clock is 5 s past the end, idle() returns and does not sleep again.
  let t = 0;
  const slept = [];
  const budget = new Budget(PERMINUTE, { now: () => t, sleep: async (ms) => { slept.push(ms); t += ms + 5_000; } });
  await budget.reserve('booking_create', 1);
  await budget.idle();
  assert.deepEqual(slept, [IDLE_MS]);
  // A call recorded while it waits moves the end: idle() looks again.
  t = 0;
  const again = [];
  const second = new Budget(PERMINUTE, { now: () => t, sleep: async (ms) => { again.push(ms); t += ms; if (again.length === 1) await second.reserve('quote', 1); } });
  await second.reserve('booking_lookup', 1);
  await second.idle();
  assert.deepEqual(again, [IDLE_MS, IDLE_MS]);
});

test('T-PROOF-018: a Budget starts from the calls an earlier worker wrote, so idle() and reserve() see them', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'proof-'));
  assert.deepEqual(readWindow(dir), {}, 'no file: an empty window');
  const first = clockBudget({ onRecord: (calls) => writeWindow(dir, calls) });
  first.clock.t = 1_000_000;
  await first.budget.reserve('booking_lookup', 10);
  assert.deepEqual(readWindow(dir).booking_lookup.length, 10);
  // The next worker: a new Budget, the file as its start, 30 s later.
  const next = clockBudget({ calls: readWindow(dir) });
  next.clock.t = 1_030_000;
  await next.budget.reserve('booking_lookup', 1);
  assert.equal(next.clock.t, 1_000_000 + 61_000, 'the 11th look-up waits for the first ten to leave the window');
  const another = clockBudget({ calls: readWindow(dir) });
  another.clock.t = 1_030_000;
  await another.budget.idle();
  assert.equal(another.clock.t, 1_000_000 + IDLE_MS);
  // A file that is not a window is ignored.
  writeWindow(dir, { quote: ['x'], catalog_read: [5] });
  assert.deepEqual(readWindow(dir), { catalog_read: [5] });
});

test('T-PROOF-018: the window is handed from the sinks worker to the proof worker through PROOF_DIR (each project has its own worker)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proof-'));
  const lib = join(ROOT, 'frontend/e2e/proof-lib.mjs');
  const run = (code) => spawnSync(process.execPath, ['--input-type=module', '-e', `import { sharedBudget } from ${JSON.stringify(lib)}; ${code}`], { encoding: 'utf8' });
  const sinks = run(`const b = sharedBudget({ booking_lookup: 10, quote: 30 }, ${JSON.stringify(dir)}); await b.reserve('booking_lookup', 4);`);
  assert.equal(sinks.status, 0, sinks.stderr);
  const proof = run(`const b = sharedBudget({ booking_lookup: 10, quote: 30 }, ${JSON.stringify(dir)}); console.log(JSON.stringify(b.snapshot()));`);
  assert.equal(proof.status, 0, proof.stderr);
  assert.equal(JSON.parse(proof.stdout).booking_lookup.length, 4, 'the second process knows the 4 look-ups of the first');
  const playwright = readFileSync(join(ROOT, 'frontend/playwright.config.ts'), 'utf8');
  assert.match(playwright, /name: 'sinks'/);
  assert.match(playwright, /name: 'proof'/);
});

test('T-PROOF-001: the first test of proof.e2e.ts waits for an empty rate window before it sends anything', () => {
  const first = E2E.slice(E2E.indexOf("test('T-PROOF-001:"), E2E.indexOf("test('T-PROOF-002:"));
  assert.match(first, /await budget\.idle\(\);/);
  assert.ok(first.indexOf('budget.idle()') < first.indexOf('openPage('), 'idle() comes before the first page is opened');
  assert.equal([...E2E.matchAll(/budget\.idle\(\)/g)].length, 1, 'once: the reserve() calls keep the later tests inside the limits');
  assert.doesNotMatch(E2E, /setTimeout|waitForTimeout\(\s*6\d{3,}/, 'no fixed sleep of a minute');
});

/**
 * A page stand-in with url(), locator(ALERT).allInnerTexts() and locator('main').first().{count,innerText}. `alerts` is the list of texts of the
 * elements with role alert or class error (in document order), `main` the text of main (absent: no main), `broken` makes the alert read throw.
 */
function textPage(url, { alerts = [], main, broken = false } = {}) {
  return {
    url: () => url,
    locator: (selector) => {
      if (selector === ALERT) return { allInnerTexts: async () => { if (broken) throw new Error('page closed'); return alerts; } };
      assert.equal(selector, 'main');
      return { first: () => ({ count: async () => (main === undefined ? 0 : 1), innerText: async () => main }) };
    },
  };
}
const ALERT = '[role="alert"]:visible, [class*="error"]:visible, .problem-box:visible';

test('T-PROOF-001: a wait that times out says the alert or error text (200 characters) before the main text (300), the URL and the 429 count', async () => {
  takeCounts();
  noteLimited();
  noteLimited();
  const alerting = textPage('http://127.0.0.1:8000/manage', { alerts: ['Too many tries.\n  Wait 12 seconds.'], main: 'Find my booking' });
  await assert.rejects(
    () => waitShown(alerting, 'the booking after Find my booking', async () => { throw new Error('locator.waitFor: Timeout 30000ms exceeded.\n  - waiting for locator'); }),
    (error) => {
      assert.match(error.message, /^the booking after Find my booking did not appear\./);
      assert.match(error.message, /URL: http:\/\/127\.0\.0\.1:8000\/manage\./);
      assert.match(error.message, /Alert or error text: "Too many tries\. Wait 12 seconds\."\. Main text: "Find my booking"\./);
      assert.ok(error.message.indexOf('Alert or error text') < error.message.indexOf('Main text'), 'the alert comes before the main text');
      assert.match(error.message, /429 answers in this test: 2\./);
      assert.match(error.message, /Cause: locator\.waitFor: Timeout 30000ms exceeded\.$/);
      assert.ok(error.cause instanceof Error);
      return true;
    },
  );
  assert.equal(peekLimited(), 2, 'looking does not reset the count');
  takeCounts();
});

test('T-PROOF-001: the alert text is cut to 200 characters and the main text to 300, so a long main text no longer hides the reason', async () => {
  const reason = 'That time is full and no other time has room. ';
  const long = `${reason}${'x'.repeat(400)}`;
  const page = textPage('http://x/book/review', { alerts: [long], main: `${'a '.repeat(400)}` });
  const shown = await describePage(page);
  assert.ok(shown.alert.length <= 203, 'cut to 200 characters (and "...")');
  assert.ok(shown.alert.startsWith('That time is full'), 'the reason is at the start');
  assert.ok(shown.text.length <= 303, 'main is cut to 300 characters (and "...")');
  await assert.rejects(() => waitShown(page, 'x', async () => { throw new Error('t'); }), (error) => {
    const at = error.message;
    assert.ok(at.indexOf('That time is full') > 0 && at.indexOf('That time is full') < at.indexOf('Main text: "a a'), 'the reason is read before the long main text');
    return true;
  });
});

test('T-PROOF-001: every alert or error element is shown (one with no text is skipped, one inside another is not repeated), and nothing found says so', async () => {
  const many = await describePage(textPage('http://x/', { alerts: ['', 'Error: Seats are gone. Retry', 'Error: Seats are gone.', 'Name is required', 'Name is required'], main: 'm' }));
  assert.equal(many.alert, 'Error: Seats are gone. Retry | Name is required');
  assert.equal((await describePage(textPage('http://x/', { alerts: ['', '  '], main: 'm' }))).alert, null, 'empty live regions are not an alert');
  await assert.rejects(() => waitShown(textPage('http://x/', { main: 'm' }), 'x', async () => { throw new Error('t'); }), /Alert or error text: none\. Main text: "m"\./);
  assert.deepEqual(await describePage(textPage('http://x/blank', {})), { url: 'http://x/blank', alert: null, text: '(no main element)' });
  const broken = await describePage(textPage('http://x/', { broken: true, main: 'm' }));
  assert.equal(broken.alert, null, 'an element that cannot be read is skipped, not thrown');
  assert.equal(await waitShown(textPage('http://x/', { main: 'm' }), 'x', async () => 7), 7, 'a wait that works returns its value');
});

test('T-PROOF-001: the selector of the alert text matches the markup of the review page that shows a refused booking', () => {
  // The reason of a refused booking stands in <div class="problem-box"><p><app-status kind="error"> (review-page.ts); its class is status-error, not error.
  const review = readFileSync(join(ROOT, 'frontend/src/app/features/booking/review-page.ts'), 'utf8');
  assert.match(review, /<div class="problem-box">\s*<p><app-status kind="error">\{\{ p\.message \}\}/);
  const status = readFileSync(join(ROOT, 'frontend/src/app/ui/status.ts'), 'utf8');
  assert.match(status, /'status status-' \+ kind\(\)/);
  assert.match(ALERT, /\[class\*="error"\]/);
  assert.match(ALERT, /\.problem-box/);
  assert.ok(readFileSync(join(ROOT, 'frontend/e2e/proof-lib.mjs'), 'utf8').includes(ALERT), 'proof-lib.mjs uses this selector');
});

test('T-PROOF-001: the text of a failed wait never holds the admin password or the secret key', async () => {
  const before = { ...process.env };
  process.env.DJANGO_ADMIN_PASSWORD = 'hunter2-hunter2';
  try {
    const page = textPage('http://x/admin/login/?pw=hunter2-hunter2', { alerts: ['Error: wrong password hunter2-hunter2'], main: 'Wrong password hunter2-hunter2 for staff' });
    await assert.rejects(() => waitShown(page, 'the admin list', async () => { throw new Error('Timeout while typing hunter2-hunter2'); }), (error) => {
      assert.doesNotMatch(error.message, /hunter2/);
      assert.match(error.message, /\[hidden\]/);
      return true;
    });
  } finally {
    process.env.DJANGO_ADMIN_PASSWORD = before.DJANGO_ADMIN_PASSWORD;
    if (before.DJANGO_ADMIN_PASSWORD === undefined) delete process.env.DJANGO_ADMIN_PASSWORD;
  }
  assert.equal(safeText('a   b\n c', []), 'a b c');
});

test('T-PROOF-001: walkByKeyboard and every wait for a result after a submit or a page load in the e2e sources go through waitShown', () => {
  const reach = readFileSync(join(ROOT, 'frontend/e2e/sink-reach.ts'), 'utf8');
  const walk = E2E.slice(E2E.indexOf('async function walkByKeyboard'), E2E.indexOf('/** Counts pointer events'));
  assert.doesNotMatch(walk, /await page\.waitForURL/, 'the walk waits for a URL through urlIs() only');
  assert.match(walk, /urlIs\(page, '\*\*\/book\/confirmation'\)/);
  assert.match(walk, /shown\(page, 'the booking after Find my booking \(Enter on the manage form\)'/);
  // A bare wait is allowed only inside a waitShown(...) call or its callback.
  for (const [name, source] of [['proof.e2e.ts', E2E], ['sink-reach.ts', reach]]) {
    const lines = source.split('\n');
    lines.forEach((line, i) => {
      if (!/\.(waitFor|waitForURL|waitForEvent)\(/.test(line) || /\.waitFor\(\{ timeout/.test(line)) return;
      const around = lines.slice(Math.max(0, i - 8), i + 5).join('\n');
      assert.match(around, /waitShown\(|shown\(|urlIs\(/, `${name}:${i + 1} waits without explaining: ${line.trim()}`);
    });
  }
  assert.match(E2E, /const urlIs = /);
});

test('T-PROOF-018: a 429 of the page and of page.request is counted for the test that saw it, and the per-test count is recorded', () => {
  assert.match(E2E.slice(E2E.indexOf('function track')), /if \(r\.status\(\) === 429\) \{[^}]*noteLimited\(\)/);
  const read = REACH.slice(REACH.indexOf('async function readSessions'));
  assert.match(read.slice(0, 900), /response\.status\(\) === 429\) \{\n\s+noteLimited\(\)/, 'sink-reach.ts: the sessions read counts its own 429');
  const dir = mkdtempSync(join(tmpdir(), 'proof-'));
  recordRequests(dir, 'T-PROOF-001', { per_scope: { booking_lookup: 1 }, rate_limited: 3 }, 500);
  assert.equal(JSON.parse(readFileSync(join(dir, 'proof-report.json'), 'utf8')).requests.per_test['T-PROOF-001'].rate_limited, 3);
});

test('T-VIS-086: the T-PROOF-007 failure message lists the first 5 elements beyond clientWidth, and the limit line is unchanged (F-VIS-OVF-2)', () => {
  const zoom = E2E.slice(E2E.indexOf("'T-PROOF-007:"), E2E.indexOf("'T-PROOF-008:"));
  assert.match(zoom, /getBoundingClientRect\(\)\.right/, 'the test reads the right edge of each element');
  assert.match(zoom, /clientWidth/);
  assert.match(zoom, /\.slice\(0,\s*5\)/, 'the message lists the first 5 elements');
  assert.ok(zoom.includes('toBeLessThanOrEqual(wide.clientWidth + 1)'), 'the limit line stays');
});

test('T-VIS-088: the T-PROOF-007 failure message names an element by getAttribute class, so an svg does not print [object SVGAnimatedString] (F-VIS-OVF-2)', () => {
  const zoom = E2E.slice(E2E.indexOf("'T-PROOF-007:"), E2E.indexOf("'T-PROOF-008:"));
  assert.match(zoom, /getAttribute\('class'\)/, 'the class comes from the attribute');
  assert.ok(!/\$\{el\.className\}/.test(zoom), 'el.className is an SVGAnimatedString on an svg');
});
