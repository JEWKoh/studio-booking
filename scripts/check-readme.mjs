// NF-DOC-01: README.md has at most 70 lines, says which build the Pages site is, lists what was not tested, links every
// document in docs/, and names the workflow run of the proof or says "no proof has run yet".
// Usage: check-readme.mjs [README.md]
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isMain, lineCount, report } from './lib.mjs';

export const MAX_LINES = 70;
const RUN_LINK = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+/;

export function checkReadme(text, docFiles) {
  const problems = [];
  if (lineCount(text) > MAX_LINES) problems.push(`README has ${lineCount(text)} lines, at most ${MAX_LINES} allowed`);
  if (!/Pages/.test(text) || !/demo build/i.test(text)) problems.push('README does not say that the Pages site is the demo build');
  if (!/not tested|not run/i.test(text)) problems.push('README has no statement of what was not tested');
  for (const f of docFiles) if (!text.includes(`docs/${f}`)) problems.push(`README has no link to docs/${f}`);
  if (!RUN_LINK.test(text) && !/no proof has run yet/i.test(text)) {
    problems.push('README names no workflow run and does not say "no proof has run yet"');
  }
  return problems;
}

if (isMain(import.meta.url)) {
  const root = resolve(import.meta.dirname, '..');
  const docs = readdirSync(join(root, 'docs')).filter((f) => f.endsWith('.md'));
  process.exitCode = report('check-readme', checkReadme(readFileSync(process.argv[2] ?? join(root, 'README.md'), 'utf8'), docs));
}
