// K-8.11.1, F-PROOF-08, NF-SEC-18: the seats of the browser suite. Every booking of the suite takes one seat, the seed gives a fixed number of
// them, and the GitHub run after PR #15 used up the seats of the wheel class (10 sessions, 60 seats) and failed at T-PROOF-003 with a booking
// the server refused. Here: (1) the bookings of the whole job against the free seats of the seed, failing above 60 percent and printing both
// numbers, (2) the choice of the seat by the helpers (any class, the wheel class last, never its first two sessions), (3) the text of the
// helpers, which cannot run here (Playwright runs in GitHub Actions only), and (4) the record of the free seats in proof-report.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseSpecRates } from './check-no-bypass.mjs';
import { SEAT_LEAD_MS, SESSIONS_URL, WHEEL, countSeats, findSeat, recordSeats } from '../frontend/e2e/proof-lib.mjs';
import { SEAT_SHARE, bookingCount, formatSeatBudget, seatBudget, seedSeats, sinkPlan, proofPlan } from '../frontend/e2e/sink-plan.mjs';
import { loadCorpus, loadRegistry } from '../frontend/e2e/sinks.mjs';
import { validateSeats } from './proof-report.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const REACH = read('frontend/e2e/sink-reach.ts');
const PROOF = read('frontend/e2e/proof.e2e.ts');
const SINKS = read('frontend/e2e/text-sinks.e2e.ts');

// ---------------------------------------------------------------------------------------------------------------------
// (1) The seed and the plans.

/** What seed.py does, read from its text: the window in days, the closed weekday (Python weekday(), Monday is 0) and the participants it books. */
function seedFacts() {
  const py = read('backend/booking/management/commands/seed.py');
  const days = Number(/for offset in range\((\d+)\):/.exec(py)?.[1]);
  const closed = Number(/if day\.weekday\(\) == (\d):\s+# the studio is closed on Mondays/.exec(py)?.[1]);
  const plans = /^\s+plans = (.*)$/m.exec(py)?.[1] ?? '';
  const groups = [...plans.matchAll(/, \[(\d+(?:, \d+)*)\]\)/g)].map((m) => m[1].split(', ').map(Number));
  const seeded = groups.flat().reduce((sum, n) => sum + n, 0);
  assert.ok(days > 0 && Number.isInteger(closed) && seeded > 0 && groups.length === 2, 'seed.py: the window, the closed day and the two plans can be read (the test needs a change if seed.py changed)');
  return { days, closedWeekday: closed, seeded };
}

const classes = () => JSON.parse(read('contracts/seed.json')).classes;
const limits = () => Object.fromEntries(Object.entries(parseSpecRates(read('SPEC.md'))).map(([scope, rate]) => [scope, Number(String(rate).split('/')[0])]));
const pageReads = () => Number(/^export const PAGE_READS = (\d+);$/m.exec(REACH)[1]);
const plans = () => ({
  sinks: sinkPlan(loadRegistry(), loadCorpus(), limits(), { pageReads: pageReads() }),
  proof: proofPlan(loadCorpus(), limits(), { pageReads: pageReads() }),
});
const seedOfRepo = () => seedSeats({ classes: classes(), wheel: WHEEL, ...seedFacts() });

test('T-PROOF-018: the bookings of the whole e2e job are at most 60 percent of the free seats of the seed (both numbers are printed)', () => {
  const { sinks, proof } = plans();
  const count = bookingCount(sinks, proof);
  const seats = seedOfRepo();
  const budget = seatBudget({ bookings: count.total, seats });
  console.log(`seat budget: ${budget.bookings} bookings, ${seats.worst.free} free seats of the seed (${seats.best.free} with all of today ahead), ${budget.percent.toFixed(1)} percent; other classes ${seats.worst.free_other} seats, ${budget.percent_other.toFixed(1)} percent`);
  assert.ok(budget.ok, `the suite makes ${budget.bookings} bookings and the seed gives ${budget.free} free seats (${budget.percent.toFixed(1)} percent), ${budget.free_other} in the classes other than ${WHEEL} (${budget.percent_other.toFixed(1)} percent); the limit is ${SEAT_SHARE * 100} percent`);
  assert.equal(WHEEL, classes()[0].slug, 'the wheel class is the first class of the seed, the one that gets the sold-out and the nearly-full session');
  assert.equal(count.total, count.sinks + count.proof);
  assert.ok(count.total > 0 && count.sinks > 0 && count.proof > 0);
});

test('T-PROOF-018: the seat check fails above 60 percent of the free seats and prints both numbers in its message', () => {
  const seats = seedOfRepo();
  assert.equal(SEAT_SHARE, 0.6);
  const edge = Math.floor(0.6 * seats.worst.free);
  assert.equal(seatBudget({ bookings: edge, seats }).ok, edge <= 0.6 * seats.worst.free_other, 'at the edge of the total the check depends on the other classes too');
  assert.equal(seatBudget({ bookings: 0.6 * seats.worst.free_other, seats }).ok, true);
  const over = seatBudget({ bookings: Math.floor(0.6 * seats.worst.free) + 1, seats });
  assert.equal(over.ok, false);
  assert.equal(over.free, seats.worst.free);
  assert.equal(seatBudget({ bookings: seats.worst.free, seats }).ok, false);
  // The pool the helpers take first can be the smaller one: the check holds both.
  const small = seatBudget({ bookings: 0.6 * seats.worst.free_other + 1, seats });
  assert.equal(small.ok, false, 'more than 60 percent of the seats of the other classes fails even when the total is not over');
  // Plans with more bookings than the seed can take fail: a suite that doubles its writes is caught here, not in a run.
  const { sinks, proof } = plans();
  const doubled = { ...proof, calls: { ...proof.calls, booking_create: bookingCount(sinks, proof).total * 3 } };
  assert.equal(seatBudget({ bookings: bookingCount(sinks, doubled).total, seats }).ok, false);
});

test('T-PROOF-018: the free seats of the seed are counted from seed.py and contracts/seed.json for every weekday of the anchor', () => {
  // A hand case: 2 classes of 4 and 2 seats, a window of 7 days, Monday closed, 3 seats booked. Anchor on a Monday: 6 open days, today not open.
  const small = seedSeats({ classes: [{ slug: 'a', seats_per_session: 4 }, { slug: 'b', seats_per_session: 2 }], wheel: 'a', days: 7, closedWeekday: 0, seeded: 3 });
  assert.deepEqual(small.best, { days: 6, sessions: 12, free: 33, free_wheel: 21, free_other: 12 });
  assert.deepEqual(small.worst, { days: 5, sessions: 10, free: 27, free_wheel: 17, free_other: 10 });
  const seats = seedOfRepo();
  const capacity = classes().reduce((sum, c) => sum + c.seats_per_session, 0);
  assert.equal(capacity, 38);
  assert.equal(seats.worst.days, 11, '14 days, 2 Mondays closed, and the anchor day itself gone');
  assert.equal(seats.best.days, 12);
  assert.equal(seats.worst.free, 11 * capacity - seedFacts().seeded);
  assert.equal(seats.worst.free_wheel, 11 * 6 - seedFacts().seeded, 'the wheel class has 6 seats in each session and the 11 seats of the seed are in it');
  assert.ok(seats.worst.free_other > 0 && seats.worst.free_other < seats.worst.free);
});

test('T-PROOF-018: docs/SECURITY.md section 10.1 states the booking count and the free seats of the seed that the plans and the seed give', () => {
  const { sinks, proof } = plans();
  const count = bookingCount(sinks, proof);
  const seats = seedOfRepo();
  const doc = read('docs/SECURITY.md');
  const line = formatSeatBudget(count, seats, seatBudget({ bookings: count.total, seats }));
  assert.ok(doc.includes(line), 'the seats line of docs/SECURITY.md 10.1 is not the one the plans and the seed give');
  const section = doc.slice(doc.indexOf('### 10.1'), doc.indexOf('### 10.2'));
  assert.ok(section.includes(line), 'it stands in section 10.1, next to the time table');
  assert.ok(section.indexOf('| Total of the e2e job |') < section.indexOf(line), 'after the time tables');
  // The sinks that book are named with their counts.
  for (const id of ['confirmation-name', 'confirmation-email', 'manage-name', 'manage-email-shown', 'ics-content']) assert.ok(count.bySink.some((r) => r.id === id), id);
  assert.ok(!count.bySink.some((r) => r.id === 'admin-booking-list'), 'the admin sink books nothing: it reads the bookings of manage-name');
});

// ---------------------------------------------------------------------------------------------------------------------
// (2) The choice of the seat.

const NOW = Date.parse('2026-12-24T14:00:00Z');
const at = (minutes) => new Date(NOW + minutes * 60_000).toISOString();
let nextId = 1;
const session = (slug, minutes, { seats_left = 5, sold_out = seats_left === 0 } = {}) => ({ id: nextId++, class: { slug, title: slug, level: 'beginner' }, starts_at: at(minutes), capacity: 6, seats_left, sold_out });
/** A reader of pages: `pages` maps a url to a body; it records the urls it was asked for. */
function pagesOf(pages) {
  const asked = [];
  return { asked, read: async (url) => { asked.push(url); if (!(url in pages)) throw new Error(`no page ${url}`); return pages[url]; } };
}
const page = (results, next = null) => ({ count: results.length, next, previous: null, results });

test('T-PROOF-003: the seat is the earliest session of a class other than the wheel class, whatever the order of the classes', async () => {
  const wheel = [session(WHEEL, 60, { seats_left: 0 }), session(WHEEL, 120, { seats_left: 1 }), session(WHEEL, 180)];
  const bowls = session('hand-building-bowls', 240);
  const mugs = session('mug-making-evening', 200);
  const reader = pagesOf({ [SESSIONS_URL]: page([...wheel, mugs, bowls]) });
  assert.deepEqual(await findSeat(reader.read, { now: NOW }), { session: mugs.id, slug: 'mug-making-evening' });
  assert.deepEqual(reader.asked, [SESSIONS_URL], 'one page of 100 sessions, all classes: no class parameter');
  assert.doesNotMatch(SESSIONS_URL, /class=/);
  assert.match(SESSIONS_URL, /page_size=100$/);
});

test('T-PROOF-003: a sold-out session, a session with no seat and a session that starts in less than 10 minutes are skipped', async () => {
  const soon = session('hand-building-bowls', 5);
  const full = session('hand-building-bowls', 300, { seats_left: 0 });
  const flagged = { ...session('glaze-and-finish', 310), sold_out: true };
  const ok = session('little-hands-clay', 400, { seats_left: 1 });
  assert.equal(SEAT_LEAD_MS, 10 * 60_000);
  const seat = await findSeat(pagesOf({ [SESSIONS_URL]: page([soon, full, flagged, ok]) }).read, { now: NOW });
  assert.deepEqual(seat, { session: ok.id, slug: 'little-hands-clay' });
  const justOver = session('mug-making-evening', 10);
  assert.deepEqual(await findSeat(pagesOf({ [SESSIONS_URL]: page([justOver]) }).read, { now: NOW }), { session: justOver.id, slug: 'mug-making-evening' }, 'exactly 10 minutes is enough');
});

test('T-PROOF-003: the wheel class is the last choice, and its first two sessions (sold out and nearly full in the seed) are never taken', async () => {
  const soldOut = session(WHEEL, 60, { seats_left: 0 });
  const nearly = session(WHEEL, 120, { seats_left: 1 });
  const third = session(WHEEL, 180);
  const fourth = session(WHEEL, 240);
  const only = pagesOf({ [SESSIONS_URL]: page([soldOut, nearly, third, fourth, session('mug-making-evening', 300, { seats_left: 0 })]) });
  assert.deepEqual(await findSeat(only.read, { now: NOW }), { session: third.id, slug: WHEEL });
  // The two seed sessions are skipped by position, even when the first has already started and left the list: the nearly-full one is then the first.
  assert.deepEqual(await findSeat(pagesOf({ [SESSIONS_URL]: page([nearly, third, fourth]) }).read, { now: NOW }), { session: fourth.id, slug: WHEEL });
  // Nothing else has a seat: the wheel sessions after the first two, never the nearly-full one with its one seat.
  assert.equal(await findSeat(pagesOf({ [SESSIONS_URL]: page([soldOut, nearly]) }).read, { now: NOW }), null);
  assert.equal(await findSeat(pagesOf({ [SESSIONS_URL]: page([]) }).read, { now: NOW }), null);
});

test('T-PROOF-003: the next page is followed while no class other than the wheel class has a seat, and only then', async () => {
  const next = '/api/v1/sessions/?page_size=100&page=2';
  const far = session('advanced-vase-throwing', 900);
  const wheel = [session(WHEEL, 60, { seats_left: 0 }), session(WHEEL, 120, { seats_left: 1 }), session(WHEEL, 180)];
  const reader = pagesOf({ [SESSIONS_URL]: page(wheel, next), [next]: page([far]) });
  assert.deepEqual(await findSeat(reader.read, { now: NOW }), { session: far.id, slug: 'advanced-vase-throwing' });
  assert.deepEqual(reader.asked, [SESSIONS_URL, next]);
  // A seat on the first page stops the reading.
  const early = pagesOf({ [SESSIONS_URL]: page([session('mug-making-evening', 60)], next) });
  await findSeat(early.read, { now: NOW });
  assert.deepEqual(early.asked, [SESSIONS_URL]);
  // The wheel count goes on across pages: its first two sessions are on page 1, a wheel session of page 2 may be taken.
  const wheel2 = session(WHEEL, 1000);
  assert.deepEqual(await findSeat(pagesOf({ [SESSIONS_URL]: page(wheel, next), [next]: page([wheel2]) }).read, { now: NOW }), { session: wheel[2].id, slug: WHEEL });
});

test('T-PROOF-003: a next link that is not a link of the sessions API is refused, and the reading stops after 10 pages', async () => {
  for (const bad of ['https://evil.example/api/v1/sessions/?page=2', '/api/v1/bookings/', '//evil.example/api/v1/sessions/?x', 7]) {
    await assert.rejects(() => findSeat(pagesOf({ [SESSIONS_URL]: page([session(WHEEL, 60, { seats_left: 0 })], bad) }).read, { now: NOW }), /not a link of \/api\/v1\/sessions\//, String(bad));
  }
  const endless = pagesOf(new Proxy({}, { has: () => true, get: () => page([session(WHEEL, 60, { seats_left: 0 })], '/api/v1/sessions/?page=2') }));
  assert.equal(await findSeat(endless.read, { now: NOW }), null);
  assert.equal(endless.asked.length, 10);
});

test('T-PROOF-018: the free seats are counted over all pages, the wheel class apart', async () => {
  const next = '/api/v1/sessions/?page_size=100&page=2';
  const reader = pagesOf({
    [SESSIONS_URL]: page([session(WHEEL, 60, { seats_left: 0 }), session(WHEEL, 120, { seats_left: 1 }), session('mug-making-evening', 200, { seats_left: 6 })], next),
    [next]: page([session('hand-building-bowls', 300, { seats_left: 8 }), session(WHEEL, 400, { seats_left: 2 })]),
  });
  assert.deepEqual(await countSeats(reader.read), { sessions: 5, free: 17, free_wheel: 3, free_other: 14 });
});

// ---------------------------------------------------------------------------------------------------------------------
// (3) The text of the helpers.

test('T-PROOF-003: openSession reads the sessions of all classes and every booking page takes its class from the seat, not from the fixed class', () => {
  assert.doesNotMatch(REACH, /\bSLUG\b/, 'sink-reach.ts has no fixed class');
  const read = REACH.slice(REACH.indexOf('async function readSessions'), REACH.indexOf('/** The query of a booking page'));
  assert.doesNotMatch(read, /class=/, 'the sessions are read for every class');
  assert.match(read, /findSeat\(/);
  assert.match(read, /await reserve\('catalog_read'\);\n\s+noteRequest\('catalog_read'\);/, 'every page of the sessions list is reserved and counted');
  assert.match(REACH, /export const choice = \(seat: Seat\) => `class=\$\{seat\.slug\}&session=\$\{seat\.session\}&participants=1`;/);
  // Every helper that opens a booking page or saves a draft uses the seat of openSession().
  assert.match(REACH, /const seat = await openSession\(page\);[\s\S]*?\/book\/details\?\$\{choice\(seat\)\}/, 'book()');
  assert.match(REACH, /class: taken\.slug, session: taken\.session/, 'the draft of the review sink');
  assert.match(REACH, /openRoute\(`\/book\/time\?\$\{choice\(await openSession\(page\)\)\}`/, 'the code field');
  assert.match(REACH, /openRoute\(`\$\{path\}\?\$\{choice\(await openSession\(page\)\)\}`/, 'the booking page sinks');
  assert.doesNotMatch(REACH, /class=\$\{(?!seat\.slug)/);
  // proof.e2e.ts has no copy of openSession or choice, and no booking page with the fixed class.
  assert.match(PROOF, /import \{[^}]*\bchoice\b[^}]*\bopenSession\b[^}]*\} from '\.\/sink-reach';/);
  assert.doesNotMatch(PROOF, /(async function|const) (openSession|choice)\b/);
  for (const line of PROOF.split('\n')) if (/\/book\/(details|review)/.test(line)) assert.doesNotMatch(line, /\$\{SLUG\}/, `a booking page with the fixed class: ${line.trim()}`);
  const draft = PROOF.slice(PROOF.indexOf('async function seedDraft'), PROOF.indexOf('// ----', PROOF.indexOf('async function seedDraft')));
  assert.match(draft, /class: seat\.slug, session: seat\.session/);
  assert.doesNotMatch(draft, /SLUG/);
});

test('T-PROOF-001: the keyboard walk takes the class and the session from openSession, goes to the Book link of that class and moves to that session by key', () => {
  const walk = PROOF.slice(PROOF.indexOf('async function walkByKeyboard'), PROOF.indexOf('/** Counts pointer events'));
  assert.match(walk, /const seat = await openSession\(page\);/);
  assert.match(walk, /getByRole\('link', \{ name: \/\^Book \/ \}\)\.and\(page\.locator\(`\[href\*="class=\$\{seat\.slug\}"\]`\)\)/);
  assert.match(walk, /await arrowToSession\(page, seat\.session\);/);
  assert.doesNotMatch(walk, /\bSLUG\b/);
  const arrow = PROOF.slice(PROOF.indexOf('async function arrowToSession'), PROOF.indexOf('/** The whole flow with keys only'));
  assert.match(arrow, /page\.keyboard\.press\('ArrowDown'\)/);
  assert.match(arrow, /#session-\$\{session\}/);
  assert.doesNotMatch(arrow, /\.click\(|\.check\(|\.selectOption\(/, 'keys only');
  // The walk is used by the three tests that book by keyboard.
  assert.equal([...PROOF.matchAll(/await walkByKeyboard\(/g)].length, 3);
});

test('T-PROOF-003: the sold-out state of the sweep still reads the wheel class, and no helper books a session of it without the rule of findSeat', () => {
  const states = PROOF.slice(PROOF.indexOf('async function checkStates'), PROOF.indexOf('/** Every page and state at one width'));
  assert.match(states, /await visit\(page, `\/book\/time\?class=\$\{SLUG\}`\);\n\s+if \(\(await page\.locator\('input\[name="session"\]\[disabled\]'\)\.count\(\)\) === 0\) throw new Error\('no sold-out session on the time page'\);/);
  assert.equal(WHEEL, "wheel-throwing-basics");
  assert.match(PROOF, /const SLUG = 'wheel-throwing-basics';/);
  const booking = [...PROOF.matchAll(/book\(page,|bookOne\(page\)/g)].length;
  assert.ok(booking > 0);
  // Every route to a booking goes through book(), which takes openSession(): there is no other call that confirms a booking in the helpers.
  assert.equal([...REACH.matchAll(/name: 'Confirm booking'/g)].length, 1, 'one place confirms a booking in sink-reach.ts (book)');
  assert.equal([...PROOF.matchAll(/name: 'Confirm booking'/g)].length, 1, 'one place confirms a booking in proof.e2e.ts (the keyboard walk, which uses openSession)');
});

// ---------------------------------------------------------------------------------------------------------------------
// (4) The record of the free seats.

test('T-PROOF-018: the free seats before and after the run are recorded in proof-report.json as measured, and bad numbers are refused', () => {
  const dir = mkdtempSync(join(tmpdir(), 'seats-'));
  const seats = { sessions: 66, free: 407, free_wheel: 55, free_other: 352 };
  recordSeats(dir, 'before', seats);
  recordSeats(dir, 'after', { ...seats, free: 342, free_wheel: 0, free_other: 342 });
  const report = JSON.parse(readFileSync(join(dir, 'proof-report.json'), 'utf8'));
  assert.equal(report.seats.measured, true);
  assert.equal(report.seats.before.free, 407);
  assert.equal(report.seats.after.free_wheel, 0);
  assert.match(report.seats.before.at, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepEqual(validateSeats(report.seats), []);
  assert.throws(() => recordSeats(dir, 'during', seats), /before.*after/);
  assert.throws(() => recordSeats(dir, 'after', { ...seats, free: -1 }), /free is not a count/);
  assert.throws(() => recordSeats(dir, 'after', { ...seats, free: 1.5 }), /free is not a count/);
  assert.deepEqual(validateSeats(undefined), [], 'a report with no seats section (a run that stopped early) is allowed');
  assert.ok(validateSeats({ measured: true, before: { sessions: 1, free: 'x', free_wheel: 0, free_other: 0 } }).length > 0);
  assert.ok(validateSeats({ before: seats }).some((p) => /measured/.test(p)));
});

test('T-PROOF-018: the first test of the suite reads the seats before any booking and the last hook reads them after, and a failed read does not fail the run', () => {
  const first = SINKS.slice(SINKS.indexOf("test('T-SEC-051:"));
  assert.ok(first.indexOf("recordFreeSeats(page, PROOF_DIR, 'before')") > 0);
  assert.ok(first.indexOf("recordFreeSeats(page, PROOF_DIR, 'before')") < first.indexOf('runCorpusThroughSinks('), 'before the first booking');
  const hook = PROOF.slice(PROOF.indexOf('test.afterAll('), PROOF.indexOf('/** A page of a new context'));
  assert.match(hook, /recordFreeSeats\(page, PROOF_DIR, 'after'\)/);
  assert.match(hook, /baseURL: process\.env\['BASE_URL'\] \?\? 'http:\/\/127\.0\.0\.1:8000'/, 'a hook has no baseURL from the config');
  assert.match(hook, /finally \{\n\s+await close\(\);/);
  const record = REACH.slice(REACH.indexOf('export async function recordFreeSeats'), REACH.indexOf('/** The query of a booking page'));
  assert.match(record, /try \{[\s\S]*recordSeats\(dir, which, seats\)[\s\S]*\} catch \(error\) \{\n\s+console\.log\(/);
  assert.match(record, /countSeats\(/);
});
