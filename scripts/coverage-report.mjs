// NF-TST-02: line coverage per package against the targets of FRAMEWORK.md section 5.
// Usage: coverage-report.mjs <coverage.json>
// Input: [{ "package": "backend/bookings", "kind": "domain|api|ui", "covered": 90, "total": 100 }]
// The file is written by the Part's test run (the numbers are measured, never typed).
import { readFileSync } from 'node:fs';
import { isMain, report } from './lib.mjs';

export const TARGETS = { domain: 90, api: 80, ui: 70 };

export function coverageReport(rows) {
  const lines = [];
  const problems = [];
  for (const r of rows) {
    const target = TARGETS[r.kind];
    if (target === undefined) { problems.push(`${r.package}: unknown kind "${r.kind}" (domain, api, ui)`); continue; }
    if (!(r.total > 0)) { problems.push(`${r.package}: total lines ${r.total} is not a positive number`); continue; }
    const pct = (100 * r.covered) / r.total;
    lines.push(`${r.package} (${r.kind}): ${pct.toFixed(1)} percent, target ${target}`);
    if (pct < target) problems.push(`${r.package} ${pct.toFixed(1)} percent is below the target ${target} (record a decision before calling the Part done)`);
  }
  return { lines, problems };
}

if (isMain(import.meta.url)) {
  const { lines, problems } = coverageReport(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  for (const l of lines) console.log(l);
  process.exitCode = report('coverage-report', problems);
}
