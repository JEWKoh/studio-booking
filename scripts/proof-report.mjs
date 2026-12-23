// NF-SEO-07: checks of the entries of proof-report.json. No score is ever written without the run that produced it
// (docs/SEO.md section 11). The rest of the report schema is added with the report itself (batch 8.3).
// Usage: proof-report.mjs <proof-report.json>   (checks the Lighthouse entry)
import { existsSync, readFileSync } from 'node:fs';
import { isMain, report } from './lib.mjs';

/** Problems of a Lighthouse entry: either a run (with its run id) or "not run" with a reason, and no score without a run. */
export function validateLighthouse(entry) {
  if (entry === null || typeof entry !== 'object') return ['lighthouse entry is missing: write status "not run" with a reason, or the run'];
  const problems = [];
  const hasScores = entry.scores !== undefined && entry.scores !== null;
  if (entry.status === 'run') {
    if (typeof entry.run_id !== 'string' || entry.run_id.trim() === '') problems.push('lighthouse status "run" has no run id');
    if (!hasScores) problems.push('lighthouse status "run" has no scores');
  } else if (entry.status === 'not run') {
    if (typeof entry.reason !== 'string' || entry.reason.trim() === '') problems.push('lighthouse status "not run" has no reason');
    if (hasScores) problems.push('lighthouse status "not run" has scores');
  } else {
    problems.push('lighthouse status must be "run" or "not run"');
  }
  return problems;
}

if (isMain(import.meta.url)) {
  const file = process.argv[2];
  if (!file || !existsSync(file)) {
    process.exitCode = report('proof-report', [`${file ?? '(no file)'} does not exist`]);
  } else {
    process.exitCode = report('proof-report', validateLighthouse(JSON.parse(readFileSync(file, 'utf8')).lighthouse));
  }
}
