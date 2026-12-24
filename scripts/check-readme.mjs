// NF-DOC-01: README.md has at most 70 lines, starts with "# studio-booking", has a **Status:** line and the required
// sections in order, says which build the Pages site is, links docs/LIMITATIONS.md from "Honest limits" and states there what was not tested or not run, links every
// document in docs/, names the workflow run of the proof (or says "no proof has run yet" and claims no proof), has no
// stale status phrase, and every relative link and image path resolves to a file.
// Usage: check-readme.mjs [README.md]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { isMain, lineCount, report } from './lib.mjs';

export const MAX_LINES = 70;
const RUN_LINK = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+/;
export const SECTIONS = ['## Proof', '## What it does', '## Built with', '## Quick start', '## Honest limits', '## More', '## Licence'];
// "Honest limits" must say at least one thing that was not tested or not run: "not tested", "not run",
// "has not run", or "no <thing> test". The bare word "untested" is not enough ("Nothing here is untested").
const NOT_TESTED = /\bnot (been )?(tested|run)\b|\bno [a-z ]*test\b/i;
const STALE = [/has not been run end to end/i, /planning stage/i, /not seen in a browser/i, /did not open that site/i];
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
  SECTIONS.forEach((h, i) => at[i] < 0 && problems.push(`README has no section "${h}"`));
  const found = at.filter((i) => i >= 0);
  if (found.some((v, i) => i > 0 && v < found[i - 1])) problems.push(`README sections are not in this order: ${SECTIONS.join(', ')}`);
  if (!sectionBody(lines, '## Honest limits').includes('docs/LIMITATIONS.md')) {
    problems.push('README section "Honest limits" has no link to docs/LIMITATIONS.md');
  }
  if (!NOT_TESTED.test(sectionBody(lines, '## Honest limits'))) {
    problems.push('README section "Honest limits" does not say what was not tested or not run');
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
