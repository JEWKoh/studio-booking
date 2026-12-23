import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NEW_IN_22, WCAG_CRITERIA, checkAccessibilityDoc, parseRows } from './check-a11y-doc.mjs';

// A document built from the criteria list, with every row valid. Tests change one thing at a time.
const header = '| SC | Name | Level | Applies | Where it is met, or why not | Test |\n|---|---|---|---|---|---|\n';
const row = (c, o = {}) =>
  `| ${c.sc} | ${o.name ?? c.name}${NEW_IN_22.includes(c.sc) && !o.name ? ' (new in 2.2)' : ''} | ${o.level ?? c.level} | ${o.applies ?? 'yes'} | ${o.where ?? 'Met in the layout.'} | ${o.test ?? 'NF-A11Y-01 (T-A11Y-001..T-A11Y-002)'} |`;
const statement = '## 6. Public statement\n\nNo conformance claim is made.\n\nAutomated checks:\n\n- axe\n- keyboard\n- forced colours\n- contrast\n\nNot tested:\n\n- screen reader\n- disabled users\n';
const doc = (change = () => undefined, extra = statement) => {
  const rows = WCAG_CRITERIA.map((c) => ({ c, o: {} }));
  change(rows);
  return `# Accessibility\n\n${header}${rows.filter((r) => r.c).map((r) => row(r.c, r.o)).join('\n')}\n\n${extra}`;
};

test('T-A11Y-011: the criteria list has 55 rows, 31 at level A and 24 at level AA, and the six new ones', () => {
  assert.equal(WCAG_CRITERIA.length, 55);
  assert.equal(WCAG_CRITERIA.filter((c) => c.level === 'A').length, 31);
  assert.equal(WCAG_CRITERIA.filter((c) => c.level === 'AA').length, 24);
  assert.deepEqual([...NEW_IN_22].sort(), ['2.4.11', '2.5.7', '2.5.8', '3.2.6', '3.3.7', '3.3.8']);
  assert.ok(!WCAG_CRITERIA.some((c) => c.sc === '4.1.1'), '4.1.1 was removed in 2.2');
});
test('T-A11Y-011: parseRows reads the table rows and ignores the other lines', () => {
  const rows = parseRows(doc());
  assert.equal(rows.length, 55);
  assert.deepEqual(rows[0], { sc: '1.1.1', name: 'Non-text Content', level: 'A', applies: 'yes', where: 'Met in the layout.', test: 'NF-A11Y-01 (T-A11Y-001..T-A11Y-002)' });
});
test('T-A11Y-011: a complete document has no problem', () => {
  assert.deepEqual(checkAccessibilityDoc(doc()), []);
});
test('T-A11Y-011: a missing criterion is named', () => {
  const problems = checkAccessibilityDoc(doc((rows) => rows.splice(rows.findIndex((r) => r.c.sc === '2.4.11'), 1)));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /2\.4\.11/);
  assert.match(problems[0], /no row/);
});
test('T-A11Y-011: a duplicate row, an unknown criterion and a wrong level fail', () => {
  assert.match(checkAccessibilityDoc(doc((rows) => rows.push({ c: WCAG_CRITERIA[0], o: {} }))).join('\n'), /1\.1\.1.*twice/);
  assert.match(checkAccessibilityDoc(doc((rows) => rows.push({ c: { sc: '4.1.1', name: 'Parsing', level: 'A' }, o: {} }))).join('\n'), /4\.1\.1.*not a WCAG 2\.2/);
  assert.match(checkAccessibilityDoc(doc((rows) => (rows[0].o.level = 'AA'))).join('\n'), /1\.1\.1.*level/);
});
test('T-A11Y-011: each of the six new criteria says it is new in 2.2', () => {
  const problems = checkAccessibilityDoc(doc((rows) => (rows.find((r) => r.c.sc === '3.3.8').o.name = 'Accessible Authentication (Minimum)')));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /3\.3\.8.*new in 2\.2/);
});
test('T-A11Y-012: a row with a test ID passes', () => {
  assert.deepEqual(checkAccessibilityDoc(doc((rows) => (rows[3].o.test = 'F-PROOF-02 (T-PROOF-003..T-PROOF-005)'))), []);
});
test('T-A11Y-012: a row without a test ID or a reason fails', () => {
  const problems = checkAccessibilityDoc(doc((rows) => (rows[3].o.test = 'later')));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /1\.2\.3.*test ID/);
});
test('T-A11Y-012: not applicable needs a reason in the where cell', () => {
  assert.deepEqual(checkAccessibilityDoc(doc((rows) => Object.assign(rows[1].o, { applies: 'not applicable', where: 'The app has no audio or video.', test: 'none needed' }))), []);
  const bad = checkAccessibilityDoc(doc((rows) => Object.assign(rows[1].o, { applies: 'not applicable', where: '', test: 'none needed' })));
  assert.match(bad.join('\n'), /1\.2\.1.*reason/);
});
test('T-A11Y-012: "none automated" needs a reason after the semicolon', () => {
  assert.deepEqual(checkAccessibilityDoc(doc((rows) => (rows[2].o.test = 'none automated; read in the junior review'))), []);
  assert.match(checkAccessibilityDoc(doc((rows) => (rows[2].o.test = 'none automated'))).join('\n'), /1\.2\.2.*reason/);
});
test('T-A11Y-012: the Applies cell must be yes or not applicable', () => {
  assert.match(checkAccessibilityDoc(doc((rows) => (rows[0].o.applies = 'maybe'))).join('\n'), /1\.1\.1.*Applies/);
});
test('T-A11Y-011: the public statement needs the no-claim line, four automated checks and two untested items', () => {
  assert.match(checkAccessibilityDoc(doc(() => undefined, '')).join('\n'), /public statement/i);
  assert.match(checkAccessibilityDoc(doc(() => undefined, statement.replace('No conformance claim is made.', ''))).join('\n'), /conformance claim/);
  assert.match(checkAccessibilityDoc(doc(() => undefined, statement.replace('- contrast\n', ''))).join('\n'), /four automated checks/);
  assert.match(checkAccessibilityDoc(doc(() => undefined, statement.replace('- disabled users\n', ''))).join('\n'), /two things/);
});
test('T-A11Y-012: docs/ACCESSIBILITY.md passes', () => {
  assert.deepEqual(checkAccessibilityDoc(readFileSync('docs/ACCESSIBILITY.md', 'utf8')), []);
});
