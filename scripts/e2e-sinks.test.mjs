// NF-SEC-18 (features/security.feature): the registry of text sinks and the corpus helper of the Playwright suite
// (frontend/e2e/sinks.mjs). The helper itself runs in a browser only in GitHub Actions; these tests run its logic in Node
// against the real templates, the real registry and the real corpus, with a stand-in page object.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { checkRegistry, loadCorpus, loadRegistry, runCorpusThroughSinks, scanTemplates, serverSample, valuesFor } from '../frontend/e2e/sinks.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const APP = join(ROOT, 'frontend/src/app');
const CORPUS = join(ROOT, 'contracts/hostile-inputs.json');

function tinyApp(template) {
  const dir = mkdtempSync(join(tmpdir(), 'sinks-'));
  mkdirSync(join(dir, 'features'));
  writeFileSync(join(dir, 'features/page.ts'), `@Component({\n  template: \`${template}\`,\n})\nexport class Page {}\n`);
  return dir;
}

/** A page object with the four calls the helper uses. `shows` decides what the sink selector reads back. */
function fakePage({ pwned = undefined, violations = [], shows = (value) => [value] } = {}) {
  const calls = [];
  let last = '';
  return {
    calls,
    setLast: (v) => (last = v),
    async addInitScript(script) {
      calls.push(['init', script]);
    },
    async evaluate() {
      return { pwned, violations };
    },
    locator(selector) {
      return { allInnerTexts: async () => (calls.push(['read', selector]), shows(last)) };
    },
  };
}

function reachAll(registry, page) {
  return Object.fromEntries(registry.map((s) => [s.id, async (_p, value, entry) => (page.calls.push(['reach', s.id, value]), page.setLast(s.value === 'name' ? (entry.expect.stored_name ?? value) : value.normalize('NFC').trim()))]));
}

test('T-SEC-050: every text sink in the templates is in the registry', () => {
  const { missing, stale, problems } = checkRegistry(loadRegistry(), scanTemplates(APP));
  assert.deepEqual(missing, []);
  assert.deepEqual(stale, []);
  assert.deepEqual(problems, []);
  assert.ok(scanTemplates(APP).length > 10);
});

test('T-SEC-050: a new text field or a new visitor value in a template is found and is missing from the registry', () => {
  const found = scanTemplates(tinyApp('<input id="new-field" type="text" /><p>{{ store.email() }}</p><input type="radio" id="r" /><p>{{ title }}</p>'));
  assert.deepEqual(found, ['field features/page.ts new-field', 'shown features/page.ts store.email()']);
  const { missing } = checkRegistry(loadRegistry(), found);
  assert.deepEqual(missing, found);
});

test('T-SEC-050: an entry whose template place is gone is reported as stale', () => {
  const registry = loadRegistry();
  const { stale } = checkRegistry(registry, scanTemplates(APP).slice(1));
  assert.equal(stale.length, 1);
});

test('T-SEC-050: the registry lists the places outside the templates (.ics content, Django admin list) and every entry is reachable', () => {
  const registry = loadRegistry();
  const kinds = registry.map((s) => s.kind);
  assert.ok(kinds.includes('download'));
  assert.ok(kinds.includes('admin'));
  assert.equal(new Set(registry.map((s) => s.id)).size, registry.length);
  for (const s of registry) {
    assert.match(s.route, /^\//, s.id);
    assert.ok(s.selector, s.id);
    assert.ok(['name', 'email', 'discount_code', 'search_q', 'reference', 'number'].includes(s.value), s.id);
  }
});

test('T-SEC-051: the corpus runs through every sink, each value is entered or shown and read back as text', async () => {
  const registry = loadRegistry();
  const corpus = loadCorpus(CORPUS);
  const page = fakePage();
  const result = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: APP });
  assert.deepEqual(result.failures, []);
  const reached = new Set(page.calls.filter((c) => c[0] === 'reach').map((c) => c[1]));
  assert.deepEqual([...reached].sort(), registry.map((s) => s.id).sort());
  assert.ok(page.calls[0][0] === 'init' && page.calls[0][1].includes('securitypolicyviolation'));
  const details = page.calls.filter((c) => c[0] === 'reach' && c[1] === 'details-name').length;
  assert.equal(details, corpus.length);
});

test('T-SEC-051: values a field refuses are not expected on a page that shows stored text', () => {
  const corpus = loadCorpus(CORPUS);
  const shownName = { id: 'x', kind: 'shown', value: 'name', stored: false };
  const values = valuesFor(shownName, corpus);
  assert.ok(values.length > 0 && values.length < corpus.length);
  assert.ok(values.every((e) => e.expect.name === 'stored_as_text'));
  assert.equal(valuesFor({ id: 'f', kind: 'field', value: 'name' }, corpus).length, corpus.length);
});

test('T-SEC-051: sinks behind a server write take one entry per corpus category, inside the throttle of SPEC.md 5.4', () => {
  const corpus = loadCorpus(CORPUS);
  const sample = serverSample(corpus.filter((e) => e.expect.name === 'stored_as_text'));
  const categories = new Set(corpus.filter((e) => e.expect.name === 'stored_as_text').map((e) => e.category));
  assert.equal(sample.length, categories.size);
  assert.equal(new Set(sample.map((e) => e.category)).size, sample.length);
  assert.ok(sample.length < 20);
});

test('T-SEC-051: a page flag, a CSP violation or text that is not shown as typed is a failure', async () => {
  const registry = loadRegistry().filter((s) => s.id === 'review-name');
  const corpus = loadCorpus(CORPUS).slice(0, 1);
  for (const [options, word] of [[{ pwned: 1 }, '__pwned'], [{ violations: ['script-src inline'] }, 'violation'], [{ shows: () => ['something else'] }, 'not shown']]) {
    const page = fakePage(options);
    const { failures } = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: null });
    assert.equal(failures.length, 1, word);
    assert.match(failures[0], new RegExp(word));
  }
});

test('T-SEC-051: a sink without a reach action stops the run, so a new sink cannot be skipped', async () => {
  const registry = loadRegistry();
  const page = fakePage();
  const reach = reachAll(registry, page);
  delete reach[registry[0].id];
  await assert.rejects(runCorpusThroughSinks(page, { registry, corpus: loadCorpus(CORPUS), reach, app: APP }), new RegExp(registry[0].id));
});
