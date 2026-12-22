import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanText, scanDir, FRONTEND_RULES, BACKEND_RULES } from './check-no-unsafe-html.mjs';

const fe = (s) => scanText(s, FRONTEND_RULES).map((h) => h.rule);
const be = (s) => scanText(s, BACKEND_RULES).map((h) => h.rule);

test('T-SEC-009: finds every frontend sink of NF-SEC-03 R1', () => {
  const cases = {
    'bind-innerHTML': '<div [innerHTML]="x"></div>',
    bypassSecurityTrust: 'this.s.bypassSecurityTrustResourceUrl(u)',
    innerHTML: 'el.innerHTML = a',
    outerHTML: 'el.outerHTML = a',
    insertAdjacentHTML: 'el.insertAdjacentHTML("beforeend", a)',
    'document-write': 'document.write(a)',
    eval: 'eval(a)',
    'new-Function': 'const f = new Function("a")',
    'nativeElement-write': 'this.ref.nativeElement.textContent = name',
  };
  for (const [rule, code] of Object.entries(cases)) assert.ok(fe(code).includes(rule), rule);
});
test('T-SEC-012: does not flag safe frontend code', () => {
  assert.deepEqual(fe('<p>{{ name }}</p> el.nativeElement.focus(); if (a == b) {} const retrieval = 1;'), []);
  assert.deepEqual(fe('this.ref.nativeElement.value === x'), []);
});
test('T-SEC-011: finds mark_safe, the safe filter, autoescape off and variable format_html', () => {
  assert.ok(be('return mark_safe(text)').includes('mark_safe'));
  assert.ok(be('{{ note|safe }}').includes('safe-filter'));
  assert.ok(be('{{ note | safe }}').includes('safe-filter'));
  assert.ok(be('{% autoescape off %}').includes('autoescape-off'));
  assert.ok(be('format_html(template, name)').includes('format_html-variable'));
  assert.ok(be('format_html(f"<b>{name}</b>")').includes('format_html-built-string'));
  assert.ok(be('format_html("<b>" + name + "</b>")').includes('format_html-built-string'));
});
test('T-SEC-011: allows format_html with a literal and arguments, and unrelated filters', () => {
  assert.deepEqual(be('format_html("<b>{}</b>", name)'), []);
  assert.deepEqual(be('{{ name|escape }} {{ x|safeish }}'), []);
});
function fixture(files) {
  const d = mkdtempSync(join(tmpdir(), 'nuh-'));
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(join(d, p, '..'), { recursive: true });
    writeFileSync(join(d, p), c);
  }
  return d;
}
test('T-SEC-012: an empty directory passes and a missing directory fails', () => {
  const d = fixture({});
  assert.deepEqual(scanDir(d, FRONTEND_RULES, /\.ts$/), []);
  assert.equal(scanDir(join(d, 'nope'), FRONTEND_RULES, /\.ts$/).length, 1);
});
test('T-SEC-010: every bypassSecurityTrust variant is refused', () => {
  for (const v of ['Html', 'Script', 'Style', 'Url', 'ResourceUrl']) assert.ok(fe(`s.bypassSecurityTrust${v}(x)`).includes('bypassSecurityTrust'), v);
});
test('T-SEC-009: reports file and line, and skips node_modules', () => {
  const d = fixture({ 'a.ts': 'ok\nel.innerHTML = 1', 'node_modules/x.ts': 'el.innerHTML = 1' });
  assert.deepEqual(scanDir(d, FRONTEND_RULES, /\.ts$/), [`${join(d, 'a.ts')}:2 rule innerHTML`]);
});
test('T-SEC-012: an allowlist entry needs a DECISIONS.md ref', () => {
  const d = fixture({ 'a.ts': 'el.innerHTML = 1' });
  const file = join(d, 'a.ts');
  assert.equal(scanDir(d, FRONTEND_RULES, /\.ts$/, [{ file, rule: 'innerHTML' }]).length, 1);
  assert.deepEqual(scanDir(d, FRONTEND_RULES, /\.ts$/, [{ file, rule: 'innerHTML', ref: 'D-99' }]), []);
});
