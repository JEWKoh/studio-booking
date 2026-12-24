// K-8.12.1, F-PROOF-02: the idempotency key of a draft that the e2e code seeds. The GitHub run after PR #16 failed T-PROOF-003 and
// T-PROOF-004 because proof.e2e.ts wrote one constant key into the draft of every sweep (320, 768, 1280 px, light and dark): the first sweep
// booked, the next sweep booked another session or seat with the same key, and the server answered 409 E_IDEMPOTENCY_CONFLICT (SPEC.md 5.5).
// The e2e code runs only in GitHub Actions, so these tests read its text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const E2E_DIR = join(ROOT, 'frontend/e2e');
const SOURCES = readdirSync(E2E_DIR).filter((f) => /\.(ts|mjs)$/.test(f)).map((f) => [f, readFileSync(join(E2E_DIR, f), 'utf8')]);

const UUID_LITERAL = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
/** A `key:` property of a draft or a header that is anything but a call of randomUUID(). */
const KEY_PROPERTY = /\bkey\s*:\s*(?=\S)(?!randomUUID\(\))/;
const KEY_SHORTHAND = /(?:(?<!\$)\{|,)\s*key\s*[,}]/; // `{ key }` or `, key,` in an object, not `${key}` in a template

/** The places where e2e code sets an idempotency key that is not new for each call: a UUID written out, or a key whose value is not randomUUID(). */
export function literalKeyProblems(text) {
  const problems = [];
  text.split('\n').forEach((line, i) => {
    const code = line.replace(/\/\/.*$/, '');
    if (UUID_LITERAL.test(code)) problems.push(`line ${i + 1}: a UUID written out: ${line.trim()}`);
    else if (KEY_PROPERTY.test(code) || KEY_SHORTHAND.test(code)) problems.push(`line ${i + 1}: a key that is not randomUUID(): ${line.trim()}`);
  });
  return problems;
}

test('T-PROOF-003: no file of frontend/e2e sets a literal idempotency key', () => {
  assert.ok(SOURCES.length >= 5, 'the e2e sources were read');
  for (const [name, text] of SOURCES) assert.deepEqual(literalKeyProblems(text), [], `${name} sets a key that is the same for every call`);
});

test('T-PROOF-003: the check fails on a UUID written out, on a constant used as the key and on a shorthand key, and passes on randomUUID()', () => {
  assert.equal(literalKeyProblems("const DRAFT_KEY = '3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f10';").length, 1);
  assert.equal(literalKeyProblems('const draft = { version: 1, key: DRAFT_KEY, quote: null };').length, 1);
  assert.equal(literalKeyProblems("const draft = { version: 1, key: 'abc', quote: null };").length, 1);
  assert.equal(literalKeyProblems('const draft = { version: 1, key, quote: null };').length, 1);
  assert.equal(literalKeyProblems('const draft = { version: 1, key: randomUUID(), quote: null };').length, 0);
  assert.equal(literalKeyProblems("// the old key was '3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f10'").length, 0, 'a comment is not code');
});

test('T-PROOF-003: seedDraft takes a new key from randomUUID() of node:crypto at every call', () => {
  const proof = SOURCES.find(([name]) => name === 'proof.e2e.ts')[1];
  assert.match(proof, /import \{ randomUUID \} from 'node:crypto';/);
  const seed = proof.slice(proof.indexOf('async function seedDraft'), proof.indexOf('// ----', proof.indexOf('async function seedDraft')));
  assert.match(seed, /key: randomUUID\(\)/);
  assert.doesNotMatch(proof, /DRAFT_KEY/, 'the constant is gone');
  const reach = SOURCES.find(([name]) => name === 'sink-reach.ts')[1];
  assert.match(reach, /key: randomUUID\(\)/, 'the draft of the review sink has a new key as well');
  assert.doesNotMatch(reach, /DRAFT_KEY/);
});

test('T-PROOF-003: a key from randomUUID() has the form the validator of kc.draft.v1 accepts, and two calls give two keys', () => {
  const source = readFileSync(join(ROOT, 'frontend/src/app/core/api/booking-request.ts'), 'utf8');
  const pattern = /const KEY_PATTERN = \/(.+)\/;/.exec(source);
  assert.ok(pattern, 'the pattern of the app was found');
  const accepted = new RegExp(pattern[1]);
  const keys = Array.from({ length: 50 }, () => randomUUID());
  for (const key of keys) assert.match(key, accepted);
  assert.equal(new Set(keys).size, keys.length);
});
