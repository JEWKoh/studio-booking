// F-PROOF-01 to F-PROOF-08, NF-PERF-02 (features/proof.feature, features/quality.feature): the proof suite, in a real browser against
// the real Django server with the enforced CSP. Runs only in GitHub Actions through playwright.config.ts (batch 8.3 wires it into
// e2e.yml); it has NOT run yet. The logic it uses (frontend/e2e/proof-lib.mjs) and the structure of this file are tested in Node by
// scripts/e2e-proof.test.mjs. Throttle-safe by design (SPEC.md 5.4, D-28): one worker, tests in file order, a sliding-window Budget
// before every burst of calls, waitForRetryAfter around the steps, and a check at the end that no minute went over a limit and no 429 came.
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContextOptions, type Locator, type Page, type TestInfo } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXPECTED_CONSOLE, FIRST_FRAME_SCRIPT, SHIFT_SCRIPT, appendSuite, corpusRecordMissing, firstFrameProblems, keepSuite, layoutShiftBudget, noteLimited, noteRequest, overLimit, readCorpus, readCorpusModes, readSuite, recordProof, recordRequests, recordSurvival, scopeOf, sharedBudget, takeCounts, typedProblem, unexpectedConsole, violationsError, waitForRetryAfter, waitShown, withFocus } from './proof-lib.mjs';
import { GUARD_SCRIPT, corpusProblems, loadCorpus, loadRegistry, runCorpusThroughSinks, samplingProblems } from './sinks.mjs';
import { LIMITS, PAGE_READS, book, choice, openSession, reach, recordFreeSeats, setReserve, type Entry, type Seat } from './sink-reach';

// The wheel class: only for pages that are looked at and not booked (its page, its time page with the sold-out and the nearly-full session of the
// seed, D-78). Every flow that books takes its class and session from openSession() of sink-reach.ts (K-8.11.1).
const SLUG = 'wheel-throwing-basics';
const PLAIN = { name: 'Mei Tan', email: 'mei.tan@example.com' };
const WIDTHS = [320, 768, 1280];
const THEMES = ['light', 'dark'] as const;
const ZOOMS = [200, 400];
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PROOF_DIR = process.env['PROOF_DIR'] ?? join(process.cwd(), 'test-results', 'proof');
const budget = sharedBudget(LIMITS, PROOF_DIR); // one window: the calls of text-sinks.e2e.ts (another worker, so read from PROOF_DIR/rate-window.json) count too
setReserve((scope, n) => budget.reserve(scope, n)); // the reach actions of sink-reach.ts count against the same limits

// What every page of the suite reports. Playwright starts a new worker after a failed test, and a new worker has empty module state, so what the checks
// at the end of the file judge (every throttled request with its time, every request URL, every 429, the bypass headers, the CSP violations) is written
// to PROOF_DIR/suite-record.jsonl as it happens and read from there (K-8.12.4). The console messages are judged by the test that makes them.
keepSuite(PROOF_DIR);
const consoleLog: { type: string; text: string }[] = [];

// Not serial: in serial mode the first failure skipped every later test of the file ("21 did not run", "19 did not run"). Every test runs, in file order, in one
// worker at a time, also after a failure (Playwright then starts a new worker, which reads the rate window and the record from PROOF_DIR).
test.describe.configure({ mode: 'default', timeout: 30 * 60 * 1000 });
test.afterEach(async ({}, testInfo) => recordRequests(PROOF_DIR, testInfo.title.split(':')[0], takeCounts(), testInfo.duration));

// The end of the run: the free seats are read once more and recorded as `seats.after` of proof-report.json (T-SEC-051 recorded `seats.before`).
// A hook runs at the end of every worker, also after a failed test (Playwright then starts a new worker for the next test), and the last write wins,
// so the report shows the seats at the end of the run, also of a run with a failure.
// The context of a hook does not take baseURL from the config, so it is given here (the same expression as playwright.config.ts).
test.afterAll(async ({ browser }) => {
  const { page, close } = await openPage(browser, { baseURL: process.env['BASE_URL'] ?? 'http://127.0.0.1:8000' });
  try {
    await recordFreeSeats(page, PROOF_DIR, 'after');
  } finally {
    await close();
  }
});

/** A page of a new context with the guard script, the reporting of requests, console messages and 429 answers, and a saved theme. */
async function openPage(browser: Browser, options: BrowserContextOptions & { theme?: string } = {}): Promise<{ page: Page; close: () => Promise<void> }> {
  const { theme, ...contextOptions } = options;
  const context = await browser.newContext({ reducedMotion: 'reduce', ...contextOptions });
  if (theme) await context.addInitScript((t) => { try { localStorage.setItem('kc.theme', t); } catch { /* storage blocked */ } }, theme);
  const page = await context.newPage();
  await page.addInitScript(GUARD_SCRIPT);
  await page.addInitScript(SHIFT_SCRIPT);
  track(page);
  return { page, close: () => context.close() };
}

function track(page: Page): void {
  page.on('request', (r) => {
    appendSuite(PROOF_DIR, 'request', r.url());
    for (const name of ['x-forwarded-for', 'x-real-ip']) if (name in r.headers()) appendSuite(PROOF_DIR, 'bypass', `${name} on ${r.url()}`);
    const scope = scopeOf(r.method(), r.url());
    if (scope) noteRequest(scope);
  });
  page.on('response', (r) => {
    if (r.status() === 429) {
      appendSuite(PROOF_DIR, 'throttled', r.url());
      noteLimited();
    }
  });
  page.on('console', (m) => consoleLog.push({ type: m.type(), text: m.text() }));
  page.on('pageerror', (e) => consoleLog.push({ type: 'error', text: e.message }));
}

/** Reads the CSP violations the guard script collected on the current page. */
async function collectViolations(page: Page): Promise<string[]> {
  const found = await page.evaluate(() => (window as unknown as { __violations?: string[] }).__violations ?? []);
  for (const violation of found) appendSuite(PROOF_DIR, 'csp', violation);
  return found;
}

/** The quotes one load of the page sends: the time page asks for one (price-area.ts), the review page asks for one (review-page.ts load). */
const quotesOf = (url: string): number => (/^\/book\/(time|review)(\?|$)/.test(url) ? 1 : 0);

/** Goes to a page of the app and waits until it shows its main region. A page load costs a few catalog reads and maybe a quote: the budget is spent first. */
async function visit(page: Page, url: string): Promise<void> {
  await budget.reserve('catalog_read', PAGE_READS);
  if (quotesOf(url) > 0) await budget.reserve('quote', quotesOf(url));
  await waitForRetryAfter(page, async () => {
    await waitShown(page, `the main region of ${url}`, async () => {
      await page.goto(url);
      await page.locator('main').first().waitFor();
      await page.waitForLoadState('networkidle');
    });
  });
  await collectViolations(page);
}

const shot = (page: Page, name: string) => page.screenshot({ path: join(PROOF_DIR, 'screenshots', `${name}.png`) });

/** Books one seat through the pages (pointer and fill allowed here) and stays on the confirmation page. */
async function bookOne(page: Page): Promise<{ reference: string }> {
  return { reference: await book(page, PLAIN) }; // book() reserves its own writes and reads from the shared budget
}

async function lookUp(page: Page, reference: string): Promise<void> {
  // Find my booking sends 1 GET of the booking, then 1 sessions read. The reserve that can wait comes first, the look-up last.
  await budget.reserve('catalog_read', PAGE_READS);
  await budget.reserve('booking_lookup', 1);
  await waitForRetryAfter(page, async () => {
    await waitShown(page, 'the booking after Find my booking', async () => {
      await page.goto('/manage');
      await page.fill('#manage-reference', reference);
      await page.fill('#manage-email', PLAIN.email);
      await page.getByRole('button', { name: 'Find my booking' }).click();
      await page.locator('main .review-value').first().waitFor();
    });
  });
}

/**
 * Saves a draft of one participant, so that the review step opens without a booking write. The idempotency key is new for every call: the
 * draft is then booked (Confirm sends it as Idempotency-Key), and the server answers 409 E_IDEMPOTENCY_CONFLICT when one key comes with a
 * different booking (SPEC.md 5.5). randomUUID() of Node is a version 4 UUID in lower case, the form the validator of kc.draft.v1 accepts (K-8.12.1).
 */
async function seedDraft(page: Page, seat: Seat): Promise<void> {
  const draft = { version: 1, class: seat.slug, session: seat.session, participants: 1, ...PLAIN, key: randomUUID(), quote: null };
  await visit(page, '/');
  await page.evaluate((text) => localStorage.setItem('kc.draft.v1', text), JSON.stringify(draft));
}

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-01: keyboard only.

/** Presses Tab until `target` has the focus, and checks the focus on the way (F-PROOF-01, WCAG 2.4.7 and 2.4.11). */
async function tabTo(page: Page, target: Locator, seen: string[]): Promise<void> {
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press('Tab');
    const focused = await target.first().evaluate((el) => el === document.activeElement, undefined, { timeout: 2000 }).catch(() => false);
    if (focused) {
      const problem = await focusProblem(page);
      if (problem) seen.push(`${problem}: ${await target.first().innerText().catch(() => '(no text)')}`);
      return;
    }
  }
  await shown(page, `the focus on ${target}`, () => Promise.reject(new Error(`Tab never reached ${target}`)));
}

/** A description of what is wrong with the focus indicator or its position, or null. */
async function focusProblem(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return 'nothing has the focus';
    const style = getComputedStyle(el);
    const outline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
    const shadow = style.boxShadow !== 'none';
    if (!outline && !shadow) return 'no focus indicator (no outline, no box-shadow)';
    const header = document.querySelector('header');
    if (header && !header.contains(el) && ['sticky', 'fixed'].includes(getComputedStyle(header).position)) {
      const a = el.getBoundingClientRect();
      const h = header.getBoundingClientRect();
      if (a.top < h.bottom && a.bottom > h.top) return 'covered by the header';
    }
    return null;
  });
}

/** Waits for something to show up; when it does not, the error says what the page shows instead (proof-lib.mjs waitShown). */
const shown = <T>(page: Page, what: string, wait: () => Promise<T>): Promise<T> => waitShown(page, what, wait);
const urlIs = (page: Page, pattern: string): Promise<void> => shown(page, `the URL ${pattern}`, () => page.waitForURL(pattern));

/**
 * The radios of the sessions are one group with one Tab stop (the first one that can be chosen). Arrow Down moves the focus, and the choice, to the next
 * one that can be chosen, until the focus is on `session`. Usually the first one is the seat and no key is pressed.
 */
async function arrowToSession(page: Page, session: number): Promise<void> {
  const wanted = page.locator(`#session-${session}`);
  for (let i = 0; i < 60; i++) {
    if (await wanted.evaluate((el) => el === document.activeElement, undefined, { timeout: 2000 }).catch(() => false)) return;
    await page.keyboard.press('ArrowDown');
  }
  await shown(page, `the focus on the session ${session}`, () => Promise.reject(new Error(`ArrowDown never reached the session ${session}`)));
}

/**
 * Chooses `day` in the calendar of the time page by keys only (Part 10, F-CAL-04): Tab to the one tab stop of the grid, then the arrow keys to the day, then Enter.
 * The seat is a session of the class of the page and the page starts on the first day with a session of that class, so the day is the same or later and the key
 * is ArrowRight; ArrowLeft is there for the other case. The key presses are the keys a visitor presses, no pointer event is sent (T-PROOF-001).
 */
async function chooseDay(page: Page, day: string, problems: string[]): Promise<void> {
  await tabTo(page, page.locator('[role="grid"] button.cal-day[tabindex="0"]'), problems);
  for (let i = 0; i < 45; i++) {
    const current = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset['day'] ?? '');
    if (current === day) {
      await page.keyboard.press('Enter');
      return;
    }
    if (current !== '' && current > day) await page.keyboard.press('ArrowLeft');
    else await page.keyboard.press('ArrowRight');
  }
  await shown(page, `the focus on the day ${day} of the calendar`, () => Promise.reject(new Error(`the arrow keys never reached the day ${day}`)));
}

/**
 * Reads what the fields hold right before Enter and throws when one is missing, empty or not what was typed. The message names the field, shows the
 * first 12 characters of what it holds (fake reference and e-mail values, no secrets) and the URL. It does not type again and does not retry: a form
 * that lost its values must show up as a failure here, not as "Enter both the booking reference and the e-mail address" after the Enter (K-8.12.3).
 */
async function checkTyped(page: Page, fields: { field: string; selector: string; typed: string }[]): Promise<void> {
  const problems: string[] = [];
  for (const { field, selector, typed } of fields) {
    const held = await page.locator(selector).inputValue({ timeout: 2000 }).catch(() => null);
    const problem = typedProblem({ field, selector, typed, held, url: page.url() });
    // Where the focus is, so that a repeat of the failure says which element took it (Part 10b). Read only, once, after the problem is known.
    const active = !problem ? null : await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return el ? { tag: el.tagName, id: el.id, className: el.getAttribute('class') ?? '', text: (el.textContent ?? '').slice(0, 30) } : null;
    });
    if (problem) problems.push(withFocus(problem, active) as string);
  }
  if (problems.length > 0) throw new Error(problems.join(' '));
}

/** The whole flow with keys only: Home, Classes, the time, details, review, confirmation, then manage, cancel and restore. */
async function walkByKeyboard(page: Page, onStep: (name: string) => Promise<void>): Promise<{ reference: string; problems: string[] }> {
  const problems: string[] = [];
  const main = page.locator('main');
  // The class and the session come from the same helper as every other booking (any class with a free seat, K-8.11.1), not from a fixed class.
  const seat = await openSession(page);
  // The catalog reads and the 2 quotes (time page, review page) are spent first. Each write is reserved just before the key that sends it,
  // so that the time the budget records is the time the server counts (a reserve at the start of the walk is up to a minute early).
  await budget.reserve('catalog_read', 24);
  await budget.reserve('quote', 2);
  await page.goto('/');
  await shown(page, 'the main region of Home', () => main.first().waitFor());
  await onStep('01-home');
  await tabTo(page, page.getByRole('link', { name: 'Browse classes' }), problems);
  await page.keyboard.press('Enter');
  await urlIs(page, '**/classes');
  await onStep('02-classes');
  await tabTo(page, main.getByRole('link', { name: /^Book / }).and(page.locator(`[href*="class=${seat.slug}"]`)), problems);
  await page.keyboard.press('Enter');
  await urlIs(page, '**/book/time**');
  await chooseDay(page, seat.day, problems);
  await tabTo(page, page.locator('input[name="session"]:not([disabled])'), problems);
  await arrowToSession(page, seat.session);
  await page.keyboard.press('Space');
  await onStep('03-time');
  await tabTo(page, page.getByRole('button', { name: 'Continue' }), problems);
  await page.keyboard.press('Enter');
  await urlIs(page, '**/book/details**');
  await tabTo(page, page.locator('#details-name'), problems);
  await page.keyboard.type(PLAIN.name);
  await tabTo(page, page.locator('#details-email'), problems);
  await page.keyboard.type(PLAIN.email);
  await onStep('04-details');
  await tabTo(page, page.getByRole('button', { name: 'Review booking' }), problems);
  await page.keyboard.press('Enter');
  await urlIs(page, '**/book/review**');
  await onStep('05-review');
  await tabTo(page, page.getByRole('button', { name: 'Confirm booking' }), problems);
  await budget.reserve('booking_create', 1);
  await page.keyboard.press('Enter');
  await urlIs(page, '**/book/confirmation');
  const reference = await shown(page, 'the reference on the confirmation page', async () => (await page.locator('.reference').first().innerText()).trim());
  await onStep('06-confirmation');
  // The manage step: its reserve comes before its first key, so that nothing waits between the typing and the Enter (K-8.12.3). The reads of the
  // manage page are part of the 24 catalog reads reserved at the start of the walk. The look-up is the write of this step, reserved just before it.
  await budget.reserve('booking_lookup', 1);
  await tabTo(page, page.getByRole('link', { name: 'Manage a booking' }).first(), problems);
  await page.keyboard.press('Enter');
  await urlIs(page, '**/manage');
  await tabTo(page, page.locator('#manage-reference'), problems);
  await page.keyboard.type(reference);
  await tabTo(page, page.locator('#manage-email'), problems);
  await page.keyboard.type(PLAIN.email);
  await checkTyped(page, [
    { field: 'reference', selector: '#manage-reference', typed: reference },
    { field: 'e-mail', selector: '#manage-email', typed: PLAIN.email },
  ]);
  await page.keyboard.press('Enter');
  await shown(page, 'the booking after Find my booking (Enter on the manage form)', () => page.locator('main .review-value').first().waitFor());
  await onStep('07-manage');
  await tabTo(page, page.getByRole('button', { name: 'Cancel booking' }), problems);
  await page.keyboard.press('Enter');
  await tabTo(page, page.getByRole('button', { name: 'Yes, cancel booking' }), problems);
  await budget.reserve('booking_change', 2); // the cancel and its undo, 2 seconds apart at most
  await page.keyboard.press('Enter');
  await tabTo(page, page.getByRole('button', { name: 'Undo' }), problems);
  await page.keyboard.press('Enter');
  await shown(page, 'the Cancel booking button after Undo', () => page.getByRole('button', { name: 'Cancel booking' }).waitFor());
  await onStep('08-restored');
  return { reference, problems };
}

/** Counts pointer events of the page: a keyboard-only walk must leave it at zero. */
async function countPointerEvents(page: Page, stepOf: () => string): Promise<() => string[]> {
  const seen: string[] = [];
  await page.exposeFunction('__pointerSeen', () => void seen.push(stepOf()));
  await page.addInitScript(() => {
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click']) {
      // A click made by the Enter key has detail 0 and no pointer; a click with detail above 0 came from a pointer.
      document.addEventListener(type, (e) => { if (type !== 'click' || (e as MouseEvent).detail > 0) (window as unknown as { __pointerSeen(): void }).__pointerSeen(); }, true);
    }
  });
  return () => seen;
}

test('T-PROOF-001: the whole flow by keyboard, from Home to a restored booking, sends no pointer event', async ({ browser }) => {
  // This test starts the proof worker. T-SEC-051 ran in the worker of another project and may have sent calls in the last minute: wait
  // until the recorded window of every scope is empty (it is read from PROOF_DIR/rate-window.json). Nothing is raised or bypassed.
  await budget.idle();
  const { page, close } = await openPage(browser, { viewport: { width: 1280, height: 900 } });
  let last = 'start of the walk';
  const pointer = await countPointerEvents(page, () => `after ${last}`);
  const { reference } = await walkByKeyboard(page, async (name) => void (last = name));
  expect(reference).toMatch(/^KC-[A-Z0-9]{8}$/);
  recordSurvival(PROOF_DIR, { reference, email: PLAIN.email }); // read by e2e/after-restart.mjs after the server restart
  expect(pointer(), 'pointer events sent, each with the step it came after').toEqual([]);
  await close();
});

test('T-PROOF-002: the focus has a visible indicator (outline or box-shadow) and is not covered by the header at every step', async ({ browser }) => {
  const { page, close } = await openPage(browser, { viewport: { width: 1280, height: 900 } });
  const { problems } = await walkByKeyboard(page, (name) => shot(page, `keyboard-${name}`).then(() => undefined));
  expect(problems).toEqual([]);
  await close();
});

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-02: axe on every step and state.

/** Runs axe on the current page. Attaches the full result to the report; a violation fails the run. */
async function checkAxe(page: Page, label: string, testInfo: TestInfo): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  await testInfo.attach(`axe ${label}.json`, { body: JSON.stringify(results.violations, null, 2), contentType: 'application/json' });
  const error = violationsError(label, results);
  if (error) throw error;
}

const swept = new Set<string>();

/** The empty, loading, error and full states of F-PROOF-02 R1. Each one is reached on the real pages; the API answer is held or refused by the page route only for the state. */
async function checkStates(page: Page, check: (name: string, url?: string) => Promise<void>): Promise<void> {
  // empty: a search that matches no class.
  await visit(page, '/classes');
  await page.fill('#class-search', 'zzzz no class has this name');
  await page.press('#class-search', 'Enter');
  await waitShown(page, 'the empty state "No classes match"', () => page.getByText(/No classes match/).first().waitFor());
  await check('empty state, search with no result');
  // loading: the classes answer is held until axe has run on the skeleton.
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/v1/classes/**', async (route) => { await held; await route.continue().catch(() => undefined); });
  await budget.reserve('catalog_read', 1); // the held list read reaches the server when it is released
  await page.goto('/classes', { waitUntil: 'commit' });
  await waitShown(page, 'the loading skeleton of /classes', () => page.locator('.skeleton-card').first().waitFor());
  await check('loading state, skeleton');
  release();
  await page.unroute('**/api/v1/classes/**');
  // error: the classes request does not reach the server (the page shows its network error text).
  await page.route('**/api/v1/classes/**', (route) => route.abort('failed'));
  await page.goto('/classes');
  await waitShown(page, 'the network error text of /classes', () => page.getByText(/could not reach the studio system|did not reach the server/i).first().waitFor());
  await check('error state, no answer');
  await page.unroute('**/api/v1/classes/**');
  // full: the time page lists the sold-out session of the seed, shown as not selectable.
  await visit(page, `/book/time?class=${SLUG}`);
  if ((await page.locator('input[name="session"][disabled]').count()) === 0) throw new Error('no sold-out session on the time page');
  await check('full state, sold-out session');
}

/** Every page and state at one width and theme. The booking states (details, review, confirmation, manage with a booking) use one booking. */
async function sweep(browser: Browser, width: number, theme: (typeof THEMES)[number], testInfo: TestInfo): Promise<void> {
  const key = `${theme} ${width}`;
  if (swept.has(key)) return;
  const { page, close } = await openPage(browser, { viewport: { width, height: 900 }, colorScheme: theme, theme });
  const at = (name: string) => `${name} at ${width} px, ${theme}`;
  const check = async (name: string, url?: string) => {
    if (url) await visit(page, url);
    await checkAxe(page, at(name), testInfo);
    await shot(page, `${theme}-${width}-${name.replace(/[^a-z0-9]+/gi, '-')}`);
  };
  try {
    for (const url of ['/', '/classes', `/classes/${SLUG}`, '/about', '/accessibility', '/privacy', '/manage', `/book/time?class=${SLUG}`, '/error', '/page-that-does-not-exist']) {
      await check(url, url);
    }
    await checkStates(page, check);
    const seat = await openSession(page); // a session of any class with a free seat (K-8.11.1), its own class in the URLs and in the draft
    await check('details', `/book/details?${choice(seat)}`);
    await seedDraft(page, seat);
    await check('review', `/book/review?${choice(seat)}`);
    const { reference } = await bookOne(page);
    await check('confirmation');
    await lookUp(page, reference);
    await check('manage with a booking');
    await page.getByRole('button', { name: 'Cancel booking' }).click();
    await waitShown(page, 'the cancel dialog', () => page.getByRole('dialog').waitFor());
    await check('manage cancel dialog');
    await page.getByRole('button', { name: 'Keep booking' }).click();
    swept.add(key);
  } finally {
    await close();
  }
}

test('T-PROOF-003: axe reports no violation on every page and state at 320, 768 and 1280 px', async ({ browser }, testInfo) => {
  for (const width of WIDTHS) await sweep(browser, width, 'light', testInfo);
});

test('T-PROOF-004: axe reports no violation in the light and in the dark theme', async ({ browser }, testInfo) => {
  for (const theme of THEMES) for (const width of WIDTHS) await sweep(browser, width, theme, testInfo);
  expect([...swept].sort()).toEqual(THEMES.flatMap((t) => WIDTHS.map((w) => `${t} ${w}`)).sort());
});

test('T-PROOF-005: a page with a known violation fails the axe helper and the report is attached', async ({ browser }, testInfo) => {
  const { page, close } = await openPage(browser);
  await page.setContent('<!doctype html><html lang="en"><head><title>Fixture</title></head><body><main><h1>Fixture</h1><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></main></body></html>');
  await expect(checkAxe(page, 'fixture with an image without a text alternative', testInfo)).rejects.toThrow(/image-alt/);
  await close();
});

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-03: forced colours.

test('T-PROOF-006: the flow completes with forced colours active and the focus indicator is still drawn', async ({ browser }) => {
  const { page, close } = await openPage(browser, { viewport: { width: 1280, height: 900 }, forcedColors: 'active' });
  expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
  const { problems } = await walkByKeyboard(page, async (name) => void (await page.screenshot({ path: join(PROOF_DIR, 'screenshots', `forced-colours-${name}.png`) })));
  expect(problems).toEqual([]);
  await close();
});

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-04: zoom, reflow, text spacing.

const REFLOW_PAGES = ['/', '/classes', `/classes/${SLUG}`, '/about', '/accessibility', '/privacy', '/manage', `/book/time?class=${SLUG}`];

/** Equivalent of the browser zoom: at 200 percent a 1280 px window shows 640 CSS pixels, at 400 percent 320. */
const zoomed = (zoom: number): BrowserContextOptions => ({ viewport: { width: Math.round((1280 * 100) / zoom), height: Math.round((900 * 100) / zoom) }, deviceScaleFactor: zoom / 100 });

test('T-PROOF-007: there is no horizontal scroll at 200 and 400 percent zoom and at 320 px', async ({ browser }) => {
  const setups: BrowserContextOptions[] = [...ZOOMS.map(zoomed), { viewport: { width: 320, height: 900 } }];
  for (const options of setups) {
    const { page, close } = await openPage(browser, options);
    for (const url of REFLOW_PAGES) {
      await visit(page, url);
      const wide = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        beyond: [...document.querySelectorAll<HTMLElement>('body *')]
          .filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth)
          .map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} right=${Math.round(el.getBoundingClientRect().right)}`),
      }));
      expect(wide.scrollWidth, `${url} at ${options.viewport?.width} px; first 5 elements beyond clientWidth: ${wide.beyond.slice(0, 5).join(' | ') || 'none'}`).toBeLessThanOrEqual(wide.clientWidth + 1);
    }
    await close();
  }
});

/** The four values of WCAG 1.4.12, as a constructable style sheet (allowed under the enforced CSP, unlike an inline style tag). */
const TEXT_SPACING = '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }';

test('T-PROOF-008: with the text spacing of WCAG 1.4.12 no element overflows its container', async ({ browser }) => {
  const { page, close } = await openPage(browser, { viewport: { width: 1280, height: 900 } });
  for (const url of REFLOW_PAGES) {
    await visit(page, url);
    await page.evaluate((css) => { const sheet = new CSSStyleSheet(); sheet.replaceSync(css); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }, TEXT_SPACING);
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('body *')]
        .filter((el) => {
          const s = getComputedStyle(el);
          const hides = ['hidden', 'clip'].includes(s.overflowX) || ['hidden', 'clip'].includes(s.overflowY);
          return hides && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) && el.clientWidth > 0;
        })
        .map((el) => `${el.tagName.toLowerCase()}.${el.className}`),
    );
    expect(clipped, `${url}: clipped elements`).toEqual([]);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(wide, `${url}: horizontal overflow`).toBeLessThanOrEqual(1);
  }
  await close();
});

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-05: the hostile corpus. The full run through every sink is T-SEC-051 (text-sinks.e2e.ts); T-PROOF-009 asserts from its record.
// T-PROOF-010 and T-PROOF-011 run the calendar file and the admin list again with a small sample (booking_create 10/min).

const entries = loadCorpus() as Entry[];
/** Partial registries: the scan of the templates is the job of T-SEC-051, which runs the whole registry. */
const NO_SCAN = null as unknown as string;
const registry = loadRegistry() as { id: string; kind: string; stored?: boolean }[];

// T-PROOF-009 has no sink run of its own: T-SEC-051 (text-sinks.e2e.ts) already ran every sink with every entry once and recorded
// each result in proof-report.json. This test asserts from that record, so a sink, an entry or a failure cannot be skipped silently.
test('T-PROOF-009: every corpus entry is shown as text in the form and on review, and a sample on confirmation and manage; window.__pwned stays unset', async () => {
  // It needs the record of T-SEC-051 (another project, another worker). No record means T-SEC-051 did not get as far as writing it (it stopped on an error
  // or on its timeout, and its own result says why): this test says so and is skipped, it does not report "no result" for every sink and entry as
  // a failure of its own (K-8.12.4). A record that is there is judged in full, whatever the results in it are.
  test.skip(corpusRecordMissing(PROOF_DIR), 'skipped: T-SEC-051 wrote no record of the corpus run to proof-report.json (corpus.sinks), so there is nothing to assert from');
  const sinks = registry.filter((s) => s.kind === 'field' || s.kind === 'shown');
  expect(corpusProblems(readCorpus(PROOF_DIR), { registry: sinks, corpus: loadCorpus() })).toEqual([]);
  // Every category ran on every sink, and a sink is sampled only if it is on the list of limited sinks (K-8.8.3, D-79).
  expect(samplingProblems(readCorpusModes(PROOF_DIR), readCorpus(PROOF_DIR), { registry: sinks, corpus: loadCorpus() })).toEqual([]);
});

test('T-PROOF-010: the calendar file of a booking with a hostile name holds only the expected properties', async ({ page }) => {
  track(page);
  const sample = entries.filter((e) => ['ics-injection', 'crlf', 'script-tag'].includes(e.category) && e.expect['name'] === 'stored_as_text');
  const result = await runCorpusThroughSinks(page, { registry: registry.filter((s) => s.id === 'ics-content'), corpus: sample, reach, app: NO_SCAN });
  expect(result.runs).toBeGreaterThan(0);
  // The reach action reads the downloaded file and fails on any line that is not BEGIN|END|VERSION|PRODID|... or a folded line.
  expect(result.failures).toEqual([]);
});

test('T-PROOF-011: the admin list shows a hostile name as text and no script ran', async ({ page }) => {
  track(page);
  await page.addInitScript(GUARD_SCRIPT);
  const sample = entries.filter((e) => ['script-tag', 'svg'].includes(e.category) && e.expect['name'] === 'stored_as_text').slice(0, 2);
  for (const entry of sample) {
    const reference = await book(page, { ...PLAIN, name: entry.value }); // book() reserves from the shared budget
    await page.goto('/admin/login/?next=/admin/booking/booking/');
    if (await page.locator('#id_username').count()) {
      await page.fill('#id_username', 'staff');
      await page.fill('#id_password', process.env['DJANGO_ADMIN_PASSWORD'] ?? '');
      await page.click('input[type="submit"]');
    }
    await page.goto(`/admin/booking/booking/?q=${encodeURIComponent(reference)}`);
    await waitShown(page, 'the booking list of the admin (#result_list)', () => page.locator('#result_list').waitFor());
    await expect(page.locator('#result_list'), `${entry.id}: the value is visible as text`).toContainText(entry.value);
    expect(await page.locator('#result_list script, #result_list [onerror], #result_list [onload]').count(), entry.id).toBe(0);
    expect(await page.evaluate(() => (window as unknown as { __pwned?: unknown }).__pwned), entry.id).toBeUndefined();
  }
});

test('T-PROOF-012: no securitypolicyviolation event was seen on any page of the suite', async ({ browser }) => {
  const { page, close } = await openPage(browser, { viewport: { width: 1280, height: 900 } });
  for (const url of ['/', '/classes', `/classes/${SLUG}`, '/manage', `/book/time?class=${SLUG}`]) {
    await visit(page, url);
    expect(await page.evaluate(() => (window as unknown as { __violations: string[] }).__violations), url).toEqual([]);
  }
  await close();
  expect(readSuite(PROOF_DIR)?.csp ?? [], 'violations of every page of the suite').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-06: own origin only, clean console.

/** A short walk with one lookup of a reference that does not exist (the expected 404 of the console list). */
async function shortFlow(page: Page): Promise<void> {
  for (const url of ['/', '/classes', `/classes/${SLUG}`, `/book/time?class=${SLUG}`]) await visit(page, url);
  await budget.reserve('booking_lookup', 1);
  await page.goto('/manage');
  await page.fill('#manage-reference', 'KC-AAAAAAAA');
  await page.fill('#manage-email', PLAIN.email);
  await page.getByRole('button', { name: 'Find my booking' }).click();
  await page.locator('[role="alert"], .error-summary, main .error').first().waitFor({ timeout: 10_000 }).catch(() => undefined);
}

test('T-PROOF-013: every network request of the suite goes to the own origin', async ({ browser, baseURL }) => {
  const { page, close } = await openPage(browser);
  await shortFlow(page);
  await close();
  const origin = new URL(baseURL ?? 'http://127.0.0.1:8000').origin;
  const foreign = (readSuite(PROOF_DIR)?.request ?? []).filter((u) => !/^(data|blob|about):/.test(u) && new URL(u).origin !== origin);
  expect(foreign).toEqual([]);
});

// The corpus tests (T-PROOF-009 to 011) send values the API may reject with 400 E_VALIDATION, which Chromium logs. Those messages are
// not judged here: this test judges the page of its own flow, so that the expected list stays one entry (D-75).
test('T-PROOF-014: the console of the short flow holds no error or warning outside the expected list', async ({ browser }) => {
  const from = consoleLog.length;
  const { page, close } = await openPage(browser);
  await shortFlow(page);
  await close();
  expect(unexpectedConsole(consoleLog.slice(from))).toEqual([]);
});

test('T-PROOF-015: the expected console list is explicit: each entry has a reason', async () => {
  expect(EXPECTED_CONSOLE.length).toBeGreaterThan(0);
  for (const entry of EXPECTED_CONSOLE) expect(entry.reason.length).toBeGreaterThanOrEqual(10);
});

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-07: the first frame.

type FirstFrame = { theme: string; colorScheme: 'light' | 'dark'; background: string };

/**
 * The first frame of the home page with the app's script blocked, so that only theme-init.js and the style sheet can have set the theme and the
 * background. The record is taken inside the page, at its first animation frame (FIRST_FRAME_SCRIPT of proof-lib.mjs), and read here after the load:
 * reading the page from outside at `commit` could run before the page had parsed theme-init.js (K-8.12.2). It is checked, not retried.
 */
async function firstFrame(browser: Browser, { theme, colorScheme, background }: FirstFrame): Promise<string[]> {
  const { page, close } = await openPage(browser, { colorScheme, theme });
  try {
    await page.addInitScript(FIRST_FRAME_SCRIPT);
    await budget.reserve('catalog_read', PAGE_READS);
    await page.route('**/main-*.js', (route) => route.abort());
    await page.goto('/');
    await shown(page, 'the record of the first animation frame (window.__firstFrame)', () => page.waitForFunction(() => '__firstFrame' in window));
    const frame = await page.evaluate(() => (window as unknown as { __firstFrame?: unknown }).__firstFrame);
    return firstFrameProblems(frame, { theme, background });
  } finally {
    await close();
  }
}

test('T-PROOF-016: with kc.theme dark the first frame has the dark background token', async ({ browser }) => {
  expect(await firstFrame(browser, { theme: 'dark', colorScheme: 'light', background: 'rgb(26, 20, 17)' })).toEqual([]);
});

test('T-PROOF-017: with kc.theme light the first frame is light although the system prefers dark', async ({ browser }) => {
  expect(await firstFrame(browser, { theme: 'light', colorScheme: 'dark', background: 'rgb(251, 247, 242)' })).toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------------
// NF-PERF-02: layout shift, measured. The budget is set from the first run (e2e/layout-shift-budget.json holds null until then).

const PERF_PAGES = ['/', '/classes', `/classes/${SLUG}`, '/manage', `/book/time?class=${SLUG}`];

async function measuredShift(browser: Browser, url: string): Promise<number> {
  const { page, close } = await openPage(browser, { viewport: { width: 1280, height: 900 } });
  await visit(page, url);
  await page.waitForTimeout(1000);
  const value = await page.evaluate(() => (window as unknown as { __shift: number }).__shift);
  await close();
  return value;
}

test('T-PERF-003: the layout shift of the main pages is measured and recorded in proof-report.json', async ({ browser }) => {
  for (const url of PERF_PAGES) {
    const value = await measuredShift(browser, url);
    recordProof(PROOF_DIR, 'layout_shift', { page: url, value, measured: true, tool: 'PerformanceObserver layout-shift, entries without recent input, 1280 px, one second after load' });
    expect(Number.isFinite(value)).toBe(true);
  }
});

test('T-PERF-004: the Classes page does not jump while it loads from its skeleton, compared with the budget of the first run', async ({ browser }) => {
  const budgetFile = JSON.parse(readFileSync(join(process.cwd(), 'e2e', 'layout-shift-budget.json'), 'utf8')) as { classes: number | null };
  const value = await measuredShift(browser, '/classes');
  const result = layoutShiftBudget(value, budgetFile.classes);
  recordProof(PROOF_DIR, 'layout_shift_classes', { page: '/classes', value, measured: true, budget: result.budget, note: result.note ?? 'compared with the budget' });
  expect(result.ok, `layout shift ${value} against the budget ${result.budget}`).toBe(true);
});

// ---------------------------------------------------------------------------------------------------------------------
// F-PROOF-08: inside the throttle limits by design.

test('T-PROOF-018: no minute of the suite went over a limit of SPEC.md 5.4 and no 429 came', async () => {
  expect(Object.keys(LIMITS).sort()).toEqual(['booking_change', 'booking_create', 'booking_lookup', 'catalog_read', 'discount_apply', 'quote']);
  // It judges the request record of the whole proof run (PROOF_DIR/suite-record.jsonl, written by every worker of the project). No record at all means no
  // test before it sent a throttled request: skipped. A record that is there and over a limit, or with a 429 in it, fails; so does one that cannot be read.
  const record = readSuite(PROOF_DIR);
  test.skip(record === null || record.api.length === 0, 'skipped: no request record of the proof run (PROOF_DIR/suite-record.jsonl has no throttled request), so no minute can be judged');
  expect(overLimit(record!.api, LIMITS)).toEqual([]);
  expect(record!.throttled).toEqual([]);
});

test('T-PROOF-019: the helper waits the seconds of Retry-After and tries once more', async ({ page }) => {
  await budget.reserve('catalog_read', 1); // the second attempt reaches the server with 1 list read
  let runs = 0;
  await page.route('**/api/v1/classes/**', (route) => {
    runs += 1;
    return runs === 1 ? route.fulfill({ status: 429, headers: { 'retry-after': '1' }, contentType: 'application/json', body: '{"code":"E_RATE_LIMIT"}' }) : route.continue();
  });
  const started = Date.now();
  await waitForRetryAfter(page, async () => {
    await page.goto('/classes');
    await page.waitForLoadState('networkidle');
  });
  expect(Date.now() - started).toBeGreaterThanOrEqual(2000);
  expect(runs).toBeGreaterThanOrEqual(2);
});

test('T-PROOF-020: no request of the suite carried a header that could change the client address the limits count', async () => {
  expect(readSuite(PROOF_DIR)?.bypass ?? [], 'requests with a header that could change the client address').toEqual([]);
});
