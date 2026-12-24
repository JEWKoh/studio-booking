// K-8.12.2, F-PROOF-07: the first-frame record of T-PROOF-016 and T-PROOF-017. The test used to read the page from outside at `commit`
// (document.documentElement.dataset.theme, then the background), which can run before the page has parsed theme-init.js: it passed once and
// failed once on the same code. Now an init script stores the theme and the background token inside the page at the first animation frame
// (window.__firstFrame) and the test reads that record after the load. Playwright runs in GitHub Actions only, so here the script runs in
// Node with a stand-in page, and the checks on the record are tried with right and wrong values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import vm from 'node:vm';
import { FIRST_FRAME_SCRIPT, firstFrameProblems } from '../frontend/e2e/proof-lib.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const E2E = readFileSync(join(ROOT, 'frontend/e2e/proof.e2e.ts'), 'utf8');
const DARK = 'rgb(26, 20, 17)';
const LIGHT = 'rgb(251, 247, 242)';

/**
 * A page stand-in for the init script: `frames` are the animation frames it will be given, in order; each is the state of the document at that frame
 * ({ theme, body, token, bodyBg }). Returns the window and a function that runs the next frame.
 */
function standIn(frames) {
  const queue = [];
  let state = frames[0];
  const probe = { style: {}, remove: () => undefined };
  const root = { get dataset() { return state.theme === undefined ? {} : { theme: state.theme }; }, append: () => undefined };
  const window = {};
  const sandbox = {
    window,
    requestAnimationFrame: (callback) => void queue.push(callback),
    // the probe resolves var(--c-bg) to the token; <body> has its own background; <html> answers the raw value of the custom property
    getComputedStyle: (element) => ({ backgroundColor: element === probe ? state.token : state.bodyBg, getPropertyValue: () => state.raw ?? '#1A1411' }),
    document: { get body() { return state.body ? 'body' : null; }, documentElement: root, createElement: () => probe },
  };
  vm.createContext(sandbox);
  vm.runInContext(FIRST_FRAME_SCRIPT, sandbox);
  let n = 0;
  return {
    window,
    next() {
      state = frames[Math.min(n++, frames.length - 1)];
      const callback = queue.shift();
      assert.ok(callback, 'a frame was requested');
      callback();
    },
    pending: () => queue.length,
  };
}

test('T-PROOF-016: the init script stores the theme, the token and the body background at the first animation frame', () => {
  const page = standIn([{ theme: 'dark', body: true, token: DARK, bodyBg: DARK }]);
  assert.equal(page.window.__firstFrame, undefined, 'nothing is stored before the first frame');
  page.next();
  assert.deepEqual({ ...page.window.__firstFrame }, { theme: 'dark', token: '#1A1411', expected: DARK, bg: DARK, skipped: 0 });
  assert.deepEqual(firstFrameProblems(page.window.__firstFrame, { theme: 'dark', background: DARK }), []);
});

test('T-PROOF-016: the first frame is the one that is stored, a later frame does not overwrite it', () => {
  const page = standIn([{ theme: 'light', body: true, token: LIGHT, bodyBg: LIGHT }, { theme: 'dark', body: true, token: DARK, bodyBg: DARK }]);
  page.next();
  assert.equal(page.pending(), 0, 'it asks for no second frame once it has stored');
  assert.equal(page.window.__firstFrame.theme, 'light');
});

test('T-PROOF-016: a frame before the body exists is skipped and the next frame is stored, so the record never comes from a page that cannot show anything', () => {
  const page = standIn([{ theme: undefined, body: false, token: 'rgba(0, 0, 0, 0)', bodyBg: 'rgba(0, 0, 0, 0)' }, { theme: 'dark', body: true, token: DARK, bodyBg: DARK }]);
  page.next();
  assert.equal(page.window.__firstFrame, undefined);
  assert.equal(page.pending(), 1);
  page.next();
  assert.equal(page.window.__firstFrame.theme, 'dark');
  assert.equal(page.window.__firstFrame.skipped, 1);
});

test('T-PROOF-016: the check fails when the first frame has the wrong theme', () => {
  const page = standIn([{ theme: undefined, body: true, token: DARK, bodyBg: DARK }]);
  page.next();
  const problems = firstFrameProblems(page.window.__firstFrame, { theme: 'dark', background: DARK });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /theme null, expected "dark"/);
  assert.match(firstFrameProblems({ theme: 'light', token: '#FBF7F2', expected: DARK, bg: DARK }, { theme: 'dark', background: DARK })[0], /theme "light", expected "dark"/);
});

test('T-PROOF-016: the check fails when the token or the body background of the first frame is wrong', () => {
  const token = firstFrameProblems({ theme: 'dark', token: '#FBF7F2', expected: LIGHT, bg: LIGHT }, { theme: 'dark', background: DARK });
  assert.equal(token.length, 1);
  assert.match(token[0], /--c-bg of the first frame resolves to "rgb\(251, 247, 242\)".*expected "rgb\(26, 20, 17\)"/);
  const body = firstFrameProblems({ theme: 'dark', token: '#1A1411', expected: DARK, bg: 'rgb(255, 255, 255)' }, { theme: 'dark', background: DARK });
  assert.equal(body.length, 1);
  assert.match(body[0], /body of the first frame has the background "rgb\(255, 255, 255\)", not the token "rgb\(26, 20, 17\)"/);
  const transparent = firstFrameProblems({ theme: 'dark', token: '', expected: 'rgba(0, 0, 0, 0)', bg: 'rgba(0, 0, 0, 0)' }, { theme: 'dark', background: DARK });
  assert.equal(transparent.length, 1, 'a page without the style sheet has no token');
});

test('T-PROOF-017: the check fails on a dark first frame when the light choice is expected, and passes on a light one', () => {
  assert.deepEqual(firstFrameProblems({ theme: 'light', token: '#FBF7F2', expected: LIGHT, bg: LIGHT }, { theme: 'light', background: LIGHT }), []);
  const wrong = firstFrameProblems({ theme: 'dark', token: '#1A1411', expected: DARK, bg: DARK }, { theme: 'light', background: LIGHT });
  assert.equal(wrong.length, 2, 'the theme and the token are both wrong');
});

test('T-PROOF-016: a missing record is a problem, not a pass', () => {
  for (const missing of [undefined, null, 'dark', 0]) assert.equal(firstFrameProblems(missing, { theme: 'dark', background: DARK }).length, 1);
  assert.match(firstFrameProblems(undefined, { theme: 'dark', background: DARK })[0], /no record of the first frame/);
});

test('T-PROOF-016: T-PROOF-016 and T-PROOF-017 take the first frame through the in-page record and no longer read the theme from outside the page', () => {
  const helper = E2E.slice(E2E.indexOf('async function firstFrame'), E2E.indexOf('// ----', E2E.indexOf('async function firstFrame')));
  assert.match(helper, /page\.addInitScript\(FIRST_FRAME_SCRIPT\)/);
  assert.match(helper, /firstFrameProblems\(frame, \{ theme, background \}\)/);
  assert.doesNotMatch(helper, /dataset\[|dataset\./, 'the test does not read the theme itself');
  assert.doesNotMatch(helper, /waitUntil: 'commit'/);
  assert.equal([...E2E.matchAll(/await firstFrame\(browser,/g)].length, 2, 'T-PROOF-016 and T-PROOF-017 use it');
  assert.match(E2E.slice(E2E.indexOf("'T-PROOF-016:")), /toEqual\(\[\]\)/);
});
