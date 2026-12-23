// NF-A11Y-07 R1: docs/ACCESSIBILITY.md has a row for every WCAG 2.2 level A and AA success criterion (55 rows), each with
// a test ID or the reason it has none, and the public statement. Line based, no Markdown library.
// Usage: check-a11y-doc.mjs [docs/ACCESSIBILITY.md]
import { readFileSync } from 'node:fs';
import { isMain, report } from './lib.mjs';

// The success criteria of WCAG 2.2 at level A and AA, read from the W3C text (S-13, DECISIONS.md). 4.1.1 Parsing was
// removed in 2.2 and is not listed.
export const WCAG_CRITERIA = [
  { sc: '1.1.1', name: 'Non-text Content', level: 'A' },
  { sc: '1.2.1', name: 'Audio-only and Video-only (Prerecorded)', level: 'A' },
  { sc: '1.2.2', name: 'Captions (Prerecorded)', level: 'A' },
  { sc: '1.2.3', name: 'Audio Description or Media Alternative (Prerecorded)', level: 'A' },
  { sc: '1.2.4', name: 'Captions (Live)', level: 'AA' },
  { sc: '1.2.5', name: 'Audio Description (Prerecorded)', level: 'AA' },
  { sc: '1.3.1', name: 'Info and Relationships', level: 'A' },
  { sc: '1.3.2', name: 'Meaningful Sequence', level: 'A' },
  { sc: '1.3.3', name: 'Sensory Characteristics', level: 'A' },
  { sc: '1.3.4', name: 'Orientation', level: 'AA' },
  { sc: '1.3.5', name: 'Identify Input Purpose', level: 'AA' },
  { sc: '1.4.1', name: 'Use of Color', level: 'A' },
  { sc: '1.4.2', name: 'Audio Control', level: 'A' },
  { sc: '1.4.3', name: 'Contrast (Minimum)', level: 'AA' },
  { sc: '1.4.4', name: 'Resize Text', level: 'AA' },
  { sc: '1.4.5', name: 'Images of Text', level: 'AA' },
  { sc: '1.4.10', name: 'Reflow', level: 'AA' },
  { sc: '1.4.11', name: 'Non-text Contrast', level: 'AA' },
  { sc: '1.4.12', name: 'Text Spacing', level: 'AA' },
  { sc: '1.4.13', name: 'Content on Hover or Focus', level: 'AA' },
  { sc: '2.1.1', name: 'Keyboard', level: 'A' },
  { sc: '2.1.2', name: 'No Keyboard Trap', level: 'A' },
  { sc: '2.1.4', name: 'Character Key Shortcuts', level: 'A' },
  { sc: '2.2.1', name: 'Timing Adjustable', level: 'A' },
  { sc: '2.2.2', name: 'Pause, Stop, Hide', level: 'A' },
  { sc: '2.3.1', name: 'Three Flashes or Below Threshold', level: 'A' },
  { sc: '2.4.1', name: 'Bypass Blocks', level: 'A' },
  { sc: '2.4.2', name: 'Page Titled', level: 'A' },
  { sc: '2.4.3', name: 'Focus Order', level: 'A' },
  { sc: '2.4.4', name: 'Link Purpose (In Context)', level: 'A' },
  { sc: '2.4.5', name: 'Multiple Ways', level: 'AA' },
  { sc: '2.4.6', name: 'Headings and Labels', level: 'AA' },
  { sc: '2.4.7', name: 'Focus Visible', level: 'AA' },
  { sc: '2.4.11', name: 'Focus Not Obscured (Minimum)', level: 'AA' },
  { sc: '2.5.1', name: 'Pointer Gestures', level: 'A' },
  { sc: '2.5.2', name: 'Pointer Cancellation', level: 'A' },
  { sc: '2.5.3', name: 'Label in Name', level: 'A' },
  { sc: '2.5.4', name: 'Motion Actuation', level: 'A' },
  { sc: '2.5.7', name: 'Dragging Movements', level: 'AA' },
  { sc: '2.5.8', name: 'Target Size (Minimum)', level: 'AA' },
  { sc: '3.1.1', name: 'Language of Page', level: 'A' },
  { sc: '3.1.2', name: 'Language of Parts', level: 'AA' },
  { sc: '3.2.1', name: 'On Focus', level: 'A' },
  { sc: '3.2.2', name: 'On Input', level: 'A' },
  { sc: '3.2.3', name: 'Consistent Navigation', level: 'AA' },
  { sc: '3.2.4', name: 'Consistent Identification', level: 'AA' },
  { sc: '3.2.6', name: 'Consistent Help', level: 'A' },
  { sc: '3.3.1', name: 'Error Identification', level: 'A' },
  { sc: '3.3.2', name: 'Labels or Instructions', level: 'A' },
  { sc: '3.3.3', name: 'Error Suggestion', level: 'AA' },
  { sc: '3.3.4', name: 'Error Prevention (Legal, Financial, Data)', level: 'AA' },
  { sc: '3.3.7', name: 'Redundant Entry', level: 'A' },
  { sc: '3.3.8', name: 'Accessible Authentication (Minimum)', level: 'AA' },
  { sc: '4.1.2', name: 'Name, Role, Value', level: 'A' },
  { sc: '4.1.3', name: 'Status Messages', level: 'AA' },
];
export const NEW_IN_22 = ['2.4.11', '2.5.7', '2.5.8', '3.2.6', '3.3.7', '3.3.8'];

const ROW = /^\|\s*(\d\.\d+\.\d+)\s*\|(.*)\|\s*$/;
const TEST_ID = /\bT-[A-Z0-9]+-\d{3}\b/;

/** The rows of the criteria table as { sc, name, level, applies, where, test }. */
export function parseRows(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (!ROW.test(line)) continue;
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.length < 6) continue;
    const [sc, name, level, applies, where, ...test] = cells;
    rows.push({ sc, name, level, applies, where, test: test.join('|') });
  }
  return rows;
}

function section(text, title) {
  const start = text.search(new RegExp(`^##\\s+(?:\\d+\\.\\s+)?${title}`, 'im'));
  if (start === -1) return null;
  const rest = text.slice(start + 2);
  const next = rest.search(/^##\s/m);
  return next === -1 ? rest : rest.slice(0, next);
}

const bullets = (text, after, until) => {
  const from = text.search(after);
  if (from === -1) return [];
  const tail = text.slice(from);
  const stop = until ? tail.slice(1).search(until) : -1;
  return (stop === -1 ? tail : tail.slice(0, stop + 1)).split('\n').filter((l) => /^\s*[-*]\s+\S/.test(l));
};

export function checkAccessibilityDoc(text) {
  const problems = [];
  const rows = parseRows(text);
  const known = new Map(WCAG_CRITERIA.map((c) => [c.sc, c]));
  const seen = new Set();
  for (const r of rows) {
    const criterion = known.get(r.sc);
    if (!criterion) {
      problems.push(`rule unknown-criterion: ${r.sc} is not a WCAG 2.2 level A or AA criterion`);
      continue;
    }
    if (seen.has(r.sc)) {
      problems.push(`rule duplicate-row: ${r.sc} is listed twice`);
      continue;
    }
    seen.add(r.sc);
    if (r.level !== criterion.level) problems.push(`rule level: ${r.sc} is level ${criterion.level}, the row says ${r.level}`);
    if (NEW_IN_22.includes(r.sc) && !/\(new in 2\.2\)/.test(r.name)) problems.push(`rule new-in-2.2: ${r.sc} must say "(new in 2.2)" in its name`);
    if (r.applies !== 'yes' && r.applies !== 'not applicable') {
      problems.push(`rule applies: ${r.sc} Applies must be "yes" or "not applicable", not "${r.applies}"`);
    } else if (r.applies === 'not applicable') {
      if (r.where === '') problems.push(`rule reason: ${r.sc} is not applicable and gives no reason`);
    } else if (!TEST_ID.test(r.test)) {
      const none = /^none automated;\s*\S+/i.test(r.test);
      problems.push(...(none ? [] : [/^none automated/i.test(r.test) ? `rule reason: ${r.sc} says "none automated" without a reason after the semicolon` : `rule test: ${r.sc} names no test ID and no review`]));
    }
  }
  for (const c of WCAG_CRITERIA) if (!seen.has(c.sc)) problems.push(`rule missing-criterion: ${c.sc} ${c.name} has no row`);

  const statement = section(text, 'Public statement');
  if (statement === null) {
    problems.push('rule statement: the document has no "Public statement" section');
  } else {
    if (!/No conformance claim/i.test(statement)) problems.push('rule statement: the public statement does not say "No conformance claim"');
    if (bullets(statement, /Automated checks/i, /Not tested/i).length !== 4) problems.push('rule statement: the public statement must list four automated checks');
    if (bullets(statement, /Not tested/i).length !== 2) problems.push('rule statement: the public statement must list two things that are not tested');
  }
  return problems;
}

if (isMain(import.meta.url)) {
  process.exitCode = report('check-a11y-doc', checkAccessibilityDoc(readFileSync(process.argv[2] ?? 'docs/ACCESSIBILITY.md', 'utf8')));
}
