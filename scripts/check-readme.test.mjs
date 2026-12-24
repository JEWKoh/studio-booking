// NF-DOC-01: the README Status sentence about the Pages site and the optional "Live site:" line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { checkReadme } from './check-readme.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const DOCS = readdirSync(join(ROOT, 'docs')).filter((f) => f.endsWith('.md'));
const README = readFileSync(join(ROOT, 'README.md'), 'utf8');

test('T-DOC-010: the real README passes, links and images included', () => {
  assert.deepEqual(checkReadme(README, DOCS, ROOT), []);
});
test('T-DOC-011: the Status line links the run it claims, with the run id', () => {
  const status = README.split('\n').find((l) => l.startsWith('**Status:**'));
  assert.match(status, /\[run \d+\]\(https:\/\/github\.com\/JEWKoh\/studio-booking\/actions\/runs\/\d+\)/);
  const bare = README.replace(/ \(\[run \d+\]\([^)]*\)\)/, '');
  assert.match(checkReadme(bare, DOCS).join('\n'), /Status line claims a run but has no linked run id/);
});
test('T-DOC-012: the old sentences "did not open that site" and "The author opened" are rejected', () => {
  const text = README.replace('**Status:** ', '**Status:** Its author did not open that site. ');
  assert.match(checkReadme(text, DOCS).join('\n'), /stale phrase/);
  const text2 = README.replace('**Status:** ', '**Status:** The author opened that site on a phone. ');
  assert.match(checkReadme(text2, DOCS).join('\n'), /stale phrase/);
});
test('T-DOC-013: a Live site line must be an https link; the line is optional', () => {
  assert.deepEqual(checkReadme(README.replace(/^Live site:.*\n\n/m, ''), DOCS), []);
  const http = README.replace('Live site: https://', 'Live site: http://');
  assert.match(checkReadme(http, DOCS).join('\n'), /Live site.*https/);
  assert.match(checkReadme(README.replace('Live site: https://', 'Live site: '), DOCS).join('\n'), /Live site.*https/);
});

const problems = (text) => checkReadme(text, DOCS).join('\n');
const without = (heading) => README.replace(new RegExp(`^${heading}\\n[\\s\\S]*?(?=^## |$(?![\\s\\S]))`, 'm'), '');

test('T-DOC-014: a README over 120 lines is rejected', () => {
  assert.match(problems(README + 'x\n'.repeat(121)), /at most 120 allowed/);
});
test('T-DOC-015: every required section must be present', () => {
  for (const h of ['Contents', 'About', 'Features', 'Tech stack', 'Project structure', 'Getting started', 'Tests and proof', 'Known limitations', 'License', 'Author']) {
    assert.match(problems(without(`## ${h}`)), new RegExp(`no section "## ${h}"`), h);
  }
});
test('T-DOC-016: optional sections may be absent: Architecture, What\'s next, Acknowledgements', () => {
  const noArch = without('## Architecture').replace('[Architecture](#architecture) · ', '');
  assert.deepEqual(checkReadme(noArch, DOCS), []);
  const next = README.replace('## License', "## What's next\nNothing planned.\n\n## License").replace('[License](#license)', "[What's next](#whats-next) · [License](#license)");
  assert.deepEqual(checkReadme(next, DOCS), []);
});
test('T-DOC-017: sections out of order are rejected, optional ones included', () => {
  const swapped = README.replace('## About', '## Tmp').replace('## Features', '## About').replace('## Tmp', '## Features');
  assert.match(problems(swapped), /not in this order/);
  const arch = README.match(/^## Architecture\n[\s\S]*?(?=^## )/m)[0];
  const moved = README.replace(arch, '').replace('## License', arch + '## License');
  assert.match(problems(moved), /not in this order/);
});
test('T-DOC-018: the old section names are not accepted', () => {
  assert.match(problems(README.replace('## Known limitations', '## Honest limits')), /no section "## Known limitations"|not in the standard/);
  assert.match(problems(README.replace('## License', '## Licence')), /no section "## License"/);
});
test('T-DOC-019: a broken relative link is rejected', () => {
  assert.match(checkReadme(README.replaceAll('docs/PROOF.md', 'docs/NOPE.md'), DOCS, ROOT).join('\n'), /docs\/NOPE\.md, which does not exist/);
});
test('T-DOC-020: Contents must link every section, once per line, to a real heading', () => {
  assert.match(problems(README.replace('[About](#about) · ', '')), /Contents has no link to "## About"/);
  assert.match(problems(README.replace('(#about)', '(#nowhere)')), /#nowhere, which is not a section/);
});
test('T-DOC-021: a section longer than 12 non-blank lines is rejected, except the tree, commands and diagram sections', () => {
  const long = README.replace('## Features\n', '## Features\n' + '- more\n'.repeat(13));
  assert.match(problems(long), /"## Features" has \d+ lines, at most 12/);
});
test('T-DOC-022: the Author line is "Built by JEWKoh" with the GitHub link', () => {
  assert.match(problems(README.replace('Built by [JEWKoh]', 'Written by [JEWKoh]')), /Author/);
});
test('T-DOC-023: Known limitations must link docs/LIMITATIONS.md and say what was not tested', () => {
  assert.match(problems(README.replace(/\[docs\/LIMITATIONS\.md\]\(docs\/LIMITATIONS\.md\)/, 'the limits')), /no link to docs\/LIMITATIONS\.md/);
  assert.match(problems(README.replace('Not tested:', 'Skipped:')), /does not say what was not tested/);
});
