// K-8.12.3, F-PROOF-01: the manage step of the keyboard walk. On GitHub, after PR #16, T-PROOF-001 failed at that step and the page showed
// "Enter both the booking reference and the e-mail address." (manage-page.ts lookup(): the reference or the e-mail signal was empty at submit). The
// walk reserved booking_lookup between the typing and the Enter, a wait of up to a minute, and nobody knows whether that was the cause. Now the
// reserve comes before the first key of the step, and right before Enter the walk reads what the two fields hold and throws a message that
// names the field when one is empty or different. It does not type again and does not retry. Playwright runs in GitHub Actions only: these tests
// run the message function in Node and read the text of the walk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { TYPED_SHOWN, focusNote, typedProblem, withFocus } from '../frontend/e2e/proof-lib.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const E2E = readFileSync(join(ROOT, 'frontend/e2e/proof.e2e.ts'), 'utf8');
const WALK = E2E.slice(E2E.indexOf('async function walkByKeyboard'), E2E.indexOf('/** Counts pointer events'));
const URL_OF_PAGE = 'http://127.0.0.1:8000/manage';
const ref = (held, typed = 'KC-7QX4M2PD') => typedProblem({ field: 'reference', selector: '#manage-reference', typed, held, url: URL_OF_PAGE });

test('T-PROOF-001: a field that holds what was typed is no problem', () => {
  assert.equal(ref('KC-7QX4M2PD'), null);
  assert.equal(typedProblem({ field: 'e-mail', selector: '#manage-email', typed: 'mei.tan@example.com', held: 'mei.tan@example.com', url: URL_OF_PAGE }), null);
});

test('T-PROOF-001: an empty field is named, with the URL and the number of characters that were typed', () => {
  const message = ref('');
  assert.match(message, /^Before Enter the field reference \(#manage-reference\) at http:\/\/127\.0\.0\.1:8000\/manage is empty /);
  assert.match(message, /11 characters were typed/);
});

test('T-PROOF-001: a different value shows the first 12 characters of what the field holds and nothing more', () => {
  const held = 'KC-7QX4M2PD-and-a-long-tail-of-other-text';
  const message = ref(held);
  assert.match(message, /is different from what was typed/);
  assert.ok(message.includes(JSON.stringify(held.slice(0, TYPED_SHOWN))), 'the first 12 characters of the field');
  assert.ok(!message.includes('long-tail'), 'not the rest');
  assert.match(message, new RegExp(`holds ${held.length} characters`));
  assert.match(message, /at http:\/\/127\.0\.0\.1:8000\/manage/);
  assert.equal(TYPED_SHOWN, 12);
});

test('T-PROOF-001: a field that is not on the page, and a value with nothing to type, are problems too', () => {
  assert.match(ref(null), /is not on the page/);
  assert.match(ref('', ''), /there was nothing to type, the value of reference is empty/);
  assert.match(ref('KC-7QX4M2PD', ''), /nothing to type/);
});

/** The lines of the walk where a reserve sits between a keyboard.type and the next press of Enter: [line]. */
export function reservesBetweenTypingAndEnter(text) {
  const found = [];
  let typed = false;
  text.split('\n').forEach((line, i) => {
    if (/keyboard\.type\(/.test(line)) typed = true;
    else if (typed && /\breserve\(/.test(line)) found.push(`line ${i + 1}: ${line.trim()}`);
    else if (/keyboard\.press\('Enter'\)/.test(line)) typed = false;
  });
  return found;
}

test('T-PROOF-001: no reserve sits between typing and Enter in the keyboard walk', () => {
  assert.deepEqual(reservesBetweenTypingAndEnter(WALK), []);
});

test('T-PROOF-001: the check fails when the reserve of the look-up is put back between the typing and the Enter', () => {
  const before = "  await budget.reserve('booking_lookup', 1);\n  await tabTo(page, page.getByRole('link', { name: 'Manage a booking' })";
  assert.ok(WALK.includes(before), 'the reserve stands before the first key of the manage step');
  const broken = WALK.replace(before, "  await tabTo(page, page.getByRole('link', { name: 'Manage a booking' })").replace(
    "  await checkTyped(page, [",
    "  await budget.reserve('booking_lookup', 1);\n  await checkTyped(page, [",
  );
  assert.equal(reservesBetweenTypingAndEnter(broken).length, 1);
});

test('T-PROOF-001: the manage step reserves before its first key, checks the two fields right before Enter, and neither types again nor retries', () => {
  const step = WALK.slice(WALK.indexOf('// The manage step'), WALK.indexOf("await onStep('07-manage')"));
  const lookup = step.indexOf("budget.reserve('booking_lookup', 1)");
  const firstKey = step.indexOf('tabTo(');
  assert.ok(lookup > 0 && lookup < firstKey, 'booking_lookup is reserved before the first key of the step');
  // The reads of the manage page are inside the 24 catalog reads reserved at the start of the walk, before any key.
  assert.ok(WALK.indexOf("budget.reserve('catalog_read', 24)") < WALK.indexOf('// The manage step'));
  const typing = step.lastIndexOf('page.keyboard.type(');
  const check = step.indexOf('await checkTyped(page, [');
  const enter = step.indexOf("await page.keyboard.press('Enter');", check);
  assert.ok(typing > 0 && typing < check && check < enter, 'type, then check, then Enter');
  assert.equal(step.slice(check, enter).split('\n').filter((l) => l.trim() !== '').length, 4, 'nothing sits between the check and Enter but its two fields');
  assert.match(step, /\{ field: 'reference', selector: '#manage-reference', typed: reference \}/);
  assert.match(step, /\{ field: 'e-mail', selector: '#manage-email', typed: PLAIN\.email \}/);
  assert.equal([...step.matchAll(/keyboard\.type\(reference\)/g)].length, 1, 'the reference is typed once');
  assert.equal([...step.matchAll(/keyboard\.type\(PLAIN\.email\)/g)].length, 1, 'the e-mail is typed once');
  assert.doesNotMatch(step, /\.fill\(|retry|for \(|while \(|catch/, 'no retyping and no retry');
});

test('T-PROOF-001: checkTyped reads the fields, builds the message with typedProblem and throws it, with no fill and no retry', () => {
  const helper = E2E.slice(E2E.indexOf('async function checkTyped'), E2E.indexOf('/** The whole flow with keys only'));
  assert.match(helper, /inputValue\(/);
  assert.match(helper, /typedProblem\(\{ field, selector, typed, held, url: page\.url\(\) \}\)/);
  assert.match(helper, /throw new Error\(problems\.join\(' '\)\)/);
  assert.doesNotMatch(helper, /\.fill\(|keyboard\.|waitFor|reserve\(/);
});

// K-10b.2.2, F-PROOF-01 (Part 10b): the two failures of the owner's run (5 and 1 characters of 11 reached the field) say nothing about where the focus
// went. The message now ends with the element that holds the focus. The typing, the limits and the assertions are not changed.
test('T-PROOF-035: focusNote names tag, id, class and the first 30 characters of the text; withFocus adds it to a problem', () => {
  const note = focusNote({ tag: 'H1', id: 'page-title', className: 'page-title big', text: 'Manage your booking and then some more words after' });
  assert.match(note, /focus is on h1#page-title/);
  assert.match(note, /class "page-title big"/);
  assert.ok(note.includes(JSON.stringify('Manage your booking and then s')), 'first 30 characters');
  assert.ok(!note.includes('some more words after'), 'no more than 30 characters');
  assert.match(focusNote({ tag: 'BODY', id: '', className: '', text: '' }), /focus is on body#\(no id\)/);
  assert.match(focusNote(null), /focus is on nothing/);
  const problem = ref('KC-MH');
  const full = withFocus(problem, { tag: 'BUTTON', id: 'menu', className: '', text: 'Menu' });
  assert.ok(full.startsWith(problem), 'the first part of the message is unchanged');
  assert.match(full, /focus is on button#menu/);
  assert.equal(withFocus(null, { tag: 'BUTTON', id: 'menu', className: '', text: '' }), null, 'no problem, no note');
});

test('T-PROOF-036: checkTyped reads document.activeElement and adds the note, with no wait, retry, fill or key', () => {
  const helper = E2E.slice(E2E.indexOf('async function checkTyped'), E2E.indexOf('/** The whole flow with keys only'));
  assert.match(helper, /document\.activeElement/);
  assert.match(helper, /withFocus\(problem, /);
  assert.doesNotMatch(helper, /\.fill\(|keyboard\.|waitFor|waitFor|reserve\(|setTimeout|sleep|retry|for \(|while \(/);
  assert.match(E2E, /expect\(.*toBeLessThanOrEqual\(wide\.clientWidth \+ 1\)/, 'the limits stay');
});
