// NF-CI-04: licence audit for npm (package-lock.json) and pip (pip-licenses JSON).
// Usage: licence-audit.mjs npm <package-lock.json>
//        licence-audit.mjs pip <licenses.json>   (pip-licenses --from=mixed --format=json)
// Allowed ids: DECISIONS.md D-26. Exceptions: scripts/licence-exceptions.json (DECISIONS.md D-05, D-26).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain, report } from './lib.mjs';

export const ALLOWED = new Set(['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', '0BSD', 'BlueOak-1.0.0', 'CC0-1.0', 'Unlicense']);

// pip-licenses reports classifier names when a package has no SPDX id. Only unambiguous names are mapped.
// "BSD License" is not mapped (it could be 2 or 3 clause): such a package needs a recorded exception.
export const PIP_ALIASES = new Map([
  ['MIT License', 'MIT'],
  ['ISC License (ISCL)', 'ISC'],
  ['Apache Software License', 'Apache-2.0'],
  ['Apache License 2.0', 'Apache-2.0'],
  ['Apache 2.0', 'Apache-2.0'],
  ['The Unlicense (Unlicense)', 'Unlicense'],
  ['CC0 1.0 Universal (CC0 1.0) Public Domain Dedication', 'CC0-1.0'],
]);

function tokenize(expr) {
  return expr.match(/\(|\)|[^\s()]+/g) ?? [];
}

// Grammar: or := and ('OR' and)* ; and := atom ('AND' atom)* ; atom := '(' or ')' | id ['WITH' id]
// OR needs one allowed alternative, AND needs every part allowed (NF-CI-04 R2).
export function licenceAllowed(expr, allowed = ALLOWED) {
  if (typeof expr !== 'string' || expr.trim() === '') return false;
  const t = tokenize(expr);
  let i = 0;
  function atom() {
    if (t[i] === '(') {
      i++;
      const v = or();
      if (t[i] !== ')') throw new Error('unbalanced');
      i++;
      return v;
    }
    const id = t[i++];
    if (id === undefined || id === ')' || id === 'AND' || id === 'OR') throw new Error('bad token');
    if (t[i] === 'WITH') i += 2; // an exception clause does not change the base id
    return allowed.has(id);
  }
  function and() {
    let v = atom();
    while (t[i] === 'AND') { i++; const r = atom(); v = v && r; }
    return v;
  }
  function or() {
    let v = and();
    while (t[i] === 'OR') { i++; const r = and(); v = v || r; }
    return v;
  }
  try {
    const v = or();
    return i === t.length && v;
  } catch {
    return false;
  }
}

export function loadExceptions(path = join(dirname(fileURLToPath(import.meta.url)), 'licence-exceptions.json')) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function excepted(list, name, version) {
  return list.some((e) => (e.name === name || (e.prefix && name.startsWith(e.prefix))) && (e.version === undefined || e.version === version));
}

export function auditNpm(lock, exceptions = { npm: [], pip: [] }) {
  const problems = [];
  for (const [path, info] of Object.entries(lock.packages ?? {})) {
    if (path === '') continue;
    const name = info.name ?? path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
    if (info.link) continue;
    const lic = typeof info.license === 'string' ? info.license : JSON.stringify(info.license ?? 'UNKNOWN');
    if (licenceAllowed(lic) || excepted(exceptions.npm, name, info.version)) continue;
    problems.push(`npm ${name}@${info.version ?? '?'} licence ${lic}`);
  }
  return problems;
}

export function auditPip(rows, exceptions = { npm: [], pip: [] }) {
  const problems = [];
  for (const r of rows) {
    const raw = String(r.License ?? 'UNKNOWN').trim();
    // pip-licenses --from=mixed joins the licence field and the classifiers with "; ". Every part must be allowed.
    const ok = raw.split(/;\s+/).every((part) => licenceAllowed(PIP_ALIASES.get(part) ?? part));
    if (ok || excepted(exceptions.pip, r.Name, r.Version)) continue;
    problems.push(`pip ${r.Name}@${r.Version ?? '?'} licence ${raw}`);
  }
  return problems;
}

if (isMain(import.meta.url)) {
  const [kind, file] = process.argv.slice(2);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const ex = loadExceptions();
  const problems = kind === 'npm' ? auditNpm(data, ex) : kind === 'pip' ? auditPip(data, ex) : [`usage: licence-audit.mjs npm|pip <file>`];
  process.exitCode = report(`licence-audit ${kind}`, problems);
}
