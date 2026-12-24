// F-PROOF-02, F-PROOF-06, F-PROOF-08, NF-PERF-02: the helpers of frontend/e2e/proof.e2e.ts. Plain ES module without
// dependencies, so its logic is tested in Node (scripts/e2e-proof.test.mjs) and the browser run in GitHub Actions uses the same code.
// Throttle-safe by design (SPEC.md 5.4, D-28): the suite waits, it never raises a limit or sends a bypass.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MINUTE = 60_000;
/** idle() waits until the last recorded call is this old: the window of one minute plus one second for the difference of the clocks. */
export const IDLE_MS = 61_000;
const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-08: the throttle scopes of SPEC.md 5.4 and the helpers that keep the suite inside them.

/** The throttle scope of an API request, or null when it is not throttled (health, pages, assets). */
export function scopeOf(method, url) {
  const path = new URL(url, 'http://app.invalid').pathname;
  const verb = method.toUpperCase();
  if (verb === 'GET' && /^\/api\/v1\/(classes|sessions|exchange-rates)\/(?:[^/]+\/)?$/.test(path)) return 'catalog_read';
  if (verb === 'POST' && path === '/api/v1/quotes/') return 'quote';
  if (verb === 'POST' && path === '/api/v1/discounts/apply/') return 'discount_apply';
  if (verb === 'POST' && path === '/api/v1/bookings/') return 'booking_create';
  if (/^\/api\/v1\/bookings\/[^/]+\/$/.test(path)) {
    if (verb === 'GET') return 'booking_lookup';
    if (verb === 'PATCH') return 'booking_change';
  }
  return null;
}

/** Highest number of requests of each scope inside any window of one minute. `log` is a list of { scope, at } (at in ms). */
export function maxPerMinute(log) {
  const byScope = {};
  for (const { scope, at } of log) (byScope[scope] ??= []).push(at);
  const result = {};
  for (const [scope, times] of Object.entries(byScope)) {
    times.sort((a, b) => a - b);
    result[scope] = Math.max(...times.map((start) => times.filter((t) => t >= start && t < start + MINUTE).length));
  }
  return result;
}

/** Scopes whose highest count per minute is above the limit: [{ scope, count, limit }]. `limits` is { scope: calls per minute }. */
export function overLimit(log, limits) {
  return Object.entries(maxPerMinute(log))
    .filter(([scope, count]) => count > (limits[scope] ?? Infinity))
    .map(([scope, count]) => ({ scope, count, limit: limits[scope] }));
}

/**
 * A sliding-window budget: `reserve(scope, n)` returns when n more calls of the scope fit into the limit of the last minute,
 * and waits (sleeps) until then. The margin covers the difference between the client clock and the server clock.
 */
export class Budget {
  #limits;
  #now;
  #sleep;
  #margin;
  #calls = {};
  #onRecord;

  /**
   * `calls` is { scope: [times in ms] } recorded by an earlier Budget (see readWindow), so that a worker that starts later still knows
   * what the first one sent. `onRecord(calls)` is called after every reserve with everything recorded (see writeWindow).
   */
  constructor(limits, { now = Date.now, sleep = defaultSleep, margin = 1000, calls = {}, onRecord = undefined } = {}) {
    this.#limits = limits;
    this.#now = now;
    this.#sleep = sleep;
    this.#margin = margin;
    this.#onRecord = onRecord;
    for (const [scope, times] of Object.entries(calls)) this.#calls[scope] = [...times].sort((a, b) => a - b);
  }

  /** A copy of the recorded calls: { scope: [times in ms] }. */
  snapshot() {
    return Object.fromEntries(Object.entries(this.#calls).map(([scope, times]) => [scope, [...times]]));
  }

  /**
   * Returns when the sliding window of EVERY scope has no recorded call in the last 61 seconds (IDLE_MS). It reads the clock of the
   * Budget and the recorded calls and sleeps for the time that is left until the last call is 61 seconds old: it is a wait for a rate
   * window to expire, not a fixed sleep. With no recorded call it returns at once, and it never waits longer than 61 s after the last call.
   */
  async idle() {
    for (;;) {
      const now = this.#now();
      let last = -Infinity;
      for (const times of Object.values(this.#calls)) if (times.length > 0) last = Math.max(last, times[times.length - 1]);
      const free = last + IDLE_MS;
      if (free <= now) return;
      await this.#sleep(free - now);
    }
  }

  async reserve(scope, n = 1) {
    const limit = this.#limits[scope];
    if (limit === undefined) throw new Error(`unknown throttle scope ${scope}`);
    if (n > limit) throw new Error(`${n} calls of ${scope} are more than the limit of ${limit} per minute`);
    const calls = (this.#calls[scope] ??= []);
    for (;;) {
      const now = this.#now();
      while (calls.length > 0 && calls[0] + MINUTE + this.#margin <= now) calls.shift();
      if (calls.length + n <= limit) {
        for (let i = 0; i < n; i++) calls.push(now);
        this.#onRecord?.(this.snapshot());
        return;
      }
      await this.#sleep(Math.max(1, calls[0] + MINUTE + this.#margin - now));
    }
  }
}

/**
 * Runs `step`; when the page saw a 429 meanwhile, waits the seconds of its Retry-After (plus one) and runs it again (D-28).
 * A step that throws after a 429 (the page broke on the error answer) is waited for and run again as well. A step that throws
 * with no 429 is a real failure and is thrown at once. Gives up after `attempts` waits.
 */
export async function waitForRetryAfter(page, step, { sleep = defaultSleep, attempts = 5 } = {}) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    let wait = 0;
    const seen = (response) => {
      if (response.status() === 429) wait = Math.max(wait, Number(response.headers()['retry-after'] ?? '1') || 1);
    };
    page.on('response', seen);
    let failure = null;
    try {
      await step();
    } catch (error) {
      failure = error;
    } finally {
      page.off('response', seen);
    }
    if (wait === 0) {
      if (failure !== null) throw failure;
      return;
    }
    await sleep((wait + 1) * 1000);
  }
  throw new Error(`still limited after ${attempts} waits`);
}

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-01: what a form field holds right before Enter.

/** How many characters of a field value an error message shows: the values of the suite are fake, but a message is short. */
export const TYPED_SHOWN = 12;

/**
 * Null when the field `held` holds exactly what was `typed`; else one sentence that names the field, says whether it is missing, empty or different,
 * shows the first 12 characters of what it holds and the URL. `held` is null when the field is not on the page. Also a problem: nothing to type.
 */
export function typedProblem({ field, selector, typed, held, url }) {
  const shown = (text) => JSON.stringify(text.slice(0, TYPED_SHOWN));
  const at = `Before Enter the field ${field} (${selector}) at ${url}`;
  if (typed === '') return `${at}: there was nothing to type, the value of ${field} is empty.`;
  if (held === null || held === undefined) return `${at} is not on the page.`;
  if (held === '') return `${at} is empty (${typed.length} characters were typed, first ${Math.min(typed.length, TYPED_SHOWN)}: ${shown(typed)}).`;
  if (held !== typed) return `${at} is different from what was typed: it holds ${held.length} characters, first ${Math.min(held.length, TYPED_SHOWN)}: ${shown(held)}; ${typed.length} were typed, first ${Math.min(typed.length, TYPED_SHOWN)}: ${shown(typed)}.`;
  return null;
}

/** How many characters of the text of the focused element a message shows (Part 10b). */
export const FOCUS_TEXT_SHOWN = 30;

/**
 * One phrase that says where the focus is: "focus is on <tag>#<id> (class "...", text "...")". `active` is { tag, id, className, text } read from
 * document.activeElement, or null when nothing has the focus. The text is cut to 30 characters (fake data of the suite).
 */
export function focusNote(active) {
  if (!active) return 'focus is on nothing';
  const text = JSON.stringify(String(active.text ?? '').slice(0, FOCUS_TEXT_SHOWN));
  return `focus is on ${String(active.tag).toLowerCase()}#${active.id || '(no id)'} (class ${JSON.stringify(active.className ?? '')}, text ${text})`;
}

/** A problem sentence of typedProblem with the focus note appended; null stays null. */
export function withFocus(problem, active) {
  return problem === null ? null : `${problem} ${focusNote(active)}.`;
}

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-02: axe results. A violation fails the run and the report is attached by the caller.

/** One line per violation: rule id, impact, help text, and the targets of the nodes. */
export function formatViolations(results) {
  return results.violations
    .map((v) => `${v.id} (${v.impact ?? 'no impact'}): ${v.help}\n${v.nodes.map((n) => `    ${n.target.join(' ')}`).join('\n')}`)
    .join('\n');
}

/** An Error that names the page and lists the violations, or null when there is none. */
export function violationsError(label, results) {
  if (results.violations.length === 0) return null;
  return new Error(`axe found ${results.violations.length} violation(s) on ${label}\n${formatViolations(results)}`);
}

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-06: the expected console list. Each entry has a reason. Everything else of type error or warning fails the run.

export const EXPECTED_CONSOLE = [
  {
    type: 'error',
    pattern: /^Failed to load resource: the server responded with a status of 404\b/,
    sample: 'Failed to load resource: the server responded with a status of 404 (Not Found)',
    reason: 'the "not found" test looks up a reference that does not exist and the browser logs the 404 answer of the API',
  },
];

/** The console messages of type error or warning that are not on the expected list. */
export function unexpectedConsole(messages) {
  return messages.filter((m) => (m.type === 'error' || m.type === 'warning') && !EXPECTED_CONSOLE.some((e) => e.type === m.type && e.pattern.test(m.text)));
}

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-07: the first frame. The record is taken inside the page at the first animation frame, not by the test after `goto`: a test that reads
// the page from outside at `commit` can run before the page has parsed theme-init.js (T-PROOF-016 passed once and failed once on the same code).

/**
 * Init script (Page.addScriptToEvaluateOnNewDocument, so it runs before the page's own scripts and is not held by the CSP). At the first animation
 * frame of a document that has a body (a frame before the body exists cannot show the page) it stores in window.__firstFrame: `theme` (the
 * data-theme of <html>, null when none), `token` (the raw value of --c-bg), `expected` (the colour var(--c-bg) resolves to, found with a probe
 * element that is added and removed inside the callback) and `bg` (the computed background colour of <body>); `skipped` counts the frames before the body.
 * It stores once: a later frame never overwrites the first one.
 */
export const FIRST_FRAME_SCRIPT = `(function () {
  var skipped = 0;
  function record() {
    var body = document.body;
    if (!body) { skipped += 1; requestAnimationFrame(record); return; }
    var root = document.documentElement;
    var probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--c-bg)';
    root.append(probe);
    var expected = getComputedStyle(probe).backgroundColor;
    probe.remove();
    window.__firstFrame = {
      theme: root.dataset.theme === undefined ? null : root.dataset.theme,
      token: getComputedStyle(root).getPropertyValue('--c-bg').trim(),
      expected: expected,
      bg: getComputedStyle(body).backgroundColor,
      skipped: skipped,
    };
  }
  requestAnimationFrame(record);
})();`;

/**
 * What is wrong with the record of the first frame (`window.__firstFrame`) against the theme and the background colour it must have:
 * a missing record, a theme other than `theme`, a --c-bg that does not resolve to `background`, and a body that is not painted with that token.
 * An empty list means the first frame had the theme and the background token.
 */
export function firstFrameProblems(frame, { theme, background }) {
  if (frame === null || frame === undefined || typeof frame !== 'object') return ['no record of the first frame: window.__firstFrame was not set'];
  const problems = [];
  if (frame.theme !== theme) problems.push(`the first frame has the theme ${JSON.stringify(frame.theme)}, expected ${JSON.stringify(theme)}`);
  if (frame.expected !== background) problems.push(`the token --c-bg of the first frame resolves to ${JSON.stringify(frame.expected)} (value ${JSON.stringify(frame.token)}), expected ${JSON.stringify(background)}`);
  if (frame.bg !== frame.expected) problems.push(`the body of the first frame has the background ${JSON.stringify(frame.bg)}, not the token ${JSON.stringify(frame.expected)}`);
  return problems;
}

// ---------------------------------------------------------------------------------------------------------------------
// NF-PERF-02: layout shift. The report holds measured values only.

/** Init script: collects the layout shifts that happen without recent input in window.__shift (the value of CLS). */
export const SHIFT_SCRIPT =
  "window.__shift = 0; new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__shift += e.value; }).observe({ type: 'layout-shift', buffered: true });";

/** The budget is set from the first run: with no budget yet the first value passes and becomes the budget. */
export function layoutShiftBudget(value, budget) {
  if (budget === null || budget === undefined) return { ok: true, budget: null, note: 'no budget yet: this first run sets it' };
  return { ok: value <= budget, budget };
}

/** Appends a measured entry to `section` of <dir>/proof-report.json. Refuses anything that is not a measured number. */
export function recordProof(dir, section, entry) {
  if (entry.measured !== true) throw new Error(`entry of ${section} is not marked measured`);
  if (typeof entry.value !== 'number' || !Number.isFinite(entry.value)) throw new Error(`entry of ${section} has no number as value`);
  const file = join(dir, 'proof-report.json');
  let report = {};
  try {
    report = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    mkdirSync(dir, { recursive: true });
  }
  (report[section] ??= []).push(entry);
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
}

// ---------------------------------------------------------------------------------------------------------------------
// The state the spec files of one worker share: text-sinks.e2e.ts and proof.e2e.ts run in the same worker (workers: 1), so the request log,
// the counts and the budget live on globalThis and both files draw from the same sliding window (SPEC.md 5.4, D-28).

const SUITE = Symbol.for('kc.proof.suite');
const suite = (globalThis[SUITE] ??= { suiteLog: [], counts: { per_scope: {}, rate_limited: 0 }, budget: null, recordDir: null });

/** Every throttled request of the worker as { scope, at }: the log T-PROOF-018 checks against the limits. */
export const suiteLog = suite.suiteLog;

/** Logs one request of `scope` and counts it. */
export function noteRequest(scope) {
  const at = Date.now();
  suite.suiteLog.push({ scope, at });
  if (suite.recordDir !== null) appendSuite(suite.recordDir, 'api', { scope, at });
  suite.counts.per_scope[scope] = (suite.counts.per_scope[scope] ?? 0) + 1;
}

/** Counts one 429 answer. */
export function noteLimited() {
  suite.counts.rate_limited += 1;
}

/** The counts since the last take: { per_scope, rate_limited }. Starts a new count. */
export function takeCounts() {
  const taken = suite.counts;
  suite.counts = { per_scope: {}, rate_limited: 0 };
  return taken;
}

// ---------------------------------------------------------------------------------------------------------------------
// The record of the proof worker that outlives it (K-8.12.4). Playwright starts a new worker after a test failed, and a new worker has empty
// module state. The checks that look at the whole run (T-PROOF-012, 013, 018, 020) therefore read this file, not arrays of one worker.

const SUITE_FILE = 'suite-record.jsonl';
/** What the record holds: every throttled API request (`api`: { scope, at }), the URL of every request, of every 429 answer, and the requests with a header that could change the client address, and every CSP violation. */
export const SUITE_KINDS = ['api', 'request', 'throttled', 'bypass', 'csp'];

/** Appends one entry to <dir>/suite-record.jsonl, one JSON line, written at once. A kind that is not in SUITE_KINDS is refused. */
export function appendSuite(dir, kind, value) {
  if (!SUITE_KINDS.includes(kind)) throw new Error(`the suite record has no kind ${kind}`);
  mkdirSync(dir, { recursive: true });
  appendFileSync(join(dir, SUITE_FILE), `${JSON.stringify({ kind, value })}\n`);
}

/**
 * From now on noteRequest() also writes the throttled requests of this worker to the record in `dir`. Only the proof worker calls it: T-PROOF-018
 * judges the requests of the proof project, as before (the sinks worker has its own log and its own test).
 */
export function keepSuite(dir) {
  suite.recordDir = dir;
}

/**
 * The record of the whole proof run so far: { api, request, throttled, bypass, csp } with the entries of every worker in the order they were
 * written, or null when no entry was ever written (no file). A line that is not an entry of a known kind is an error, not a missing record:
 * a record that is there and wrong must fail the test that reads it.
 */
export function readSuite(dir) {
  let text;
  try {
    text = readFileSync(join(dir, SUITE_FILE), 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
  const record = Object.fromEntries(SUITE_KINDS.map((kind) => [kind, []]));
  text.split('\n').forEach((line, i) => {
    if (line === '') return;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      throw new Error(`${SUITE_FILE} line ${i + 1} is not JSON`);
    }
    if (!SUITE_KINDS.includes(entry?.kind) || !('value' in entry)) throw new Error(`${SUITE_FILE} line ${i + 1} is not an entry of a known kind`);
    if (entry.kind === 'api' && !(typeof entry.value?.scope === 'string' && Number.isFinite(entry.value?.at))) throw new Error(`${SUITE_FILE} line ${i + 1}: an api entry needs a scope and a time`);
    record[entry.kind].push(entry.value);
  });
  return record;
}

const WINDOW_FILE = 'rate-window.json';

/** The calls a Budget recorded, as { scope: [times in ms] }, read from <dir>/rate-window.json. {} when there is no file or it is not that shape. */
export function readWindow(dir) {
  try {
    const found = JSON.parse(readFileSync(join(dir, WINDOW_FILE), 'utf8'));
    const calls = {};
    for (const [scope, times] of Object.entries(found)) {
      if (Array.isArray(times) && times.every((t) => typeof t === 'number' && Number.isFinite(t))) calls[scope] = times;
    }
    return calls;
  } catch {
    return {};
  }
}

/** Writes the recorded calls of a Budget to <dir>/rate-window.json (times only, no other data). */
export function writeWindow(dir, calls) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, WINDOW_FILE), `${JSON.stringify(calls)}\n`);
}

/**
 * The one Budget of the worker (the limits of the first call), so that both spec files of one worker share one window.
 * Playwright starts a separate worker for each project ("sinks" and "proof" in playwright.config.ts), and a new worker has an empty
 * globalThis. With `dir` the Budget therefore writes its recorded calls to <dir>/rate-window.json after every reserve and starts from
 * what an earlier worker wrote, so the proof worker still sees the calls T-SEC-051 made in the last minute (SPEC.md 5.4, D-28).
 */
export function sharedBudget(limits, dir) {
  if (suite.budget === null) {
    suite.budget = dir === undefined ? new Budget(limits) : new Budget(limits, { calls: readWindow(dir), onRecord: (calls) => writeWindow(dir, calls) });
  }
  return suite.budget;
}

/** Counts the throttled API requests the page sends and the 429 answers it gets. page.request calls raise no page event: log those by hand. */
export function watchRequests(page) {
  page.on('request', (r) => {
    const scope = scopeOf(r.method(), r.url());
    if (scope) noteRequest(scope);
  });
  page.on('response', (r) => {
    if (r.status() === 429) noteLimited();
  });
}

/** The number of 429 answers counted since the last takeCounts: the count of the test that is running. */
export function peekLimited() {
  return suite.counts.rate_limited;
}

// ---------------------------------------------------------------------------------------------------------------------
// A failed wait explains itself: what the page shows instead of the element, the URL, and how many 429 answers the test saw.

const SHOWN_CUT = 300;
const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

/** `text` with every non-empty secret replaced, cut to `max` characters. The secrets are the values of the environment variables of SECRET_ENV. */
export function safeText(text, secrets, max = SHOWN_CUT) {
  let out = oneLine(String(text));
  for (const secret of secrets) if (secret) out = out.split(secret).join('[hidden]');
  return out.length > max ? `${out.slice(0, max)}...` : out;
}

const SECRET_ENV = ['DJANGO_ADMIN_PASSWORD', 'DJANGO_SECRET_KEY'];
const secretsOfEnv = () => SECRET_ENV.map((name) => process.env[name] ?? '');

const ALERT_CUT = 200;
/** The elements whose text says why a step failed: role alert, any class with "error" in it (error, error-summary, status-error), and the problem box of the review page. */
const ALERT_SELECTOR = '[role="alert"]:visible, [class*="error"]:visible, .problem-box:visible';

/**
 * What the page shows now: the text of every visible element with role alert or a class with "error" in it (the first 200 characters,
 * a text that is inside another is not repeated), the text of main (cut to 300 characters), and the current URL. The alert text comes
 * first in the message because main is cut and the reason of a refused booking stands in a box below the long text (K-8.11.1).
 * Never throws: a page that is gone is described as such.
 */
export async function describePage(page, secrets = secretsOfEnv()) {
  let url = '(no URL)';
  try {
    url = safeText(page.url(), secrets, 500);
  } catch {
    /* the page is closed */
  }
  let alert = null;
  try {
    const texts = (await page.locator(ALERT_SELECTOR).allInnerTexts()).map(oneLine).filter((t) => t !== '');
    const own = texts.filter((t, i) => !texts.some((other, j) => j !== i && other.length > t.length && other.includes(t)));
    const joined = [...new Set(own)].join(' | ');
    if (joined) alert = safeText(joined, secrets, ALERT_CUT);
  } catch {
    /* an element that cannot be read is skipped */
  }
  let main = null;
  try {
    const element = page.locator('main').first();
    if ((await element.count()) > 0) main = safeText(await element.innerText({ timeout: 2000 }), secrets);
  } catch {
    /* no main to read */
  }
  return { url, alert, text: main ?? '(no main element)' };
}

/**
 * Runs `wait` (a function that waits for an element, a URL or a download). When it throws, the error that comes out says what was
 * waited for, the URL, the text of any alert or error element (first 200 characters) BEFORE the main text, the 429 answers of the test
 * and the cause, so a timeout of 30 s needs no second run (K-8.10.1, K-8.11.1). Secrets are replaced by [hidden].
 */
export async function waitShown(page, what, wait) {
  try {
    return await wait();
  } catch (error) {
    const shown = await describePage(page);
    const reason = safeText(error instanceof Error ? error.message.split('\n')[0] : String(error), secretsOfEnv());
    const alert = shown.alert === null ? 'none' : `"${shown.alert}"`;
    const failure = new Error(`${what} did not appear. URL: ${shown.url}. Alert or error text: ${alert}. Main text: "${shown.text}". 429 answers in this test: ${peekLimited()}. Cause: ${reason}`);
    failure.cause = error;
    throw failure;
  }
}

function readReport(dir) {
  try {
    return JSON.parse(readFileSync(join(dir, 'proof-report.json'), 'utf8'));
  } catch {
    return null;
  }
}

function writeReport(dir, report) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'proof-report.json'), `${JSON.stringify(report, null, 2)}\n`);
}

const isCount = (n) => Number.isInteger(n) && n >= 0;

function checkCounts(label, { per_scope: perScope, rate_limited: limited }) {
  for (const [scope, n] of Object.entries(perScope ?? {})) if (!isCount(n)) throw new Error(`${label}: ${scope} is not a count (a non-negative integer)`);
  if (!isCount(limited)) throw new Error(`${label}: rate_limited is not a count (a non-negative integer)`);
}

/**
 * Adds the counts of one test (`delta` from takeCounts) to `requests` of <dir>/proof-report.json: the totals per scope and the entry
 * of the test. Refuses a count that is not a non-negative integer and a duration that is not a number.
 */
export function recordRequests(dir, testId, delta, durationMs) {
  checkCounts(`requests of ${testId}`, delta);
  if (typeof durationMs !== 'number' || !Number.isFinite(durationMs) || durationMs < 0) throw new Error(`requests of ${testId}: the duration is not a number`);
  const report = readReport(dir) ?? {};
  const requests = (report.requests ??= { measured: true, per_scope: {}, rate_limited: 0, per_test: {} });
  for (const [scope, n] of Object.entries(delta.per_scope)) requests.per_scope[scope] = (requests.per_scope[scope] ?? 0) + n;
  requests.rate_limited += delta.rate_limited;
  const test = (requests.per_test[testId] ??= { per_scope: {}, rate_limited: 0, duration_ms: 0 });
  for (const [scope, n] of Object.entries(delta.per_scope)) test.per_scope[scope] = (test.per_scope[scope] ?? 0) + n;
  test.rate_limited += delta.rate_limited;
  test.duration_ms += Math.round(durationMs);
  writeReport(dir, report);
}

const RESULT_START = /^(shown as text|checked|failed)/;

const MODE = /^(?:full|sampled \((\d+) of (\d+)\))$/;

/** True for "full" and for "sampled (n of total)" with 1 <= n <= total. */
export function isMode(mode) {
  if (typeof mode !== 'string') return false;
  const m = MODE.exec(mode);
  return m !== null && (m[1] === undefined || (Number(m[1]) >= 1 && Number(m[1]) <= Number(m[2])));
}

/**
 * Writes the results of the corpus run (results[sink][entry] from runCorpusThroughSinks) as `corpus.sinks` of <dir>/proof-report.json,
 * and for every sink how much of its values it ran, as `corpus.modes[sink]` ("full" or "sampled (n of total)", runCorpusThroughSinks().modes).
 */
export function recordCorpus(dir, results, modes) {
  for (const [sink, entries] of Object.entries(results)) {
    for (const [entry, result] of Object.entries(entries)) {
      if (typeof result !== 'string' || !RESULT_START.test(result)) throw new Error(`corpus ${sink} ${entry}: not a result ("shown as text", "checked" or "failed: ...")`);
    }
    if (!isMode(modes?.[sink])) throw new Error(`corpus ${sink}: not a mode ("full" or "sampled (n of total)")`);
  }
  const report = readReport(dir) ?? {};
  report.corpus = { measured: true, sinks: results, modes: Object.fromEntries(Object.keys(results).map((sink) => [sink, modes[sink]])) };
  writeReport(dir, report);
}

/** The results T-SEC-051 recorded (`corpus.sinks`), or null when there is no report or no corpus section. */
export function readCorpus(dir) {
  return readReport(dir)?.corpus?.sinks ?? null;
}

/**
 * True when T-SEC-051 left no corpus record: there is no proof-report.json, or it has no `corpus` section. A report that is there and cannot be read
 * as JSON is an error, not a missing record: the test that asks must fail on it, not be skipped.
 */
export function corpusRecordMissing(dir) {
  let text;
  try {
    text = readFileSync(join(dir, 'proof-report.json'), 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') return true;
    throw error;
  }
  let report;
  try {
    report = JSON.parse(text);
  } catch {
    throw new Error('proof-report.json is there but is not JSON, so the corpus record cannot be judged');
  }
  return report === null || typeof report !== 'object' || report.corpus === undefined || report.corpus === null;
}

/** The mode of every sink T-SEC-051 recorded (`corpus.modes`), or null. */
export function readCorpusModes(dir) {
  return readReport(dir)?.corpus?.modes ?? null;
}

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-09: the booking that must still be there after the server restarted (read by after-restart.mjs).

/** Writes the reference and the e-mail of one booking made by the run into <dir>/proof-report.json as `survival`. */
export function recordSurvival(dir, { reference, email }) {
  if (typeof reference !== 'string' || !/^KC-[A-Z0-9]{8}$/.test(reference)) throw new Error('survival needs a booking reference');
  if (typeof email !== 'string' || email === '') throw new Error('survival needs the e-mail of the booking');
  const file = join(dir, 'proof-report.json');
  let report = {};
  try {
    report = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    mkdirSync(dir, { recursive: true });
  }
  report.survival = { reference, email, measured: true };
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
}

// ---------------------------------------------------------------------------------------------------------------------
// K-8.11.1: where the seats of the suite come from. Every booking of the suite takes one seat; the sessions of ALL classes are read
// from GET /api/v1/sessions/?page_size=100 (each result names its class as `class.slug`), and a seat of any class other than the wheel
// class is preferred, so that the 60 seats of the wheel class stay for the flows that need its seed state (D-78, D-82).

/** The class whose first two upcoming sessions the seed makes sold out and nearly full (seed.py bookings(), D-78). Never booked there by a helper. */
export const WHEEL = 'wheel-throwing-basics';
/** A session that starts sooner than this is not taken: a booking sent after it started is refused with E_SESSION_CLOSED. */
export const SEAT_LEAD_MS = 10 * 60_000;
/** The first request: every class, the largest page the API allows (MAX_SESSION_PAGE_SIZE 100 in catalog.py). */
export const SESSIONS_URL = '/api/v1/sessions/?page_size=100';
const SESSIONS_NEXT = /^\/api\/v1\/sessions\/\?/;
/** At most this many pages are read (1000 sessions; the seed makes 6 classes x 12 days = 72). */
const MAX_SESSION_PAGES = 10;

/** The pages of the sessions list: `readPage(url)` answers { results, next }; `next` is followed while it is a relative link of the sessions API. */
async function* sessionPages(readPage) {
  let url = SESSIONS_URL;
  for (let n = 0; url !== null && n < MAX_SESSION_PAGES; n++) {
    const body = await readPage(url);
    yield body;
    const next = body.next ?? null;
    if (next !== null && (typeof next !== 'string' || !SESSIONS_NEXT.test(next))) throw new Error('the sessions list names a next page that is not a link of /api/v1/sessions/');
    url = next;
  }
}

/**
 * The seat a booking helper takes: { session, slug } of the earliest session with a free seat that is not sold out and starts at least
 * `lead` ms from `now`, from a class other than the wheel class; else the earliest such session of the wheel class, never one of its
 * first two sessions in the list (the sold-out and the nearly-full session of the seed are always among them). null when there is none.
 * Pages are read one at a time and reading stops at the first seat of another class.
 */
export async function findSeat(readPage, { now = Date.now(), lead = SEAT_LEAD_MS } = {}) {
  let wheelSeen = 0;
  let fallback = null;
  for await (const body of sessionPages(readPage)) {
    for (const s of body.results) {
      const slug = s.class?.slug;
      const isWheel = slug === WHEEL;
      const wheelIndex = isWheel ? wheelSeen++ : -1;
      if (typeof slug !== 'string' || !(s.seats_left >= 1) || s.sold_out || !(Date.parse(s.starts_at) - now >= lead)) continue;
      if (!isWheel) return { session: s.id, slug };
      if (wheelIndex >= 2 && fallback === null) fallback = { session: s.id, slug };
    }
  }
  return fallback;
}

/** The studio day (Asia/Singapore, UTC+8, no daylight saving) of an instant as `YYYY-MM-DD`: the day the calendar of the time page names for it (Part 10). */
export function studioDayOf(instant) {
  const time = Date.parse(instant);
  if (Number.isNaN(time)) throw new Error(`not an instant: ${instant}`);
  return new Date(time + 8 * 3_600_000).toISOString().slice(0, 10);
}

/** The free seats of every upcoming session now: { sessions, free, free_wheel, free_other } (all pages are read). */
export async function countSeats(readPage) {
  const seats = { sessions: 0, free: 0, free_wheel: 0, free_other: 0 };
  for await (const body of sessionPages(readPage)) {
    for (const s of body.results) {
      const left = Number.isInteger(s.seats_left) && s.seats_left > 0 ? s.seats_left : 0;
      seats.sessions += 1;
      seats.free += left;
      seats[s.class?.slug === WHEEL ? 'free_wheel' : 'free_other'] += left;
    }
  }
  return seats;
}

/** Writes the seat count `which` ("before" or "after" the run) into `seats` of <dir>/proof-report.json, with the time it was read. */
export function recordSeats(dir, which, seats) {
  if (which !== 'before' && which !== 'after') throw new Error('seats are recorded as "before" or "after"');
  for (const key of ['sessions', 'free', 'free_wheel', 'free_other']) if (!isCount(seats[key])) throw new Error(`seats ${which}: ${key} is not a count`);
  const report = readReport(dir) ?? {};
  const section = (report.seats ??= { measured: true });
  section[which] = { ...seats, at: new Date().toISOString() };
  writeReport(dir, report);
}
