// K-8.10.1, F-PROOF-08, NF-SEC-18: the reserves of the browser suite against the calls of the app. The suite spends its budget with
// reserve(scope, n) before an action (frontend/e2e/proof-lib.mjs Budget), so an action whose page sends a call of a throttled scope
// that no reserve names can push the server over a limit of SPEC.md 5.4 without the budget knowing (D-28).
//
// What this file can know from the repository and what it cannot:
//   - Which API methods each page class calls, and which throttle scope each method has: read from frontend/src/app (a scan of
//     `api.<method>(` in the page files) and from scopeOf() of proof-lib.mjs. Nothing is declared by hand for this part.
//   - Which user action causes which of those calls (a page load, a click on "Review booking", an Enter on the manage form): this is
//     the TRIGGERS table below. It is checked against the scan, so a page that gets a new API call fails the test until a trigger or
//     the NOT_DRIVEN list names it.
//   - Which reserve() calls an action makes: read from the source text of sink-reach.ts and proof.e2e.ts, helper by helper. It is a
//     text check, not a run: it finds a missing scope, it does not count how many calls. The counts are in the table of the PR and in
//     the time table of docs/SECURITY.md 10.1; they come from reading the code, not from a run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { scopeOf } from '../frontend/e2e/proof-lib.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const APP = 'frontend/src/app/';

/** The HTTP method and a path of each BookingApi method (frontend/src/app/core/api/http-booking-api.ts); its scope is scopeOf(). */
const API = {
  listClasses: ['GET', '/api/v1/classes/'],
  getClass: ['GET', '/api/v1/classes/wheel-throwing-basics/'],
  listSessions: ['GET', '/api/v1/sessions/'],
  listExchangeRates: ['GET', '/api/v1/exchange-rates/'],
  quote: ['POST', '/api/v1/quotes/'],
  applyCode: ['POST', '/api/v1/discounts/apply/'],
  createBooking: ['POST', '/api/v1/bookings/'],
  lookupBooking: ['GET', '/api/v1/bookings/KC-AAAAAAAA/'],
  cancelBooking: ['PATCH', '/api/v1/bookings/KC-AAAAAAAA/'],
  restoreBooking: ['PATCH', '/api/v1/bookings/KC-AAAAAAAA/'],
  changeSession: ['PATCH', '/api/v1/bookings/KC-AAAAAAAA/'],
};
const scopeOfMethod = (method) => scopeOf(...API[method]);

/** The API methods a page file calls: `api.<method>(` in the source without comments. */
function callsOf(path) {
  const found = new Set();
  for (const [, method] of stripComments(read(APP + path)).matchAll(/\bapi\s*\.\s*(\w+)\s*\(/g)) found.add(method);
  return found;
}

/** The page files that send API calls (the files that name BookingApi, apart from the API layer itself). */
const PAGES = ['features/booking/time-page.ts', 'features/booking/price-area.ts', 'features/booking/review-page.ts', 'features/classes/classes-page.ts', 'features/classes/class-page-resolver.ts', 'features/manage/manage-page.ts'];

/**
 * What a user action makes the app send. `pattern` is matched in the source of a helper of the browser suite, `calls` are the API
 * methods the action causes. `pages` are the page files whose scan must contain every call (the table is held to the app).
 */
const TRIGGERS = [
  { name: 'open /classes or fill a filter of it', pattern: /openRoute\('\/classes'|\.press\(selector, commit\)|visit\(page, '\/classes'\)|urlIs\(page, '\*\*\/classes'\)/, calls: ['listClasses'], pages: ['features/classes/classes-page.ts'] },
  { name: 'open /classes/<slug>', pattern: /visit\(page, `\/classes\/\$\{SLUG\}`\)/, calls: ['getClass'], pages: ['features/classes/class-page-resolver.ts'] },
  { name: 'open /book/time', pattern: /openRoute\(`\/book\/time|urlIs\(page, '\*\*\/book\/time|visit\(page, `\/book\/time/, calls: ['listClasses', 'listSessions', 'quote'], pages: ['features/booking/time-page.ts', 'features/booking/price-area.ts'] },
  { name: 'Review booking (opens /book/review) or open /book/review', pattern: /name: 'Review booking'|goto\(`\/book\/review|visit\(page, `\/book\/review/, calls: ['listSessions', 'quote'], pages: ['features/booking/review-page.ts'] },
  { name: 'Confirm booking', pattern: /name: 'Confirm booking'/, calls: ['createBooking'], pages: ['features/booking/review-page.ts'] },
  { name: 'Apply (price code)', pattern: /name: 'Apply'/, calls: ['applyCode'], pages: ['features/booking/price-area.ts'] },
  { name: 'Find my booking (click or Enter on the manage form)', pattern: /name: 'Find my booking'|Enter on the manage form/, calls: ['lookupBooking', 'listSessions'], pages: ['features/manage/manage-page.ts'] },
  { name: 'Yes, cancel booking', pattern: /name: 'Yes, cancel booking'/, calls: ['cancelBooking', 'listSessions'], pages: ['features/manage/manage-page.ts'] },
  { name: 'Undo (restore)', pattern: /name: 'Undo'/, calls: ['restoreBooking', 'listSessions'], pages: ['features/manage/manage-page.ts'] },
];

/** Calls that no helper of the suite makes, with the reason. A new call of a page must be in a trigger or here. */
const NOT_DRIVEN = {
  changeSession: 'the suite never moves a booking to another time (manage-page.ts change())',
  listExchangeRates: 'no page calls it (the converted estimate comes inside the quote)',
};

function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

/** The top-level helpers of a source file: name -> text. A helper runs from its declaration to the next one. */
function unitsOf(text) {
  const units = {};
  let name = null;
  for (const line of stripComments(text).split('\n')) {
    const start = /^(?:export )?(?:async function|function|const|let) (\w+)/.exec(line);
    if (start) name = start[1];
    else if (/^test(?:\.|\()/.test(line)) name = null;
    if (name) units[name] = `${units[name] ?? ''}${line}\n`;
  }
  return units;
}

/** The scopes a helper reserves itself: every reserve('<scope>' in its text. */
const reservesOf = (text) => new Set([...text.matchAll(/(?:budget\.)?reserve\('(\w+)'/g)].map((m) => m[1]));

/** Names of the other helpers a helper calls. */
const calledFrom = (text, names, self) => names.filter((n) => n !== self && new RegExp(`\\b${n}\\s*[(<]`).test(text));

/** { needs, reserved }: the scopes the actions of the helper cause, and the scopes it reserves itself or through the helpers it calls. */
function analyse(units, name, seen = new Set()) {
  const text = units[name];
  const needs = new Map();
  for (const t of TRIGGERS) {
    if (!t.pattern.test(text)) continue;
    for (const method of t.calls) needs.set(scopeOfMethod(method), `${t.name} (${method})`);
  }
  const reserved = reservesOf(text);
  seen.add(name);
  for (const other of calledFrom(text, Object.keys(units), name)) {
    if (seen.has(other)) continue;
    for (const scope of analyse(units, other, seen).reserved) reserved.add(scope);
  }
  return { needs, reserved };
}

const REACH = read('frontend/e2e/sink-reach.ts');
const PROOF = read('frontend/e2e/proof.e2e.ts');

/** The scopes a helper needs and does not reserve: [[scope, why]]. */
function missing(units, name) {
  const { needs, reserved } = analyse(units, name);
  return [...needs].filter(([scope]) => !reserved.has(scope));
}

test('T-PROOF-018: the table of what an action sends is held to the app: every API call of a page is driven by a trigger or listed as not driven', () => {
  for (const path of PAGES) {
    for (const method of callsOf(path)) {
      assert.ok(method in API, `${path} calls api.${method}(), which has no scope in this test`);
      const driven = TRIGGERS.some((t) => t.calls.includes(method) && t.pages.includes(path)) || method in NOT_DRIVEN;
      assert.ok(driven, `${path} calls api.${method}() (scope ${scopeOfMethod(method)}) and no action of TRIGGERS makes it: add the trigger and its reserve`);
    }
  }
  for (const t of TRIGGERS) {
    for (const method of t.calls) {
      assert.ok(t.pages.some((p) => callsOf(p).has(method)), `trigger "${t.name}" says it sends ${method}, but none of ${t.pages.join(', ')} calls it`);
    }
  }
  for (const method of Object.keys(NOT_DRIVEN)) assert.ok(!TRIGGERS.some((t) => t.calls.includes(method)), `${method} is both driven and not driven`);
  for (const method of Object.keys(API)) assert.ok(scopeOfMethod(method), `${method} has a throttle scope`);
  // The scan sees the calls the app really makes: the review page reads sessions and asks for a quote, the manage page looks up.
  assert.deepEqual([...callsOf('features/booking/review-page.ts')].sort(), ['createBooking', 'listSessions', 'quote']);
  assert.ok(callsOf('features/manage/manage-page.ts').has('lookupBooking'));
});

test('T-PROOF-018: every reach action and helper of sink-reach.ts reserves every throttled scope its page calls make', () => {
  const units = unitsOf(REACH);
  for (const name of ['book', 'lookUp', 'openRoute', 'codeField', 'filterOnPage', 'review', 'bookingPage', 'reach']) assert.ok(units[name], `sink-reach.ts has the helper ${name}`);
  for (const name of Object.keys(units)) {
    assert.deepEqual(missing(units, name), [], `${name} of sink-reach.ts causes a call with no reserve of its scope`);
  }
  // The scan finds what it should: book() sends a quote at the review page, lookUp() a look-up.
  assert.deepEqual([...analyse(units, 'book').needs.keys()].sort(), ['booking_create', 'catalog_read', 'quote']);
  assert.ok(analyse(units, 'lookUp').needs.has('booking_lookup'));
  assert.ok(analyse(units, 'codeField').needs.has('discount_apply'));
});

test('T-PROOF-018: every helper of proof.e2e.ts that walks the app reserves every throttled scope its calls make', () => {
  const units = unitsOf(PROOF);
  for (const name of ['walkByKeyboard', 'lookUp', 'checkStates', 'shortFlow', 'visit', 'openSession', 'bookOne', 'sweep']) assert.ok(units[name], `proof.e2e.ts has the helper ${name}`);
  for (const name of Object.keys(units)) assert.deepEqual(missing(units, name), [], `${name} of proof.e2e.ts causes a call with no reserve of its scope`);
  const walk = analyse(units, 'walkByKeyboard');
  for (const scope of ['catalog_read', 'quote', 'booking_create', 'booking_lookup', 'booking_change']) assert.ok(walk.needs.has(scope), `the walk causes ${scope}`);
  // visit() reserves the quote of the pages that ask for one, from its URL.
  assert.match(units['visit'], /quotesOf\(url\)/);
  assert.match(PROOF, /const quotesOf = \(url: string\): number => \(\/\^\\\/book\\\/\(time\|review\)/);
});

test('T-PROOF-018: the check fails when an action calls a throttled scope without a reserve (book() with the quote reserve removed)', () => {
  const broken = REACH.replace("  await reserve('quote');\n", '');
  assert.notEqual(broken, REACH, 'the reserve was there to remove');
  const units = unitsOf(broken);
  assert.deepEqual(missing(units, 'book').map(([scope]) => scope), ['quote']);
  const noLookup = unitsOf(REACH.replace("  await reserve('booking_lookup');\n", ''));
  assert.deepEqual(missing(noLookup, 'lookUp').map(([scope]) => scope), ['booking_lookup']);
  const noApply = unitsOf(REACH.replace("    await reserve('discount_apply');\n", ''));
  assert.deepEqual(missing(noApply, 'codeField').map(([scope]) => scope), ['discount_apply']);
});

test('T-PROOF-018: the registry of text-sinks.json names every scope the reach action of a sink sends', () => {
  const sinks = JSON.parse(read('frontend/e2e/text-sinks.json')).sinks;
  const units = unitsOf(REACH);
  const byId = { 'confirmation-name': 'book', 'confirmation-email': 'book', 'ics-content': 'book', 'manage-name': 'lookUp', 'manage-email-shown': 'lookUp', 'price-code': 'codeField', 'review-name': 'review', 'review-email': 'review' };
  for (const [id, helper] of Object.entries(byId)) {
    const sink = sinks.find((s) => s.id === id);
    const named = new Set([...Object.keys(sink.setup), ...Object.keys(sink.perEntry)]);
    for (const scope of analyse(units, helper).needs.keys()) {
      if (scope === 'catalog_read') continue; // named as pageLoads or catalog_read: every one of these sinks reads
      assert.ok(named.has(scope), `${id}: ${helper}() sends ${scope}, text-sinks.json names ${[...named].join(', ')}`);
    }
  }
});
