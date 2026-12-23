// F-PROOF-13: the UX case study gives, for each decision, the problem, the decision, the rejected alternative, the
// heuristic or guideline by name and the test that proves it, and states that no usability test with real people was done.
// Usage: check-case-study.mjs [docs/UX-CASE-STUDY.md]. The test IDs must appear in a test file of the repository.
import { readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { isMain, report, walk } from './lib.mjs';

const PARTS = ['Problem', 'Decision', 'Rejected', 'Heuristic', 'Test'];
const ID = /T-[A-Z0-9]+-\d{3}/g;
const TEST_DIRS = ['backend/tests', 'frontend/src', 'frontend/e2e', 'scripts'];
const TEST_FILE = /(\.spec\.ts|\.e2e\.ts|\.test\.mjs|\/test_[\w]+\.py)$/;

// All test IDs named in test files: T-BOOK-001 in TypeScript and Node, T_BOOK_001 in Python test names.
export function findTestIds(root) {
  const ids = new Set();
  for (const dir of TEST_DIRS) {
    let files = [];
    try { files = walk(join(root, dir)); } catch { continue; }
    for (const f of files) {
      if (!TEST_FILE.test(f) || !['.ts', '.mjs', '.py'].includes(extname(f))) continue;
      for (const m of readFileSync(f, 'utf8').matchAll(/T[-_][A-Z0-9]+[-_]\d{3}/g)) ids.add(m[0].replaceAll('_', '-'));
    }
  }
  return ids;
}

export function checkCaseStudy(text, testIds) {
  const problems = [];
  if (!/no usability test with real people/i.test(text)) {
    problems.push('the document does not say that no usability test with real people was done');
  }
  const blocks = text.split(/^### /m).slice(1);
  if (blocks.length === 0) problems.push('no decision found (a decision starts with "### ")');
  for (const block of blocks) {
    const title = block.split('\n')[0].trim();
    for (const part of PARTS) {
      if (!new RegExp(`^- ${part}: \\S`, 'm').test(block)) problems.push(`decision "${title}": no ${part} line`);
    }
    const test = block.split('\n').find((l) => l.startsWith('- Test:'));
    if (test) {
      const ids = test.match(ID) ?? [];
      if (ids.length === 0) problems.push(`decision "${title}": no test ID on the Test line`);
      for (const id of ids) if (!testIds.has(id)) problems.push(`decision "${title}": ${id} is in no test file`);
    }
  }
  return problems;
}

if (isMain(import.meta.url)) {
  const root = resolve(import.meta.dirname, '..');
  const file = process.argv[2] ?? join(root, 'docs/UX-CASE-STUDY.md');
  process.exitCode = report('check-case-study', checkCaseStudy(readFileSync(file, 'utf8'), findTestIds(root)));
}
