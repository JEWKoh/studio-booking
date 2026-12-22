// Shared helpers for the check scripts. No dependencies (DECISIONS.md D-27).
import { pathToFileURL } from 'node:url';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function isMain(metaUrl) {
  return process.argv[1] !== undefined && metaUrl === pathToFileURL(process.argv[1]).href;
}

// Print the problems and set the exit code; returns the code.
export function report(name, problems) {
  if (problems.length === 0) {
    console.log(`${name}: ok`);
    return 0;
  }
  for (const p of problems) console.error(`${name}: FAIL ${p}`);
  return 1;
}

export function walk(dir, skip = ['node_modules', '.git', '.local', 'dist', '.angular', '.venv']) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (skip.includes(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full, skip));
    else out.push(full);
  }
  return out;
}

export function lineCount(text) {
  if (text === '') return 0;
  return (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n').length;
}
