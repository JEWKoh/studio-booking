// NF-CI-05 R4: no version range in package.json or in the Python requirements.
// Usage: check-pins.mjs <file>...   (package.json, requirements.in, requirements.txt)
import { readFileSync } from 'node:fs';
import { isMain, report } from './lib.mjs';

const RANGE = /^(?:[\^~<>*]|\s*$|latest$|x$)|[\s|]|\|\||\.x\b|^[<>]=?/;

export function checkPackageJson(text) {
  const pkg = JSON.parse(text);
  const problems = [];
  for (const section of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    for (const [name, v] of Object.entries(pkg[section] ?? {})) {
      if (RANGE.test(v) || !/^\d+\.\d+\.\d+(?:-[\w.]+)?$/.test(v)) problems.push(`${section}.${name} "${v}" is not an exact version`);
    }
  }
  return problems;
}

export function checkRequirements(text) {
  const problems = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.replace(/\s+#.*$/, '').trim();
    if (line === '' || line.startsWith('#') || line.startsWith('-') || line.startsWith('--hash') || /^\\$/.test(line)) return;
    if (!/^[A-Za-z0-9_.\-[\],]+==\d[\w.!+-]*(?:\s*;.*)?(?:\s*\\)?$/.test(line)) problems.push(`line ${i + 1}: "${line}" is not name==version`);
  });
  return problems;
}

if (isMain(import.meta.url)) {
  const problems = [];
  for (const f of process.argv.slice(2)) {
    const text = readFileSync(f, 'utf8');
    for (const p of f.endsWith('.json') ? checkPackageJson(text) : checkRequirements(text)) problems.push(`${f}: ${p}`);
  }
  process.exitCode = report('check-pins', problems);
}
