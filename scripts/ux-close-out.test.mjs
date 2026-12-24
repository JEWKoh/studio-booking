// Part 9 close-out tests (batch 9.8, K-9.8.1): the documents and files that state the Part 9 rules are checked by
// scripts, so a later edit that brings back a demo notice, a hover rule without a media gate, a budget raise without a
// decision, a loosened colour pair or a missing attribution fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkCaseStudy, findTestIds } from './check-case-study.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const NEGATION = /\b(no|not|never|without|nothing|removed|none)\b/i;

test('T-UX-015: SPEC.md, UIUX.md and features/ never demand a demo banner, strip or notice', () => {
  const files = ['SPEC.md', 'UIUX.md', ...readdirSync(join(ROOT, 'features')).filter((f) => f.endsWith('.feature')).map((f) => `features/${f}`)];
  const offenders = [];
  for (const file of files) {
    read(file).split('\n').forEach((line, i) => {
      if (/demo/i.test(line) && /\b(banner|strip|notice|disclaimer)\b/i.test(line) && !NEGATION.test(line) && !line.includes('kc.demo.v1')) offenders.push(`${file}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(offenders, []);
});

test('T-UX-026: hover rules sit inside a hover media query and change colour only; press changes transform only', () => {
  const css = read('frontend/src/styles.css');
  // Part 9b (D-101): a hover block may add a motion condition: "(hover: hover) and (prefers-reduced-motion: no-preference)".
  const HOVER = '@media \\(hover: hover\\)(?: and \\(prefers-reduced-motion: no-preference\\))? \\{';
  const outside = css.replace(new RegExp(`${HOVER}[\\s\\S]*?\\n\\}\\n`, 'g'), '');
  assert.doesNotMatch(outside, /:hover/, 'a :hover rule outside @media (hover: hover)');
  const gated = [...css.matchAll(new RegExp(`${HOVER}([\\s\\S]*?)\\n\\}\\n`, 'g'))].map((m) => m[1]).join('\n');
  assert.match(gated, /:hover/);
  for (const m of gated.matchAll(/:hover\s*\{([^}]*)\}/g)) {
    // D-101: colour, or a lift by translateY on a card (a transform that moves no neighbour).
    for (const prop of [...m[1].matchAll(/([\w-]+)\s*:\s*([^;]+)/g)]) {
      assert.match(prop[1], /^(color|background|background-color|border-color|transform)$/, `hover changes ${prop[1]}`);
      if (prop[1] === 'transform') assert.match(prop[2].trim(), /^translateY\(/);
    }
  }
  const press = /\.btn:active:not\(:focus-visible\)\s*\{([^}]*)\}/.exec(css);
  assert.ok(press, 'the press rule exists and skips keyboard focus');
  assert.deepEqual([...press[1].matchAll(/([\w-]+)\s*:/g)].map((p) => p[1]), ['transform']);
});

test('T-UX-040: the budget file holds at most 351953 bytes (12 percent over Part 9, D-103) and a raise above 309648 is recorded in DECISIONS.md', () => {
  const { initialTotalBytes } = JSON.parse(read('scripts/bundle-budget.json'));
  assert.ok(initialTotalBytes <= 351953, `${initialTotalBytes} is above the limit of Part 9b`);
  if (initialTotalBytes > 309648) {
    const decisions = read('DECISIONS.md');
    const heading = [...decisions.matchAll(/^### D-\d+ [^\n]*budget[^\n]*\n([\s\S]*?)(?=^### |$(?![\s\S]))/gim)].map((m) => m[1]);
    assert.ok(heading.some((body) => body.includes(String(initialTotalBytes))), `no budget decision names ${initialTotalBytes} bytes`);
  }
});

test('T-UX-041: the contrast script passes on tokens.css and on the UIUX.md table', () => {
  for (const args of [['frontend/src/styles/tokens.css'], []]) {
    const run = spawnSync(process.execPath, ['scripts/check-contrast.mjs', ...args], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stdout + run.stderr);
  }
});

test('T-UX-044: UX-REFINEMENT.md is short (200 lines with Pass 2), has at most 12 findings, no em dash, the unverified statement and the sources sentence', () => {
  const text = read('docs/UX-REFINEMENT.md');
  assert.ok(text.trimEnd().split('\n').length <= 200, 'more than 200 lines');
  const findings = [...text.matchAll(/^\| (U-\d+) \|/gm)].map((m) => m[1]);
  assert.ok(findings.length >= 1 && findings.length <= 12, `${findings.length} findings`);
  assert.ok(!text.includes('\u2014'), 'an em dash');
  assert.match(text, /unverified until the next e2e run/i);
  assert.match(text, /layout shift/i);
  assert.match(text, /directory outside the repository/);
  assert.match(text, /guidance only/);
  assert.doesNotMatch(text, /\/projects\/sandbox/);
});

test('T-UX-045: UX-CASE-STUDY.md carries the attribution line with the four names and URLs and every test it names exists', () => {
  const text = read('docs/UX-CASE-STUDY.md');
  assert.ok(text.includes('Informed by the guidance of four public design skills'), 'attribution line');
  assert.match(text, /MIT licence/);
  assert.match(text, /read at build time, not included in this repository/);
  for (const [name, url] of [
    ['ui-ux-pro-max', 'https://github.com/nextlevelbuilder/ui-ux-pro-max-skill'],
    ['hallmark', 'https://github.com/nutlope/hallmark'],
    ['taste-skill', 'https://github.com/leonxlnx/taste-skill'],
    ['emil', 'https://github.com/emilkowalski/skills'],
  ]) {
    assert.ok(text.includes(name) && text.includes(url), `${name} and ${url}`);
  }
  assert.equal(text.split('\n').filter((l) => l.startsWith('Informed by the guidance')).length, 1, 'one attribution line');
  assert.ok(!text.includes('\u2014'), 'an em dash');
  assert.deepEqual(checkCaseStudy(text, findTestIds(ROOT)), []);
});
