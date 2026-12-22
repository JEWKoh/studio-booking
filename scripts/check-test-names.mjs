// NF-TST-01 R3: every test name carries a T-ID (SPEC.md section 7).
//   backend pytest:      def test_T_CAT_004_name(...)
//   frontend and scripts: it("T-SRCH-004: ...") / test('T-CI-003: ...') / test(`T-CI-016: ...`)
// Usage: check-test-names.mjs [--backend <dir>] [--frontend <dir>] [--scripts <dir>]
import { existsSync, readFileSync } from 'node:fs';
import { isMain, report, walk } from './lib.mjs';

const PY_DEF = /^\s*(?:async\s+)?def\s+(test\w*)\s*\(/;
const PY_OK = /^test_T_[A-Z0-9]+_\d{3}_/;
const JS_CALL = /^\s*(?:it|test)(?:\.(?:only|skip|todo|each\([^)]*\)))?\s*\(\s*(['"`])(.*?)\1/;
const JS_OK = /^T-[A-Z0-9]+-\d{3}:/;

export function checkPython(text) {
  const bad = [];
  text.split('\n').forEach((l, i) => {
    const m = PY_DEF.exec(l);
    if (m && !PY_OK.test(m[1])) bad.push({ line: i + 1, name: m[1] });
  });
  return bad;
}

export function checkJs(text) {
  const bad = [];
  text.split('\n').forEach((l, i) => {
    const m = JS_CALL.exec(l);
    if (m && !JS_OK.test(m[2])) bad.push({ line: i + 1, name: m[2] });
  });
  return bad;
}

export function checkTree({ backend, frontend, scripts }) {
  const problems = [];
  const scan = (dir, files, fn, label) => {
    if (!dir) return;
    if (!existsSync(dir)) { problems.push(`${label} directory ${dir} does not exist`); return; }
    for (const f of walk(dir).filter(files)) for (const b of fn(readFileSync(f, 'utf8'))) problems.push(`${f}:${b.line} test "${b.name}" has no T-ID`);
  };
  scan(backend, (f) => /(?:^|\/)test[^/]*\.py$|(?:^|\/)tests\/.*\.py$/.test(f), checkPython, 'backend');
  scan(frontend, (f) => /\.spec\.ts$/.test(f), checkJs, 'frontend');
  scan(scripts, (f) => /\.test\.mjs$/.test(f), checkJs, 'scripts');
  return problems;
}

if (isMain(import.meta.url)) {
  const a = process.argv.slice(2);
  const opt = (n) => (a.includes(n) ? a[a.indexOf(n) + 1] : undefined);
  process.exitCode = report('check-test-names', checkTree({ backend: opt('--backend'), frontend: opt('--frontend'), scripts: opt('--scripts') }));
}
