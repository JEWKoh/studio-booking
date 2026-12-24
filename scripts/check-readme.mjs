// NF-DOC-01: README.md has at most 120 lines, starts with "# studio-booking", has a **Status:** line and the required
// sections of the 15-section standard in order (optional ones, when present, in order too), says which build the Pages site is,
// links docs/LIMITATIONS.md from "Known limitations" and states there what was not tested or not run, links every
// document in docs/, names the workflow run of the proof (or says "no proof has run yet" and claims no proof), has no
// stale status phrase, and every relative link and image path resolves to a file.
// Usage: check-readme.mjs [README.md]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { isMain, lineCount, report } from './lib.mjs';

export const MAX_LINES = 120;
// Longest section in non-blank lines. Architecture (a diagram), Project structure (a tree) and Getting started (commands and a table) may be longer.
export const MAX_SECTION_LINES = 12;
export const LONG_SECTION_LINES = 24;
const LONG_SECTIONS = ['## Architecture', '## Project structure', '## Getting started'];
const RUN_LINK = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+/;
// The standard, in order. `required` sections must be present; the others may be absent but, when present, keep this order.
export const STANDARD = [
  ['## Contents', true],
  ['## About', true],
  ['## Features', true],
  ['## Tech stack', true],
  ['## Architecture', false],
  ['## Project structure', true],
  ['## Getting started', true],
  ['## Tests and proof', true],
  ['## Security', false],
  ['## Known limitations', true],
  ["## What's next", false],
  ['## License', true],
  ['## Acknowledgements', false],
  ['## Author', true],
];
export const SECTIONS = STANDARD.map(([h]) => h);
// "Honest limits" must say at least one thing that was not tested or not run: "not tested", "not run",
// "has not run", or "no <thing> test". The bare word "untested" is not enough ("Nothing here is untested").
const NOT_TESTED = /\bnot (been )?(tested|run)\b|\bno [a-z ]*test\b/i;
const STALE = [/has not been run end to end/i, /planning stage/i, /not seen in a browser/i, /did not open that site/i, /The author opened/i];
// A Status line that says something ran, passed or is green needs a linked run: [run <id>](https://github.com/.../actions/runs/<id>).
const STATUS_CLAIM = /\b(ran|passed|green)\b|\brun \d+/i;
const STATUS_RUN = /\[run \d+\]\(https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+\)/;
// "the proof ran", "the end-to-end proof passed", "ran green": a claim that needs a run link.
const CLAIMS_PROOF = /(proof|end-to-end)[^.\n]*\b(ran|passed|green)\b/i;

function sectionBody(lines, heading) {
  const start = lines.indexOf(heading);
  if (start < 0) return '';
  const end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n');
}

function brokenLinks(text, baseDir) {
  const broken = [];
  for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = m[1].split('#')[0];
    if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
    if (!existsSync(resolve(baseDir, decodeURIComponent(target)))) broken.push(target);
  }
  return [...new Set(broken)];
}

// baseDir is the folder of the README; when given, every relative link and image path must exist there.
export function checkReadme(text, docFiles, baseDir) {
  const problems = [];
  const lines = text.split('\n').map((l) => l.trimEnd());
  if (lineCount(text) > MAX_LINES) problems.push(`README has ${lineCount(text)} lines, at most ${MAX_LINES} allowed`);
  if (lines[0] !== '# studio-booking') problems.push('README first line is not "# studio-booking"');
  if (!lines.some((l) => l.startsWith('**Status:**'))) problems.push('README has no **Status:** line');
  if (!/Pages/.test(text) || !/demo build/i.test(text)) problems.push('README does not say that the Pages site is the demo build');
  const at = SECTIONS.map((h) => lines.indexOf(h));
  STANDARD.forEach(([h, required], i) => required && at[i] < 0 && problems.push(`README has no section "${h}"`));
  // Security is required when the repository has a security document.
  if (docFiles.includes('SECURITY.md') && at[SECTIONS.indexOf('## Security')] < 0) problems.push('README has no section "## Security"');
  const found = at.filter((i) => i >= 0);
  if (found.some((v, i) => i > 0 && v < found[i - 1])) problems.push(`README sections are not in this order: ${SECTIONS.join(', ')}`);
  const unknown = lines.filter((l) => /^## /.test(l) && !SECTIONS.includes(l));
  for (const h of unknown) problems.push(`README has a section "${h}" that is not in the standard`);
  const statusLine = lines.find((l) => l.startsWith('**Status:**')) ?? '';
  if (STATUS_CLAIM.test(statusLine) && !STATUS_RUN.test(statusLine)) {
    problems.push('README Status line claims a run but has no linked run id ([run <id>](url))');
  }
  const contents = sectionBody(lines, '## Contents');
  const slug = (h) => h.replace(/^## /, '').toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');
  const anchors = [...contents.matchAll(/\]\(#([^)\s]+)\)/g)].map((m) => m[1]);
  for (const a of anchors) if (!lines.some((l) => /^## /.test(l) && slug(l) === a)) problems.push(`README Contents links #${a}, which is not a section`);
  for (const h of lines.filter((l) => /^## /.test(l) && l !== '## Contents')) {
    if (!anchors.includes(slug(h))) problems.push(`README Contents has no link to "${h}"`);
  }
  if (contents.trim() && contents.trim().split('\n').length !== 1) problems.push('README Contents is not one line');
  for (const h of SECTIONS) {
    const n = sectionBody(lines, h).split('\n').filter((l) => l.trim()).length;
    const max = LONG_SECTIONS.includes(h) ? LONG_SECTION_LINES : MAX_SECTION_LINES;
    if (n > max) problems.push(`README section "${h}" has ${n} lines, at most ${max} allowed`);
  }
  if (!sectionBody(lines, '## Known limitations').includes('docs/LIMITATIONS.md')) {
    problems.push('README section "Known limitations" has no link to docs/LIMITATIONS.md');
  }
  if (!NOT_TESTED.test(sectionBody(lines, '## Known limitations'))) {
    problems.push('README section "Known limitations" does not say what was not tested or not run');
  }
  if (docFiles.includes('SECURITY.md') && !sectionBody(lines, '## Security').includes('docs/SECURITY.md')) {
    problems.push('README section "Security" has no link to docs/SECURITY.md');
  }
  if (!/^Built by \[JEWKoh\]\(https:\/\/github\.com\/JEWKoh\)\.?$/m.test(sectionBody(lines, '## Author'))) {
    problems.push('README section "Author" is not "Built by JEWKoh" with the link https://github.com/JEWKoh');
  }
  for (const f of docFiles) if (!text.includes(`docs/${f}`)) problems.push(`README has no link to docs/${f}`);
  const hasRun = RUN_LINK.test(text);
  const saysNone = /no proof has run yet/i.test(text);
  if (!hasRun && !saysNone) problems.push('README names no workflow run and does not say "no proof has run yet"');
  if (hasRun && saysNone) problems.push('README links a workflow run and also says "no proof has run yet", which contradict each other');
  if (!hasRun && saysNone && CLAIMS_PROOF.test(text.replace(/no proof has run yet/gi, ''))) {
    problems.push('README claims a proof ran but has no workflow run link');
  }
  for (const re of STALE) if (re.test(text)) problems.push(`README has a stale phrase: ${re.source}`);
  // A "Live site:" line is optional; when present it must be an https link.
  for (const l of lines.filter((x) => /^Live site:/i.test(x))) {
    if (!/^Live site: https:\/\/[^\s)]+/i.test(l)) problems.push('README "Live site:" line is not an https link');
  }
  if (baseDir) for (const t of brokenLinks(text, baseDir)) problems.push(`README links ${t}, which does not exist`);
  return [...new Set(problems)];
}

if (isMain(import.meta.url)) {
  const root = resolve(import.meta.dirname, '..');
  const docs = readdirSync(join(root, 'docs')).filter((f) => f.endsWith('.md'));
  const file = resolve(process.argv[2] ?? join(root, 'README.md'));
  process.exitCode = report('check-readme', checkReadme(readFileSync(file, 'utf8'), docs, dirname(file)));
}
