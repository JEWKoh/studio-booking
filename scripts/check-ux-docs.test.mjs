// F-PROOF-13 and NF-DOC-01 (features/proof.feature, features/quality.feature): the UX case study and the README are
// checked by scripts. The case study has five parts per decision, states its limit and names tests that exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { checkCaseStudy, findTestIds } from './check-case-study.mjs';
import { checkReadme } from './check-readme.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const GOOD = `# Case study\n\nNo usability test with real people was done.\n\n### One\n\n- Problem: p\n- Decision: d\n- Rejected: r\n- Heuristic: Nielsen, error prevention\n- Test: T-AAA-001\n`;
const IDS = new Set(['T-AAA-001']);

test('T-PROOF-032: a decision with all five parts passes', () => {
  assert.deepEqual(checkCaseStudy(GOOD, IDS), []);
});
test('T-PROOF-032: a decision without one of the five parts fails and names it', () => {
  for (const part of ['Problem', 'Decision', 'Rejected', 'Heuristic', 'Test']) {
    const bad = GOOD.split('\n').filter((l) => !l.startsWith(`- ${part}:`)).join('\n');
    assert.match(checkCaseStudy(bad, IDS).join('\n'), new RegExp(`no ${part} line`));
  }
});
test('T-PROOF-032: a document with no decision fails', () => {
  assert.match(checkCaseStudy('# Case study\n\nNo usability test with real people was done.\n', IDS)[0], /no decision/);
});
test('T-PROOF-033: the missing statement about real people fails', () => {
  assert.match(checkCaseStudy(GOOD.replace('No usability test with real people was done.', 'It is good.'), IDS)[0], /usability test/);
});
test('T-PROOF-034: a test ID that no test file holds fails', () => {
  assert.match(checkCaseStudy(GOOD.replace('T-AAA-001', 'T-ZZZ-999'), IDS).join('\n'), /T-ZZZ-999/);
});
test('T-PROOF-034: a Test line with no ID fails', () => {
  assert.match(checkCaseStudy(GOOD.replace('T-AAA-001', 'it works'), IDS).join('\n'), /no test ID/);
});
test('T-PROOF-034: findTestIds reads both T-BOOK-001 and test_T_BOOK_001 spellings', () => {
  const ids = findTestIds(ROOT);
  assert.ok(ids.has('T-BOOK-023'));
  assert.ok(ids.has('T-SESS-021'));
});
test('T-PROOF-032: the real docs/UX-CASE-STUDY.md passes', () => {
  assert.deepEqual(checkCaseStudy(readFileSync(join(ROOT, 'docs/UX-CASE-STUDY.md'), 'utf8'), findTestIds(ROOT)), []);
});

const DOCS = ['A.md', 'B.md'];
const RUN = 'https://github.com/o/r/actions/runs/123';
const SECTIONS = ['## Contents', '## About', '## Features', '## Tech stack', '## Project structure', '## Getting started', '## Tests and proof', '## Known limitations', '## License', '## Author'];
const anchor = (h) => `[${h.slice(3)}](#${h.slice(3).toLowerCase().replace(/ /g, '-')})`;
// A README with the required sections in order. `tweak` may change the section list or the text before it is joined.
const README = ({ sections = SECTIONS, status = `**Status:** the end-to-end proof ran green, see [run 123](${RUN}).`, extra = '' } = {}) =>
  [
    '# studio-booking',
    '',
    'A booking site for a made-up studio.',
    '',
    status,
    '',
    ...sections.flatMap((h) => [
      h,
      '',
      h === '## Contents'
        ? sections.filter((s) => s !== '## Contents').map(anchor).join(' · ')
        : h === '## Known limitations'
          ? 'The Pages site is the demo build and has limits. Lighthouse has not run. See [docs/LIMITATIONS.md](docs/LIMITATIONS.md).'
          : h === '## Project structure'
            ? '[A](docs/A.md) [B](docs/B.md)'
            : h === '## Author'
              ? 'Built by [JEWKoh](https://github.com/JEWKoh)'
              : 'Text.',
      '',
    ]),
    extra,
  ].join('\n');

function tmpRoot(files) {
  const root = mkdtempSync(join(tmpdir(), 'readme-'));
  for (const f of files) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), 'x');
  }
  return root;
}

test('T-DOC-001: a README with all sections, a run link and every doc passes', () => {
  assert.deepEqual(checkReadme(README(), DOCS), []);
});
test('T-DOC-001: at most 120 lines', () => {
  assert.match(checkReadme(README({ extra: 'x\n'.repeat(120) }), DOCS)[0], /at most 120/);
});
test('T-DOC-002: the Pages build and a link to each doc are required', () => {
  assert.match(checkReadme(README().replace('demo build', 'site'), DOCS).join('\n'), /demo build/);
  assert.match(checkReadme(README().replace('docs/B.md', 'docs/C.md'), DOCS).join('\n'), /docs\/B\.md/);
});
test('T-DOC-004: each required section that is missing is named', () => {
  for (const h of SECTIONS) {
    const text = README({ sections: SECTIONS.filter((s) => s !== h) });
    assert.match(checkReadme(text, DOCS).join('\n'), new RegExp(`no section "${h}"`));
  }
});
test('T-DOC-004: sections in the wrong order fail', () => {
  const swapped = [...SECTIONS];
  [swapped[1], swapped[2]] = [swapped[2], swapped[1]];
  assert.match(checkReadme(README({ sections: swapped }), DOCS).join('\n'), /not in this order/);
});
test('T-DOC-004: the Status line is required', () => {
  assert.match(checkReadme(README({ status: 'It is built.' }), DOCS).join('\n'), /\*\*Status:\*\*/);
});
test('T-DOC-004: the title must be "# studio-booking"', () => {
  assert.match(checkReadme(README().replace('# studio-booking', '# other'), DOCS).join('\n'), /first line/);
});
test('T-DOC-004: Known limitations must link docs/LIMITATIONS.md', () => {
  const text = README().replace('See [docs/LIMITATIONS.md](docs/LIMITATIONS.md).', '');
  assert.match(checkReadme(text, DOCS).join('\n'), /Known limitations.*LIMITATIONS/);
});
test('T-DOC-002: Known limitations must state what was not tested or not run', () => {
  const text = README().replace('Lighthouse has not run. ', '');
  assert.match(checkReadme(text, DOCS).join('\n'), /Known limitations.*not tested or not run/);
  // the statement elsewhere in the README does not count: it must be inside the section
  assert.match(checkReadme(README({ extra: 'Lighthouse has not run.' }).replace('Lighthouse has not run. ', ''), DOCS).join('\n'), /not tested or not run/);
  for (const phrase of ['Not tested: a screen reader.', 'Playwright is not run on Pages.', 'No screen reader test.']) {
    assert.deepEqual(checkReadme(README().replace('Lighthouse has not run.', phrase), DOCS), []);
  }
});
test('T-DOC-002: a claim that everything was tested does not satisfy Known limitations', () => {
  for (const phrase of ['Nothing here is untested.', 'Everything here was tested.', 'All of it has been run.']) {
    assert.match(checkReadme(README().replace('Lighthouse has not run.', phrase), DOCS).join('\n'), /not tested or not run/);
  }
});
test('T-DOC-003: a proof claimed without a run link fails', () => {
  const text = README({ status: '**Status:** the end-to-end proof ran green.' });
  assert.match(checkReadme(text, DOCS).join('\n'), /names no workflow run/);
  assert.match(checkReadme(text.replace('ran green', 'passed'), DOCS).join('\n'), /names no workflow run/);
});
test('T-DOC-003: with no run link the text must say no proof has run yet, and then claims no proof', () => {
  const none = README({ status: '**Status:** built.' });
  assert.match(checkReadme(none, DOCS).join('\n'), /no proof has run yet/);
  const honest = README({ status: '**Status:** built. No proof has run yet.' });
  assert.deepEqual(checkReadme(honest, DOCS), []);
});
test('T-DOC-003: "no proof has run yet" does not excuse a sentence that says the proof ran', () => {
  const text = README({ status: '**Status:** No proof has run yet. The end-to-end proof ran green.' });
  assert.match(checkReadme(text, DOCS).join('\n'), /claims a proof ran/);
});
test('T-DOC-003: "no proof has run yet" next to a run link contradicts it and fails', () => {
  assert.match(checkReadme(README({ extra: 'No proof has run yet.' }), DOCS).join('\n'), /contradict/);
});
test('T-DOC-003: stale status phrases fail', () => {
  for (const p of ['has not been run end to end', 'planning stage', 'not seen in a browser']) {
    assert.match(checkReadme(README({ extra: p }), DOCS).join('\n'), /stale/);
  }
});
test('T-DOC-005: a relative link or image that does not resolve fails and is named', () => {
  const root = tmpRoot(['docs/A.md', 'docs/B.md', 'docs/LIMITATIONS.md']);
  const ok = README({ extra: '[a](docs/A.md#top) ![i](docs/A.md) [web](https://x.y/z) [here](#proof)' });
  assert.deepEqual(checkReadme(ok, DOCS, root), []);
  assert.match(checkReadme(README({ extra: '[gone](docs/GONE.md)' }), DOCS, root).join('\n'), /docs\/GONE\.md/);
  assert.match(checkReadme(README({ extra: '![gone](docs/proof/none.png)' }), DOCS, root).join('\n'), /docs\/proof\/none\.png/);
});
test('T-DOC-001: the real README passes against the real docs folder', () => {
  const docs = readdirSync(join(ROOT, 'docs')).filter((f) => f.endsWith('.md'));
  assert.deepEqual(checkReadme(readFileSync(join(ROOT, 'README.md'), 'utf8'), docs, ROOT), []);
});
