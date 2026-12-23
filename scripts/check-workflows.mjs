// NF-CI-05 R3: every Action pinned by a full 40 character SHA that DECISIONS.md D-02 records, an explicit
// permissions block, no Action outside the recorded list. Line based, no YAML library.
// Usage: check-workflows.mjs [workflows dir] [DECISIONS.md]
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isMain, report } from './lib.mjs';

export function allowedActions(decisions) {
  const map = new Map();
  for (const m of decisions.matchAll(/^\|\s*(actions\/[\w.-]+)\s*\|\s*(v[\w.]+)\s*\|\s*([0-9a-f]{40})\s*\|/gm)) map.set(m[1], { tag: m[2], sha: m[3] });
  return map;
}

export function checkWorkflow(name, text, allowed) {
  const problems = [];
  const lines = text.split('\n');
  if (!lines.some((l) => /^permissions:/.test(l))) problems.push(`${name}: no top-level permissions block`);
  lines.forEach((l, i) => {
    const m = /^\s*-?\s*uses:\s*(\S+)/.exec(l);
    if (!m) return;
    const [ref, rest] = [m[1].split('@')[0], m[1].split('@')[1]];
    if (ref.startsWith('./')) return;
    const rec = allowed.get(ref);
    if (!rec) problems.push(`${name}:${i + 1} action ${ref} is not in DECISIONS.md D-02`);
    else if (!/^[0-9a-f]{40}$/.test(rest ?? '')) problems.push(`${name}:${i + 1} ${ref} is not pinned by a full SHA`);
    else if (rest !== rec.sha) problems.push(`${name}:${i + 1} ${ref} SHA differs from DECISIONS.md D-02`);
  });
  return problems;
}

export const SEO_STEP = 'SEO check on the demo build';
export const SEO_COMMAND = 'node scripts/check-seo.mjs frontend/dist/demo/browser --base /studio-booking/';

/** Steps a workflow must have. ci.yml: the SEO check on the demo build, in the build job, after the demo build (D-40). */
export function checkRequiredSteps(name, text) {
  if (name !== 'ci.yml') return [];
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^  build:\s*$/.test(l));
  if (start === -1) return [`${name}: no build job`];
  let end = lines.findIndex((l, i) => i > start && /^  [\w-]+:\s*$/.test(l));
  if (end === -1) end = lines.length;
  const job = lines.slice(start, end);
  const at = job.findIndex((l) => new RegExp(`^\\s*-\\s*name:\\s*${SEO_STEP}\\s*$`).test(l));
  if (at === -1) return [`${name}: the build job has no step "${SEO_STEP}"`];
  const next = job.findIndex((l, i) => i > at && /^\s*-\s/.test(l));
  const body = job.slice(at, next === -1 ? job.length : next);
  const run = body.map((l) => /^\s*run:\s*(.+?)\s*$/.exec(l)).find(Boolean);
  const problems = [];
  if (!run || run[1] !== SEO_COMMAND) problems.push(`${name}: step "${SEO_STEP}" must run the command ${SEO_COMMAND}`);
  const demo = job.findIndex((l) => /run:\s*npm run build:demo\s*$/.test(l));
  if (demo === -1 || demo > at) problems.push(`${name}: step "${SEO_STEP}" must come after the demo build step`);
  return problems;
}

if (isMain(import.meta.url)) {
  const dir = process.argv[2] ?? '.github/workflows';
  const allowed = allowedActions(readFileSync(process.argv[3] ?? 'DECISIONS.md', 'utf8'));
  const problems = [];
  if (allowed.size === 0) problems.push('no Action table found in DECISIONS.md');
  for (const f of readdirSync(dir).filter((x) => /\.ya?ml$/.test(x))) {
    const text = readFileSync(join(dir, f), 'utf8');
    problems.push(...checkWorkflow(f, text, allowed), ...checkRequiredSteps(f, text));
  }
  process.exitCode = report('check-workflows', problems);
}
