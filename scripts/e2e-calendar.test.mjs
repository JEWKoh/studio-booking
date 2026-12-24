// Part 10, NF-CAL-04 (K-10.2.3): the end-to-end helpers that pick a session keep working with the calendar. Playwright runs in GitHub Actions only, so these tests
// run the pure helper in Node and read the text of the e2e files and of the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { studioDayOf } from '../frontend/e2e/proof-lib.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const PROOF = read('frontend/e2e/proof.e2e.ts');
const REACH = read('frontend/e2e/sink-reach.ts');
const SINKS = read('frontend/e2e/text-sinks.json');
const TIME_PAGE = read('frontend/src/app/features/booking/time-page.ts');
// Comments are removed only where they start a line: a string such as '**/book/time**' holds the characters of a block comment.
const code = (text) => text.replace(/^\s*\/\*[\s\S]*?\*\/[ \t]*$/gm, '').replace(/^\s*\/\/.*$/gm, '');
/** The text of one top-level function of proof.e2e.ts, from its declaration to the next blank-line-separated top-level item. */
const functionText = (source, name) => {
  const start = source.indexOf(`async function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  return source.slice(start, source.indexOf('\n}\n', start) + 3);
};

test('T-CAL-046: the studio day of an instant is the day in Asia/Singapore, as the calendar names it', () => {
  assert.equal(studioDayOf('2027-01-05T02:00:00Z'), '2027-01-05');
  assert.equal(studioDayOf('2027-01-05T17:00:00Z'), '2027-01-06');
  assert.equal(studioDayOf('2026-12-24T15:59:59Z'), '2026-12-24');
  assert.equal(studioDayOf('2026-12-24T16:00:00Z'), '2026-12-25');
  assert.throws(() => studioDayOf('not a date'), /not an instant/);
});

test('T-CAL-046: the seat of openSession has its studio day, read from the same sessions page that findSeat reads (no extra request)', () => {
  assert.match(REACH, /export type Seat = \{ session: number; slug: string; day: string \};/);
  const open = functionText(REACH, 'openSession');
  assert.match(open, /studioDayOf\(/);
  assert.match(open, /findSeat\(/);
  assert.equal((code(open).match(/readSessions\(/g) ?? []).length, 1, 'one reader: openSession still asks the API once per page of sessions');
  assert.match(REACH, /import \{[^}]*\bstudioDayOf\b[^}]*\} from '\.\/proof-lib\.mjs';/);
});

test('T-CAL-046: the keyboard walk chooses the day in the calendar by keys, before it looks for the session radio', () => {
  const walk = functionText(PROOF, 'walkByKeyboard');
  const day = walk.indexOf('chooseDay(page, seat.day, problems)');
  const radio = walk.indexOf("page.locator('input[name=\"session\"]:not([disabled])')");
  const toTime = walk.indexOf("urlIs(page, '**/book/time**')");
  assert.ok(toTime > 0 && day > toTime && radio > day, 'the day comes after the arrival on the time page and before the radio');
  const helper = code(functionText(PROOF, 'chooseDay'));
  assert.match(helper, /button\.cal-day\[tabindex="0"\]/, 'it goes to the one tab stop of the grid');
  assert.match(helper, /\[role="grid"\]/);
  assert.match(helper, /keyboard\.press\('ArrowRight'\)/);
  assert.match(helper, /keyboard\.press\('ArrowLeft'\)/);
  assert.match(helper, /keyboard\.press\('Enter'\)/);
  assert.match(helper, /dataset\['day'\]/);
  assert.doesNotMatch(helper, /\.(click|check|dispatchEvent|fill|tap)\(/, 'keys only: a walk by keyboard sends no pointer event (T-PROOF-001)');
  assert.doesNotMatch(walk, /\.click\(/);
});

test('T-CAL-047: the selectors, names and reads of Part 8 stay', () => {
  const proof = code(PROOF);
  for (const text of ["input[name=\"session\"]:not([disabled])", "input[name=\"session\"][disabled]", '#session-${session}', "name: 'Continue'", "name: 'Review booking'", "name: 'Confirm booking'", "'**/book/time**'"]) {
    assert.ok(proof.includes(text), text);
  }
  assert.match(REACH, /export const PAGE_READS = 3;/);
  assert.doesNotMatch(code(PROOF) + code(REACH), /time-day|Day of the week/, 'the weekday select is gone from the page and from the helpers');
  assert.doesNotMatch(SINKS, /time-day|Day of the week/);
});

test('T-CAL-047: one load of the time page still reads at most 2 times (classes, sessions) and 1 quote, so PAGE_READS stays 3', () => {
  const page = code(TIME_PAGE);
  assert.equal((page.match(/this\.api\.listClasses\(/g) ?? []).length, 1);
  assert.equal((page.match(/this\.api\.listSessions\(/g) ?? []).length, 1);
  assert.doesNotMatch(page, /listSessions\([^)]*\)[\s\S]*listSessions\(/);
  // The request does not carry a day, a date or a month: the calendar is built from the one answer (F-CAL-07).
  assert.doesNotMatch(page, /params\['(day|date|month)'\]/);
  assert.match(REACH, /The most one page load reads is 2, plus 1 as margin = 3\./);
});
