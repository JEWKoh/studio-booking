// NF-UX-01 (SPEC.md 4.10, D-85): no visitor-visible source string says demo. The cases below are written before the
// check exists (K-9.3.1). The test of the real tree (T-UX-006) was added in K-9.4.1, before the copy rewrite, and passes after K-9.4.2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { ALLOW, checkDir, scanHtml, scanSource } from './check-no-demo-text.mjs';

const tpl = (body) => `@Component({ selector: 'a', template: \`${body}\` })\nexport class A {}\n`;

test('T-UX-001: a demo word in an Angular template text node fails and the hit names the line', () => {
  const hits = scanSource('a.ts', tpl('<h1>Home</h1>\n<p class="note">This is a Demo studio.</p>'));
  assert.equal(hits.length, 1);
  assert.equal(hits[0].line, 2);
  assert.match(hits[0].text, /Demo studio/);
});
test('T-UX-001: single quoted, double quoted and template literal constants fail', () => {
  assert.equal(scanSource('a.ts', "export const A = 'Booking demo';").length, 1);
  assert.equal(scanSource('a.ts', 'export const B = "A demo site";').length, 1);
  assert.equal(scanSource('a.ts', 'export const C = `Demo ${x}`;').length, 1);
});
test('T-UX-001: Demo in a route title and a route description fails', () => {
  const routes = "export const routes = [{ path: '', title: 'Demo | Studio', data: { description: 'A demo of booking.' } }];";
  assert.equal(scanSource('app.routes.ts', routes).length, 2);
});
test('T-UX-001: the other banned phrases fail (SAMPLE RATES, fictional, fake, not real, made up)', () => {
  for (const phrase of ['SAMPLE RATES', 'a Fictional studio', 'fake data', 'this is not real', 'made up for a project']) {
    assert.equal(scanSource('a.ts', `export const A = '${phrase}';`).length, 1, phrase);
  }
});
test('T-UX-001: a demo word in the title or a meta tag of an html file fails', () => {
  assert.equal(scanHtml('index.html', '<html><head><title>Demo studio</title></head></html>').length, 1);
  assert.equal(scanHtml('index.html', '<meta name="description" content="A demo site">').length, 1);
  assert.equal(scanHtml('index.html', '<p>\nOpen the demo.\n</p>')[0].line, 2);
});
test('T-UX-002: it scans ts, html, js and xml under src and public and skips spec files and testing helpers', () => {
  const root = mkdtempSync(join(tmpdir(), 'nodemo-'));
  for (const d of ['src/app/pages', 'src/testing', 'public', 'public-demo']) mkdirSync(join(root, d), { recursive: true });
  writeFileSync(join(root, 'src/app/pages/a.ts'), "export const A = 'demo';");
  writeFileSync(join(root, 'src/app/pages/a.spec.ts'), "export const A = 'demo';");
  writeFileSync(join(root, 'src/testing/h.ts'), "export const A = 'demo';");
  writeFileSync(join(root, 'src/index.demo.html'), '<title>Demo</title>');
  writeFileSync(join(root, 'public/theme-init.js'), "var a = 'demo';");
  writeFileSync(join(root, 'public-demo/sitemap.xml'), '<loc>demo</loc>');
  const problems = checkDir(root);
  assert.equal(problems.length, 4);
  for (const p of ['a.ts:1', 'index.demo.html:1', 'theme-init.js:1', 'sitemap.xml:1']) assert.ok(problems.some((x) => x.includes(p)), p);
  assert.ok(!problems.some((x) => x.includes('spec.ts') || x.includes('h.ts')));
});
test('T-UX-003: identifiers, import paths, comments and a file name are not reported', () => {
  const text = [
    "import { DEMO_MODE } from './core/demo-mode';",
    "export { x } from './demo-seed';",
    "const m = await import('./api.provider.demo');",
    '// a demo comment, a fake comment',
    '/* demo block\n   fictional */',
    'const demo = inject(DEMO_MODE);',
    'class DemoBookingApi {}',
    'const STORAGE_KEYS = { demo: 1 };',
  ].join('\n');
  assert.deepEqual(scanSource('a.ts', text), []);
});
test('T-UX-003: a constant name with an underscore, such as an injection token description, is an identifier', () => {
  assert.deepEqual(scanSource('a.ts', "new InjectionToken<boolean>('DEMO_MODE'); new InjectionToken('DEMO_OPTIONS');"), []);
  assert.equal(scanSource('a.ts', "export const A = 'DEMO';").length, 1);
});
test('T-UX-003: an html comment, a bound attribute and an interpolation of an identifier are not reported', () => {
  const t = tpl('<!-- demo note -->\n@if (demo) { <p>Hi</p> }\n<p [hidden]="!demo" (click)="demoGo()">{{ demoLabel }}</p>');
  assert.deepEqual(scanSource('a.ts', t), []);
  assert.deepEqual(scanHtml('index.html', '<!-- a demo build -->\n<p>Hi</p>'), []);
});
test('T-UX-004: the exact key kc.demo.v1 is allowed, with a reason in the allow list', () => {
  assert.deepEqual(scanSource('storage.ts', "export const K = 'kc.demo.v1';"), []);
  assert.deepEqual(scanSource('a.ts', tpl('<code>kc.demo.v1</code>: your bookings')), []);
  assert.ok(ALLOW.length >= 1 && ALLOW.length <= 3);
  for (const e of ALLOW) assert.ok(e.text && e.reason.length > 20, 'each entry has a text and a reason');
});
test('T-UX-004: a file-scoped entry allows its text in that file only', () => {
  const label = "export const R = { label: 'SAMPLE RATES: not real, for display only; the studio charges SGD' };";
  assert.deepEqual(scanSource('src/app/core/api/demo-rates.ts', label), []);
  assert.equal(scanSource('src/app/pages/a.ts', label).length, 1);
});
test('T-UX-005: any other demo text still fails, also next to the allowed key and in a longer key', () => {
  assert.equal(scanSource('a.ts', tpl('<code>kc.demo.v1</code> is a demo key')).length, 1);
  assert.equal(scanSource('a.ts', "export const K = 'kc.demo.v1.extra';").length, 1);
  assert.equal(scanSource('a.ts', "export const K = 'xkc.demo.v1';").length, 1);
  assert.equal(scanSource('a.ts', "export const K = 'demo kc.demo.v1';").length, 1);
});
test('T-UX-001: the command exits non-zero for a folder with a demo string and zero for a clean one', () => {
  const bad = mkdtempSync(join(tmpdir(), 'nodemo-bad-'));
  mkdirSync(join(bad, 'src'), { recursive: true });
  writeFileSync(join(bad, 'src/a.ts'), "export const A = 'Demo studio';");
  const r = spawnSync('node', ['scripts/check-no-demo-text.mjs', bad], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /a\.ts:1/);
  const good = mkdtempSync(join(tmpdir(), 'nodemo-good-'));
  mkdirSync(join(good, 'src'), { recursive: true });
  writeFileSync(join(good, 'src/a.ts'), "export const A = 'Book a class';");
  assert.equal(execFileSync('node', ['scripts/check-no-demo-text.mjs', good], { encoding: 'utf8' }).trim(), 'check-no-demo-text: ok');
});

test('T-UX-006: the real source tree passes the check (this is how the check runs in CI, without a workflow change)', () => {
  assert.deepEqual(checkDir(join(import.meta.dirname, '..', 'frontend')), []);
});

test('T-UX-011: the cancellation policy text is the same in seed.json, the generated seed and the contract example (D-86)', () => {
  const root = join(import.meta.dirname, '..');
  const NEW = 'Cancel in the app up to the session start. No payment is taken.';
  const seed = JSON.parse(readFileSync(join(root, 'contracts/seed.json'), 'utf8'));
  assert.equal(seed.classes.length, 6);
  for (const c of seed.classes) assert.equal(c.cancellation_policy, NEW);
  const generated = readFileSync(join(root, 'frontend/src/app/core/api/demo-seed.ts'), 'utf8');
  assert.equal(generated.split(`"cancellation_policy": "${NEW}"`).length - 1, 6);
  const detail = JSON.parse(readFileSync(join(root, 'contracts/classes.detail.response.json'), 'utf8'));
  assert.equal(detail.body.cancellation_policy, NEW);
  for (const text of [JSON.stringify(seed), generated, JSON.stringify(detail)]) assert.ok(!text.includes('Fictional studio: no payment is taken'));
});
