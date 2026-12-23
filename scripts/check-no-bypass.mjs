// F-RATE-03: no throttle bypass. Fails when the settings file reads a throttle rate from the environment, when the rates
// differ from the table of SPEC.md 5.4, or when any other backend file (a test, a conftest, a second settings file)
// sets a throttle rate or the proxy count. Pattern based, cannot follow data flow.
// Usage: check-no-bypass.mjs [--settings <file>] [--backend <dir>] [--spec <file>]
import { existsSync, readFileSync } from 'node:fs';
import { isMain, report, walk } from './lib.mjs';

const BLOCK = /DEFAULT_THROTTLE_RATES["']?\s*[:=]\s*\{([\s\S]*?)\}/;
const OVERRIDE = /THROTTLE_RATES|NUM_PROXIES/;

// The table of SPEC.md section 5.4: scope -> rate, for example { catalog_read: '60/min' }.
export function parseSpecRates(text) {
  const start = text.search(/^###\s+5\.4\b/m);
  if (start < 0) return {};
  const rest = text.slice(start).split('\n').slice(1);
  const rates = {};
  for (const line of rest) {
    if (/^#{1,6}\s/.test(line)) break;
    const m = /^\|\s*([a-z_]+)\s*\|[^|]*\|\s*(\d+\/\w+)\s*\|\s*$/.exec(line);
    if (m) rates[m[1]] = m[2];
  }
  return rates;
}

export function checkNoBypass({ settings, backend, spec }) {
  for (const f of [settings, spec]) if (!existsSync(f)) return [`${f} does not exist (the check needs the file it guards)`];
  if (!existsSync(backend)) return [`${backend} does not exist (the check needs the directory it guards)`];
  const expected = parseSpecRates(readFileSync(spec, 'utf8'));
  if (Object.keys(expected).length === 0) return [`${spec} has no throttle table in section 5.4`];

  const problems = [];
  const text = readFileSync(settings, 'utf8');
  text.split('\n').forEach((line, i) => {
    if (/environ|getenv/.test(line) && /RATE|THROTTLE/i.test(line)) problems.push(`${settings}:${i + 1} a throttle rate is read from the environment`);
  });
  const block = BLOCK.exec(text);
  if (!block) {
    problems.push(`${settings} has no DEFAULT_THROTTLE_RATES`);
  } else {
    if (/environ|getenv/.test(block[1])) problems.push(`${settings} DEFAULT_THROTTLE_RATES reads the environment`);
    const found = {};
    for (const m of block[1].matchAll(/["'](\w+)["']\s*:\s*["']([^"']+)["']/g)) found[m[1]] = m[2];
    for (const [scope, rate] of Object.entries(expected)) {
      if (found[scope] !== rate) problems.push(`${settings} scope ${scope} is ${found[scope] ?? 'missing'}, SPEC.md 5.4 says ${rate}`);
    }
    for (const scope of Object.keys(found)) if (!(scope in expected)) problems.push(`${settings} scope ${scope} is not in SPEC.md 5.4`);
  }

  for (const file of walk(backend, ['migrations', '__pycache__', '.venv', 'node_modules']).filter((f) => /\.py$/.test(f))) {
    if (file === settings) continue;
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (OVERRIDE.test(line)) problems.push(`${file}:${i + 1} sets a throttle rate or the proxy count (NUM_PROXIES, THROTTLE_RATES)`);
    });
  }
  return problems;
}

if (isMain(import.meta.url)) {
  const a = process.argv.slice(2);
  const opt = (name, fallback) => (a.includes(name) ? a[a.indexOf(name) + 1] : fallback);
  process.exitCode = report('check-no-bypass', checkNoBypass({
    settings: opt('--settings', 'backend/studio/settings.py'),
    backend: opt('--backend', 'backend'),
    spec: opt('--spec', 'SPEC.md'),
  }));
}
