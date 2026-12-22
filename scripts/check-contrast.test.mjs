import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ratio, parseMarkdownTokens, parseCssTokens, checkContrast } from './check-contrast.mjs';

test('T-DM-010: black on white is 21 and equal colours are 1', () => {
  assert.equal(ratio('#000000', '#FFFFFF').toFixed(2), '21.00');
  assert.equal(ratio('#777777', '#777777').toFixed(2), '1.00');
});
test('T-DM-010: known value: #767676 on white is 4.54', () => {
  assert.equal(ratio('#767676', '#FFFFFF').toFixed(2), '4.54');
});
const theme = { '--c-bg': '#FFFFFF', '--c-surface': '#FFFFFF', '--c-surface-2': '#F0F0F0', '--c-text': '#000000', '--c-text-muted': '#444444', '--c-link': '#0000AA', '--c-success': '#006600', '--c-error': '#AA0000', '--c-warning': '#664400', '--c-info': '#003366', '--c-border': '#707070', '--c-focus': '#0000AA', '--c-accent': '#AA2200', '--c-on-accent': '#FFFFFF' };
test('T-DM-010: a passing theme pair set passes', () => {
  const r = checkContrast({ light: theme });
  assert.deepEqual(r.problems, []);
  assert.equal(r.pairs, 3 * (7 + 3) + 1);
});
test('T-DM-011: a failing pair prints pair, theme and ratio', () => {
  const r = checkContrast({ light: theme, dark: { ...theme, '--c-text-muted': '#CCCCCC' } });
  assert.ok(r.problems.some((p) => /theme dark --c-text-muted on --c-bg ratio 1\.\d\d below 4\.5/.test(p)));
});
test('T-DM-011: interface parts use 3 to 1 (3.45 passes) and text uses 4.5 to 1 (4.2 fails)', () => {
  assert.deepEqual(checkContrast({ light: { ...theme, '--c-border': '#8A8A8A' } }).problems, []);
  assert.ok(checkContrast({ light: { ...theme, '--c-border': '#A6A6A6' } }).problems.some((p) => p.includes('--c-border') && p.includes('below 3')));
  assert.ok(checkContrast({ light: { ...theme, '--c-text-muted': '#7C7C7C' } }).problems.some((p) => p.includes('--c-text-muted') && p.includes('below 4.5')));
});
test('T-DM-011: a missing token is reported', () => {
  const { '--c-focus': _omit, ...rest } = theme;
  assert.ok(checkContrast({ light: rest }).problems.some((p) => p.includes('--c-focus is missing')));
});
test('T-DM-010: the UIUX.md token table passes in both themes', () => {
  const t = parseMarkdownTokens(readFileSync(new URL('../UIUX.md', import.meta.url), 'utf8'));
  assert.equal(Object.keys(t.light).length, 14);
  assert.deepEqual(checkContrast(t).problems, []);
});
test('T-DM-010: tokens.css form is parsed per theme', () => {
  const css = ':root, [data-theme="light"] { --c-bg: #ffffff; } [data-theme="dark"] { --c-bg: #000000; }';
  assert.deepEqual(parseCssTokens(css), { light: { '--c-bg': '#ffffff' }, dark: { '--c-bg': '#000000' } });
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
  assert.equal(r.pairs, 2 * (3 * 10 + 1));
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
  assert.ok(r.lines.includes('light --c-text on --c-bg 21.00 (min 4.5)'));
});
