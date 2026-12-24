// NF-SEO-07, F-PROOF-10: the proof report of e2e.yml. No score is ever written without the run that produced it (docs/SEO.md
// section 11), and a step that did not run says "not run" with a reason, never an expected result.
// Usage: proof-report.mjs <proof-report.json>                                  (checks the Lighthouse entry)
//        proof-report.mjs finalize <proof dir> --step start=<outcome> --step flows=<outcome> --step restart=<outcome>
//        (the outcomes are those of the GitHub step: success, failure, cancelled, skipped; it writes the steps into the report
//        the Playwright run began, checks the report and the artifact folder, and exits 1 on any problem)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain, report, walk } from './lib.mjs';
import { isMode } from '../frontend/e2e/proof-lib.mjs';

/** The steps of e2e.yml that the report states, each with the file that shows what it measured. */
export const STEPS = [
  { key: 'start', name: 'Real server started by scripts/run-local.sh and its health address answered', evidence: 'health.json' },
  { key: 'flows', name: 'Playwright flows and axe at 320, 768 and 1280 px in both themes', evidence: 'screenshots/' },
  { key: 'restart', name: 'Booking made before a server restart was found after it', evidence: 'survival.json' },
];
const RESULTS = ['passed', 'failed', 'not run'];
const LIGHTHOUSE_REASON = 'Lighthouse needs a package that DECISIONS.md does not record (D-72), so it was not run';

/** The result of a GitHub step outcome. Only a success is "passed"; a step that never started is "not run". */
export function resultOf(outcome) {
  if (outcome === 'success') return 'passed';
  if (outcome === 'failure' || outcome === 'cancelled') return 'failed';
  return 'not run';
}

/** What a passed step showed, from the data the run measured. Nothing is written when nothing was measured (F-PROOF-10 R1). */
function observedOf(key, result, base) {
  if (key !== 'flows' || result !== 'passed') return undefined;
  const n = Array.isArray(base.layout_shift) ? base.layout_shift.length : 0;
  return n > 0 ? `${n} layout-shift measurements recorded, see layout_shift in this report` : undefined;
}

/** The report with its steps. `base` keeps what the Playwright run measured; `outcomes` is { key: GitHub outcome }. */
export function buildReport(base, outcomes) {
  const steps = STEPS.map(({ key, name, evidence }) => {
    const result = resultOf(outcomes[key] ?? '');
    if (result === 'not run') return { key, name, result, reason: `the step did not run (outcome: ${outcomes[key] || 'none'})` };
    const observed = observedOf(key, result, base);
    return { key, name, result, evidence, ...(observed ? { observed } : {}) };
  });
  return { ...base, steps, lighthouse: base.lighthouse ?? { status: 'not run', reason: LIGHTHOUSE_REASON } };
}

/** Problems of a whole report. With `dir`, the evidence file of every passed step must exist there. */
export function validateReport(data, { dir } = {}) {
  const problems = [];
  const steps = Array.isArray(data.steps) ? data.steps : [];
  for (const { key } of STEPS) if (!steps.some((s) => s.key === key)) problems.push(`step ${key} is missing`);
  for (const s of steps) {
    const label = s.key ?? s.name ?? '(unnamed step)';
    if (typeof s.name !== 'string' || s.name.trim() === '') problems.push(`step ${label} has no name`);
    if (!RESULTS.includes(s.result)) problems.push(`step ${label} has a result that is not one of ${RESULTS.join(', ')}`);
    else if (s.result === 'not run') {
      if (typeof s.reason !== 'string' || s.reason.trim() === '') problems.push(`step ${label} is "not run" with no reason`);
      if (s.evidence !== undefined) problems.push(`step ${label} is "not run" and names evidence`);
    } else if (typeof s.evidence !== 'string' || s.evidence === '') {
      problems.push(`step ${label} has no evidence file`);
    } else if (dir !== undefined && s.result === 'passed' && !existsSync(join(dir, s.evidence))) {
      problems.push(`step ${label} is passed but ${s.evidence} does not exist`);
    }
  }
  for (const s of steps) if (s.observed !== undefined && (typeof s.observed !== 'string' || s.observed.trim() === '')) problems.push(`step ${s.key} has an observed field that is not a text`);
  problems.push(...validateLighthouse(data.lighthouse));
  for (const section of ['layout_shift', 'layout_shift_classes']) {
    for (const entry of data[section] ?? []) if (entry.measured !== true) problems.push(`${section} has an entry that is not marked measured`);
  }
  problems.push(...validateRequests(data.requests), ...validateCorpus(data.corpus), ...validateSeats(data.seats));
  return problems;
}

const isCount = (n) => Number.isInteger(n) && n >= 0;

/** Problems of the `requests` section the Playwright run wrote (recordRequests): counts per scope and per test, all measured. Absent is fine. */
export function validateRequests(requests) {
  if (requests === undefined) return [];
  if (requests === null || typeof requests !== 'object') return ['requests is not an object'];
  const problems = [];
  const counts = (label, entry) => {
    for (const [scope, n] of Object.entries(entry?.per_scope ?? {})) if (!isCount(n)) problems.push(`${label} per_scope ${scope} is not a count`);
    if (entry?.per_scope === null || typeof entry?.per_scope !== 'object') problems.push(`${label} has no per_scope`);
    if (!isCount(entry?.rate_limited)) problems.push(`${label} rate_limited is not a count`);
  };
  if (requests.measured !== true) problems.push('requests is not marked measured');
  counts('requests', requests);
  const perTest = requests.per_test;
  if (perTest === null || typeof perTest !== 'object') problems.push('requests has no per_test');
  else {
    for (const [id, entry] of Object.entries(perTest)) {
      counts(`requests ${id}`, entry);
      if (typeof entry?.duration_ms !== 'number' || !Number.isFinite(entry.duration_ms) || entry.duration_ms < 0) problems.push(`requests ${id} has no duration_ms`);
    }
  }
  return problems;
}

/** Problems of the `seats` section the run wrote (recordSeats, K-8.11.1): the free seats before and after, counts, measured. Absent, or only one of the two, is fine. */
export function validateSeats(seats) {
  if (seats === undefined) return [];
  if (seats === null || typeof seats !== 'object') return ['seats is not an object'];
  const problems = [];
  if (seats.measured !== true) problems.push('seats is not marked measured');
  for (const which of ['before', 'after']) {
    if (seats[which] === undefined) continue;
    for (const key of ['sessions', 'free', 'free_wheel', 'free_other']) if (!isCount(seats[which]?.[key])) problems.push(`seats ${which}: ${key} is not a count`);
  }
  return problems;
}

/** Problems of the `corpus` section T-SEC-051 wrote (recordCorpus): every result is a known result, and a failed result is a problem. Absent is fine. */
export function validateCorpus(corpus) {
  if (corpus === undefined) return [];
  if (corpus === null || typeof corpus !== 'object') return ['corpus is not an object'];
  const problems = [];
  if (corpus.measured !== true) problems.push('corpus is not marked measured');
  if (corpus.sinks === null || typeof corpus.sinks !== 'object') return [...problems, 'corpus has no sinks'];
  for (const [sink, entries] of Object.entries(corpus.sinks)) {
    for (const [entry, result] of Object.entries(entries ?? {})) {
      if (typeof result !== 'string' || !/^(shown as text|checked|failed)/.test(result)) problems.push(`corpus ${sink} ${entry} has a result that is not "shown as text", "checked" or "failed: ..."`);
      else if (result.startsWith('failed')) problems.push(`corpus ${sink} ${entry} failed: ${result.replace(/^failed:?\s*/, '')}`);
    }
  }
  const modes = corpus.modes;
  if (modes === null || typeof modes !== 'object') problems.push('corpus has no modes (full or sampled per sink)');
  else {
    for (const sink of Object.keys(corpus.sinks)) if (!isMode(modes[sink])) problems.push(`corpus ${sink} has no mode "full" or "sampled (n of total)"`);
    for (const sink of Object.keys(modes)) if (!(sink in corpus.sinks)) problems.push(`corpus mode of ${sink}, which has no results`);
  }
  return problems;
}

/** The part of a screenshot file name after the theme and the width, as the sweep of proof.e2e.ts writes it. */
const slug = (name) => name.replace(/[^a-z0-9]+/gi, '-');
const SLUG = 'wheel-throwing-basics';
export const SWEEP_NAMES = [
  ...['/', '/classes', `/classes/${SLUG}`, '/about', '/accessibility', '/privacy', '/manage', `/book/time?class=${SLUG}`, '/error', '/page-that-does-not-exist'].map(slug),
  'empty-state-search-with-no-result', 'loading-state-skeleton', 'error-state-no-answer', 'full-state-sold-out-session',
  'details', 'review', 'confirmation', slug('manage with a booking'), slug('manage cancel dialog'),
];

/** `<theme>-<width>-<step>` of every screenshot the sweep should have written and the list of files lacks. */
export function missingScreenshots(files) {
  const have = new Set(files.map((f) => f.replace(/^screenshots\//, '').replace(/\.png$/, '')));
  const missing = [];
  for (const theme of ['light', 'dark']) for (const width of [320, 768, 1280]) for (const name of SWEEP_NAMES) {
    const id = `${theme}-${width}-${name}`;
    if (!have.has(id)) missing.push(id);
  }
  return missing;
}

/** Files that must never be in the artifact folder: environment files and anything below .local. */
export function artifactProblems(files) {
  return files
    .filter((f) => /(^|\/)\.local(\/|$)/.test(f) || /\.env$/.test(f) || /(^|\/)\.env(\.|$)/.test(f))
    .map((f) => `${f} must not be in the artifact folder`);
}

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

function finalize(dir, args) {
  const outcomes = {};
  for (let i = 0; i < args.length; i += 2) {
    const m = args[i] === '--step' ? /^(\w+)=(\w*)$/.exec(args[i + 1] ?? '') : null;
    if (!m) return [`bad argument ${args[i]} ${args[i + 1] ?? ''}`];
    outcomes[m[1]] = m[2];
  }
  const file = join(dir, 'proof-report.json');
  let base = {};
  try { base = JSON.parse(readFileSync(file, 'utf8')); } catch { /* the run wrote no report: only the steps follow */ }
  const data = buildReport(base, outcomes);
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  const files = existsSync(dir) ? walk(dir).map((f) => f.slice(dir.length + 1)) : [];
  const problems = [...validateReport(data, { dir }), ...artifactProblems(files)];
  const flows = data.steps.find((s) => s.key === 'flows');
  if (flows.result === 'passed') problems.push(...missingScreenshots(files.filter((f) => f.startsWith('screenshots/'))).map((m) => `screenshot ${m} is missing`));
  return problems;
}

if (isMain(import.meta.url) && process.argv[2] === 'finalize') {
  process.exitCode = report('proof-report', finalize(process.argv[3] ?? '', process.argv.slice(4)));
} else if (isMain(import.meta.url)) {
  const file = process.argv[2];
  if (!file || !existsSync(file)) {
    process.exitCode = report('proof-report', [`${file ?? '(no file)'} does not exist`]);
  } else {
    process.exitCode = report('proof-report', validateLighthouse(JSON.parse(readFileSync(file, 'utf8')).lighthouse));
  }
}
