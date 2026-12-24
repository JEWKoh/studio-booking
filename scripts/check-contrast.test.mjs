import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ratio, parseMarkdownTokens, parseCssTokens, checkContrast, TEXT_TOKENS, BANDS, TINTS, DEEPS, CALENDAR_PAIRS } from './check-contrast.mjs';

test('T-DM-010: black on white is 21 and equal colours are 1', () => {
  assert.equal(ratio('#000000', '#FFFFFF').toFixed(2), '21.00');
  assert.equal(ratio('#777777', '#777777').toFixed(2), '1.00');
});
test('T-DM-010: known value: #767676 on white is 4.54', () => {
  assert.equal(ratio('#767676', '#FFFFFF').toFixed(2), '4.54');
});
// Part 9b (D-97): the pair set is larger (bands, tints, teal, clay, graphics), so the fixture is the real light theme of UIUX.md.
const real = parseMarkdownTokens(readFileSync(new URL('../UIUX.md', import.meta.url), 'utf8'));
const theme = real.light;
// Part 10 (NF-CAL-02): the calendar adds 8 named pairs per theme to the 113 of Part 9b (K-10.2.3). Changed on purpose: the count only; every older pair is still checked.
const PAIRS = 113 + 8;
test('T-DM-010: a passing theme pair set passes', () => {
  const r = checkContrast({ light: theme });
  assert.deepEqual(r.problems, []);
  assert.equal(r.pairs, PAIRS);
});
test('T-DM-011: a failing pair prints pair, theme and ratio', () => {
  const r = checkContrast({ light: theme, dark: { ...real.dark, '--c-text-muted': '#555555' } });
  assert.ok(r.problems.some((p) => /theme dark --c-text-muted on --c-bg ratio \d\.\d\d below 4\.5/.test(p)));
});
test('T-DM-011: interface parts use 3 to 1 (a darker border passes) and text uses 4.5 to 1 (4.2 fails)', () => {
  assert.deepEqual(checkContrast({ light: { ...theme, '--c-border': '#6E5F53' } }).problems, []);
  assert.ok(checkContrast({ light: { ...theme, '--c-border': '#A6A6A6' } }).problems.some((p) => p.includes('--c-border') && p.includes('below 3')));
  assert.ok(checkContrast({ light: { ...theme, '--c-text-muted': '#7C7C7C' } }).problems.some((p) => p.includes('--c-text-muted') && p.includes('below 4.5')));
});
test('T-DM-011: a missing token is reported', () => {
  const { '--c-focus': _omit, ...rest } = theme;
  assert.ok(checkContrast({ light: rest }).problems.some((p) => p.includes('--c-focus is missing')));
});
test('T-DM-010: the UIUX.md token table passes in both themes', () => {
  const t = parseMarkdownTokens(readFileSync(new URL('../UIUX.md', import.meta.url), 'utf8'));
  assert.equal(Object.keys(t.light).length, 38);
  assert.deepEqual(checkContrast(t).problems, []);
});
test('T-DM-010: tokens.css form is parsed per theme', () => {
  const css = ':root, [data-theme="light"] { --c-bg: #ffffff; } [data-theme="dark"] { --c-bg: #000000; }';
  assert.deepEqual(parseCssTokens(css), { light: { '--c-bg': '#ffffff' }, dark: { '--c-bg': '#000000' } });
});

// Part 9b, NF-VIS-01: every pair of the bands, the six tints, the teal, the clay band and the graphics.
test('T-VIS-035: the pair lists name the sage and butter bands, the six tints, the clay band, the graphics and the teal', () => {
  assert.deepEqual(BANDS, ['--c-band-sage', '--c-band-butter']);
  assert.deepEqual(TINTS, ['wheel', 'bowl', 'glaze', 'kids', 'mug', 'vase'].map((n) => `--c-tint-${n}`));
  assert.deepEqual(DEEPS, ['wheel', 'bowl', 'glaze', 'kids', 'mug', 'vase'].map((n) => [`--c-deep-${n}`, `--c-tint-${n}`]));
  assert.ok(TEXT_TOKENS.includes('--c-teal'));
  const r = checkContrast({ light: theme, dark: real.dark });
  for (const line of ['light --c-text on --c-band-sage', 'light --c-teal on --c-band-butter', 'dark --c-text-muted on --c-tint-mug', 'light --c-on-clay on --c-band-clay', 'light --c-focus-on-clay on --c-band-clay', 'dark --c-deep-kids on --c-tint-kids', 'light --c-art-1 on --c-band-clay', 'dark --c-on-teal on --c-teal']) {
    assert.ok(r.lines.some((l) => l.startsWith(line)), line);
  }
  assert.equal(r.pairs, 2 * PAIRS);
});
test('T-VIS-035: the muted text, the focus ring and the accent are checked on every band and tint', () => {
  const r = checkContrast({ light: theme });
  for (const surface of [...BANDS, ...TINTS]) {
    for (const fg of ['--c-text', '--c-text-muted', '--c-link', '--c-teal', '--c-border', '--c-focus', '--c-accent']) {
      assert.ok(r.lines.some((l) => l.startsWith(`light ${fg} on ${surface} `)), `${fg} on ${surface}`);
    }
  }
});
test('T-VIS-036: a failing tint pair names the theme, the pair and the ratio', () => {
  const r = checkContrast({ light: { ...theme, '--c-tint-mug': '#9A6A12' }, dark: real.dark });
  assert.ok(r.problems.some((p) => /theme light --c-text on --c-tint-mug ratio \d\.\d\d below 4\.5/.test(p)));
});
test('T-VIS-036: a clay band text below 4.5 and a graphic below 3 both fail', () => {
  const clay = checkContrast({ light: { ...theme, '--c-on-clay-muted': '#7A6A5E' } });
  assert.ok(clay.problems.some((p) => /--c-on-clay-muted on --c-band-clay ratio \d\.\d\d below 4\.5/.test(p)));
  const deep = checkContrast({ light: { ...theme, '--c-deep-bowl': '#DDE8DC' } });
  assert.ok(deep.problems.some((p) => /--c-deep-bowl on --c-tint-bowl ratio \d\.\d\d below 3/.test(p)));
});

const tokensCss = () => readFileSync(new URL('../frontend/src/styles/tokens.css', import.meta.url), 'utf8');
test('T-DM-010: frontend tokens.css holds the UIUX.md colours unchanged in both themes', () => {
  const md = parseMarkdownTokens(readFileSync(new URL('../UIUX.md', import.meta.url), 'utf8'));
  const css = parseCssTokens(tokensCss());
  for (const theme of ['light', 'dark']) {
    for (const [name, value] of Object.entries(md[theme])) assert.equal(css[theme][name]?.toUpperCase(), value.toUpperCase(), `${theme} ${name}`);
  }
});
test('T-DM-010: every token pair of tokens.css passes in both themes', () => {
  const r = checkContrast(parseCssTokens(tokensCss()));
  assert.deepEqual(r.problems, []);
  assert.equal(r.pairs, 2 * PAIRS);
});
test('T-DM-010: the system-dark block repeats the dark values and does not leak into light', () => {
  const css = tokensCss();
  const media = /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme\]\)\s*\{([^{}]*)\}/.exec(css);
  assert.ok(media, 'a prefers-color-scheme dark block for :root:not([data-theme]) exists');
  const dark = parseCssTokens(css).dark;
  for (const [name, value] of Object.entries(dark)) assert.match(media[1], new RegExp(`${name}:\\s*${value};`, 'i'));
  assert.equal(parseCssTokens(css).light['--c-bg'].toUpperCase(), '#FBF7F2');
});
test('T-DM-011: a tokens.css whose text on background is about 3 to 1 fails with pair, theme and ratio', () => {
  const css = tokensCss().replace(/(\[data-theme="dark"\]\s*\{[^}]*--c-text:\s*)#[0-9A-Fa-f]{6}/, '$1#6A5A4E');
  const { problems } = checkContrast(parseCssTokens(css));
  assert.ok(problems.some((p) => /theme dark --c-text on --c-bg ratio \d\.\d\d below 4\.5/.test(p)));
});
test('T-DM-011: a :not([data-theme]) block never overwrites the light tokens', () => {
  const css = ':root { --c-bg: #ffffff; } @media (prefers-color-scheme: dark) { :root:not([data-theme]) { --c-bg: #000000; } }';
  assert.equal(parseCssTokens(css).light['--c-bg'], '#ffffff');
});
test('T-DM-010: a ratio line is produced for each pair', () => {
  const r = checkContrast({ light: theme });
  assert.equal(r.lines.length, r.pairs);
  assert.ok(r.lines.some((l) => /^light --c-text on --c-bg 15\.13 \(min 4\.5\)$/.test(l)));
});

// Part 10, NF-CAL-02 (T-CAL-045): every colour pair of the calendar is named in the script, in both themes, and passes WCAG 2.2 AA.
test('T-CAL-045: the calendar pairs are named: number, days before the cutoff, chosen day, dot, cutoff ring and focus ring', () => {
  assert.deepEqual(CALENDAR_PAIRS.map(([fg, bg, min]) => `${fg} on ${bg} ${min}`), [
    '--c-text on --c-surface 4.5',
    '--c-text-muted on --c-surface 4.5',
    '--c-text-muted on --c-surface-2 4.5',
    '--c-on-accent on --c-accent 4.5',
    '--c-accent on --c-surface 3',
    '--c-teal on --c-surface 3',
    '--c-focus on --c-surface 3',
    '--c-focus on --c-surface-2 3',
  ]);
});

test('T-CAL-045: both themes of UIUX.md and of tokens.css pass the calendar pairs, and each pair is a line of the report', () => {
  const css = parseCssTokens(readFileSync(new URL('../frontend/src/styles/tokens.css', import.meta.url), 'utf8'));
  for (const themes of [real, css]) {
    const r = checkContrast(themes);
    assert.deepEqual(r.problems, []);
    for (const name of ['light', 'dark']) {
      for (const [fg, bg, min] of CALENDAR_PAIRS) {
        assert.ok(r.lines.some((l) => l.startsWith(`${name} calendar: ${fg} on ${bg} `) && l.endsWith(`(min ${min})`)), `${name} ${fg} on ${bg}`);
      }
    }
  }
});

test('T-CAL-045: a calendar pair that fails names the calendar, the theme, the pair and the ratio', () => {
  const dotTooPale = checkContrast({ light: { ...theme, '--c-accent': '#E3B9A8' } });
  assert.ok(dotTooPale.problems.some((p) => /theme light calendar: --c-accent on --c-surface ratio \d\.\d\d below 3/.test(p)));
  const mutedTooPale = checkContrast({ light: { ...theme, '--c-text-muted': '#8A8A8A' } });
  assert.ok(mutedTooPale.problems.some((p) => /theme light calendar: --c-text-muted on --c-surface-2 ratio \d\.\d\d below 4\.5/.test(p)));
});
