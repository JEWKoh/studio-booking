// NF-SEC-18 (features/security.feature): the registry of text sinks and the corpus helper of the Playwright suite
// (frontend/e2e/sinks.mjs). The helper itself runs in a browser only in GitHub Actions; these tests run its logic in Node
// against the real templates, the real registry and the real corpus, with a stand-in page object.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  checkRegistry, corpusProblems, entriesFor, loadCorpus, loadRegistry, pageState, runCorpusThroughSinks, scanTemplates, serverSample, valuesFor,
} from '../frontend/e2e/sinks.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const APP = join(ROOT, 'frontend/src/app');
const CORPUS = join(ROOT, 'contracts/hostile-inputs.json');
const FRAME = { header: 1, nav: 1, main: 1, footer: 1, h1: 1 };
const PER_VALUE = ['review-name', 'review-email', 'confirmation-name', 'confirmation-email', 'manage-name', 'manage-email-shown', 'ics-content', 'admin-booking-list'];

function tinyApp(template) {
  const dir = mkdtempSync(join(tmpdir(), 'sinks-'));
  mkdirSync(join(dir, 'features'));
  writeFileSync(join(dir, 'features/page.ts'), `@Component({\n  template: \`${template}\`,\n})\nexport class Page {}\n`);
  return dir;
}

/**
 * A page object with the calls the helper uses: on/off (dialog events), addInitScript, evaluate and locator. `state({ sink, entry })`
 * returns what the page reads back for the value just entered (entry is null for the baseline read after `open`); `shows` decides
 * what the sink selector reads back.
 */
function fakePage({ state = () => ({}), shows = (value) => [value] } = {}) {
  const calls = [];
  const bus = new EventEmitter();
  let last = '';
  const page = {
    calls,
    bus,
    current: { sink: null, entry: null },
    dismissed: 0,
    setLast: (v) => (last = v),
    on: (e, f) => bus.on(e, f),
    off: (e, f) => bus.off(e, f),
    dialog(type, message) {
      bus.emit('dialog', { type: () => type, message: () => message, dismiss: async () => void (page.dismissed += 1) });
    },
    async addInitScript(script) {
      calls.push(['init', script]);
    },
    async evaluate() {
      calls.push(['evaluate', page.current.sink, page.current.entry]);
      return { pwned: undefined, violations: [], signature: { active: [], frame: FRAME }, ...state(page.current) };
    },
    locator(selector) {
      return { allInnerTexts: async () => (calls.push(['read', selector]), shows(last)) };
    },
  };
  return page;
}

/** Reach actions for every sink. `onEnter(sink, entry, page)` lets a test do something while a value is entered. */
function reachAll(registry, page, { onEnter } = {}) {
  const own = Object.fromEntries(
    registry.filter((s) => s.sharesPassWith === undefined).map((s) => {
      const reach = {
        async enter(_p, value, entry) {
          page.calls.push(['reach', s.id, value]);
          page.current = { sink: s.id, entry: entry.id };
          page.setLast(s.value === 'name' ? (entry.expect.stored_name ?? value) : value.normalize('NFC').trim());
          await onEnter?.(s, entry, page);
        },
      };
      if (s.pages === 'one') {
        reach.open = async () => {
          page.calls.push(['open', s.id]);
          page.current = { sink: s.id, entry: null };
        };
      }
      return [s.id, reach];
    }),
  );
  // A sink that shares a pass is given the reach object of its lead, like sink-reach.ts does.
  return Object.fromEntries(registry.map((s) => [s.id, own[s.sharesPassWith ?? s.id]]));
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

test('T-SEC-051: the corpus runs through every sink, pages "one" are opened once, each value is entered and read back on its own', async () => {
  const registry = loadRegistry();
  const corpus = loadCorpus(CORPUS);
  const page = fakePage();
  const result = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: APP });
  assert.deepEqual(result.failures, []);
  const leads = registry.filter((s) => s.sharesPassWith === undefined);
  const members = registry.filter((s) => s.sharesPassWith !== undefined);
  const reached = new Set(page.calls.filter((c) => c[0] === 'reach').map((c) => c[1]));
  assert.deepEqual([...reached].sort(), leads.map((s) => s.id).sort(), 'a sink that shares a pass is entered by the pass of its lead');
  assert.ok(page.calls[0][0] === 'init' && page.calls[0][1].includes('securitypolicyviolation'));
  assert.equal(page.calls.filter((c) => c[0] === 'reach' && c[1] === 'details-name').length, corpus.length);
  assert.equal(page.calls.filter((c) => c[0] === 'open' && c[1] === 'details-name').length, 1);
  const one = leads.filter((s) => s.pages === 'one');
  assert.equal(result.opens, one.length);
  assert.equal(page.calls.filter((c) => c[0] === 'open').length, one.length);
  assert.equal(page.calls.filter((c) => c[0] === 'reach').length, result.runs - members.reduce((n, s) => n + entriesFor(s, corpus).length, 0));
  assert.equal(result.runs, registry.reduce((n, s) => n + entriesFor(s, corpus).length, 0));
  for (const s of registry) {
    for (const e of entriesFor(s, corpus)) assert.match(result.results[s.id]?.[e.id] ?? 'missing', /^(shown as text|checked)$/, `${s.id} ${e.id}`);
    assert.equal(Object.keys(result.results[s.id]).length, entriesFor(s, corpus).length, s.id);
  }
  assert.equal(result.results['details-name'][corpus[0].id], 'checked');
  const review = registry.find((s) => s.id === 'review-name');
  assert.equal(result.results['review-name'][entriesFor(review, corpus)[0].id], 'shown as text');
  assert.equal(result.results['search-chip'][corpus[0].id], 'checked', 'a shown sink that is not exact is checked, its text is not asserted');
});

const SHARING = ['class-search', 'search-chip', 'search-chip-label', 'search-empty'];

test('T-SEC-051: the four sinks of the search box share one pass in the registry, each with its own entry in the registry', () => {
  const registry = loadRegistry();
  const members = registry.filter((s) => s.sharesPassWith !== undefined).map((s) => s.id);
  assert.deepEqual(members, ['search-chip', 'search-chip-label', 'search-empty']);
  for (const id of SHARING) assert.ok(registry.some((s) => s.id === id), id);
  for (const id of members) assert.equal(registry.find((s) => s.id === id).sharesPassWith, 'class-search');
  assert.equal(registry.length, 19);
  assert.deepEqual(checkRegistry(registry, scanTemplates(APP)).problems, []);
});

test('T-SEC-051: a shared pass opens once, enters each entry once and records a result for every member and entry', async () => {
  const registry = loadRegistry().filter((s) => SHARING.includes(s.id));
  const corpus = loadCorpus(CORPUS);
  const page = fakePage();
  const { failures, results, runs, opens } = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: null });
  assert.deepEqual(failures, []);
  assert.equal(opens, 1);
  assert.deepEqual(page.calls.filter((c) => c[0] === 'open'), [['open', 'class-search']]);
  assert.equal(page.calls.filter((c) => c[0] === 'reach').length, corpus.length);
  assert.equal(page.calls.filter((c) => c[0] === 'evaluate' && c[2] !== null).length, corpus.length, 'the page state is read once per entry');
  assert.equal(runs, SHARING.length * corpus.length);
  for (const id of SHARING) {
    assert.deepEqual(Object.keys(results[id]).sort(), corpus.map((e) => e.id).sort(), id);
    for (const e of corpus) assert.equal(results[id][e.id], 'checked', `${id} ${e.id}`);
  }
  assert.deepEqual(corpusProblems(results, { registry, corpus }), []);
});

test('T-SEC-051: a failure in a shared pass names every member, and the next entry is judged alone', async () => {
  const registry = loadRegistry().filter((s) => SHARING.includes(s.id));
  const corpus = loadCorpus(CORPUS).slice(0, 3);
  const page = fakePage({ state: ({ entry }) => (entry === corpus[0].id ? { violations: ['script-src https://evil'] } : {}) });
  const { failures, results } = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: null });
  assert.deepEqual(failures.sort(), SHARING.map((id) => `${id} ${corpus[0].id}: CSP violation script-src https://evil`).sort());
  for (const id of SHARING) {
    assert.match(results[id][corpus[0].id], /^failed: CSP violation/);
    assert.equal(results[id][corpus[1].id], 'checked');
  }
  assert.ok(corpusProblems(results, { registry, corpus }).some((p) => p.startsWith('search-empty ')));
});

test('T-SEC-051: a shared pass that cannot open fails every member for every entry', async () => {
  const registry = loadRegistry().filter((s) => SHARING.includes(s.id));
  const corpus = loadCorpus(CORPUS).slice(0, 2);
  const page = fakePage();
  const reach = reachAll(registry, page);
  reach['class-search'].open = async () => {
    throw new Error('page did not load');
  };
  const { failures, results, runs, opens } = await runCorpusThroughSinks(page, { registry, corpus, reach, app: null });
  assert.equal(failures.length, SHARING.length * corpus.length);
  for (const id of SHARING) for (const e of corpus) assert.match(results[id][e.id], /^failed: could not open the page: page did not load/);
  assert.equal(runs, SHARING.length * corpus.length);
  assert.equal(opens, 1);
});

test('T-SEC-051: a member that shows text reads it back on its own selector, and only that member fails', async () => {
  const registry = loadRegistry()
    .filter((s) => SHARING.includes(s.id))
    .map((s) => (s.id === 'search-chip' ? { ...s, exact: undefined } : s));
  const corpus = loadCorpus(CORPUS).slice(0, 2);
  const page = fakePage({ shows: () => ['something else'] });
  const { failures, results } = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: null });
  assert.deepEqual(failures.sort(), corpus.map((e) => `search-chip ${e.id}: the value is not shown as typed`).sort());
  for (const e of corpus) {
    assert.match(results['search-chip'][e.id], /^failed: the value is not shown as typed/);
    assert.equal(results['class-search'][e.id], 'checked');
    assert.equal(results['search-empty'][e.id], 'checked');
  }
  assert.equal(page.calls.filter((c) => c[0] === 'read').length, corpus.length);
});

test('T-SEC-051: a sink cannot share a pass with a different value, page, route or stored flag, or with a lead that is not there', () => {
  const registry = loadRegistry();
  const check = (patch) => checkRegistry(registry.map((s) => (s.id === 'search-chip' ? { ...s, ...patch } : s)), scanTemplates(APP)).problems;
  assert.deepEqual(check({}), []);
  for (const patch of [{ value: 'name' }, { pages: 'per-value' }, { route: '/about' }, { stored: true }]) {
    assert.match(check(patch).join('\n'), /search-chip cannot share the pass of class-search/, JSON.stringify(patch));
  }
  assert.match(check({ sharesPassWith: 'nothing' }).join('\n'), /search-chip shares its pass with nothing, which is not in the registry/);
  assert.match(check({ sharesPassWith: 'search-empty' }).join('\n'), /which itself shares a pass/);
});

test('T-SEC-051: a member with a reach action of its own is not merged and stops the run', async () => {
  const registry = loadRegistry().filter((s) => SHARING.includes(s.id));
  const corpus = loadCorpus(CORPUS).slice(0, 2);
  const page = fakePage();
  const reach = reachAll(registry, page);
  reach['search-empty'] = { ...reach['search-empty'] };
  await assert.rejects(runCorpusThroughSinks(page, { registry, corpus, reach, app: null }), /search-empty cannot share the pass of class-search/);
  const missing = reachAll(registry, page);
  delete missing['search-empty'];
  await assert.rejects(runCorpusThroughSinks(page, { registry, corpus, reach: missing, app: null }), /no reach action for: .*search-empty/);
});

test('T-SEC-051: entriesFor is the whole corpus for a field and one entry per category for a stored sink', () => {
  const corpus = loadCorpus(CORPUS);
  const registry = loadRegistry();
  assert.equal(entriesFor(registry.find((s) => s.id === 'details-name'), corpus).length, corpus.length);
  const stored = registry.find((s) => s.id === 'confirmation-name');
  assert.deepEqual(entriesFor(stored, corpus), serverSample(valuesFor(stored, corpus)));
});

test('T-SEC-051: every sink says whether it takes its values on one page or on a page per value', () => {
  const registry = loadRegistry();
  for (const s of registry) assert.ok(['one', 'per-value'].includes(s.pages), `${s.id} has pages ${s.pages}`);
  assert.deepEqual(registry.filter((s) => s.pages === 'per-value').map((s) => s.id).sort(), [...PER_VALUE].sort());
  assert.equal(registry.filter((s) => s.pages === 'one').length, registry.length - PER_VALUE.length);
  assert.match(JSON.stringify(checkRegistry([{ ...registry[0], pages: 'many' }], []).problems), /pages/);
  assert.match(JSON.stringify(checkRegistry([{ ...registry[0], pages: undefined }], []).problems), /pages/);
  assert.deepEqual(checkRegistry([registry[0]], []).problems, []);
});

test('T-SEC-051: a value that sets the page flag names the sink and the entry, and the next value is judged alone', async () => {
  const registry = loadRegistry().filter((s) => s.id === 'details-name');
  const corpus = loadCorpus(CORPUS).slice(0, 4);
  const page = fakePage({ state: ({ entry }) => (entry === corpus[1].id ? { pwned: 1 } : {}) });
  const { failures, results } = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: null });
  assert.equal(failures.length, 1);
  assert.match(failures[0], new RegExp(`^details-name ${corpus[1].id}: .*__pwned`));
  assert.match(results['details-name'][corpus[1].id], /^failed: .*__pwned/);
  for (const i of [0, 2, 3]) assert.equal(results['details-name'][corpus[i].id], 'checked');
});

test('T-SEC-051: a dialog fails the entry that opened it, and the dialog is dismissed', async () => {
  const registry = loadRegistry().filter((s) => s.id === 'details-name');
  const corpus = loadCorpus(CORPUS).slice(0, 3);
  const page = fakePage();
  const reach = reachAll(registry, page, { onEnter: (_s, entry, p) => (entry.id === corpus[1].id ? p.dialog('alert', 'pwned') : undefined) });
  const { failures, results } = await runCorpusThroughSinks(page, { registry, corpus, reach, app: null });
  assert.equal(failures.length, 1);
  assert.match(failures[0], new RegExp(`^details-name ${corpus[1].id}: .*dialog.*alert.*pwned`));
  assert.equal(results['details-name'][corpus[2].id], 'checked');
  assert.equal(page.dismissed, 1);
  assert.equal(page.bus.listenerCount('dialog'), 0, 'the listener is removed at the end');
});

test('T-SEC-051: a CSP violation fails only the entry that caused it', async () => {
  const registry = loadRegistry().filter((s) => s.id === 'details-email');
  const corpus = loadCorpus(CORPUS).slice(0, 3);
  const page = fakePage({ state: ({ entry }) => (entry === corpus[0].id ? { violations: ['script-src-elem inline'] } : {}) });
  const { failures, results } = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: null });
  assert.equal(failures.length, 1);
  assert.match(failures[0], new RegExp(`^details-email ${corpus[0].id}: CSP violation script-src-elem inline`));
  assert.equal(results['details-email'][corpus[1].id], 'checked');
});

test('T-SEC-051: something the app never ships (inline script, event attribute) anywhere in the page fails the entry', async () => {
  const registry = loadRegistry().filter((s) => s.id === 'review-name');
  const corpus = loadCorpus(CORPUS).slice(0, 2);
  const page = fakePage({ state: ({ entry }) => (entry === corpus[0].id ? { signature: { active: ['img[onerror]', 'script'], frame: FRAME } } : {}) });
  const { failures, results } = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: null });
  assert.equal(failures.length, 1);
  assert.match(failures[0], new RegExp(`^review-name ${corpus[0].id}: .*img\\[onerror\\], script`));
  assert.match(results['review-name'][corpus[0].id], /^failed/);
  assert.equal(results['review-name'][corpus[1].id], 'shown as text');
});

test('T-SEC-051: a changed page frame (header, nav, main, footer, h1) fails the entry, against the baseline after open or the first entry', async () => {
  const corpus = loadCorpus(CORPUS).slice(0, 3);
  const moved = { ...FRAME, main: 0 };
  // pages "one": the baseline is read after open, so a change at the second value fails that value only.
  const one = loadRegistry().filter((s) => s.id === 'details-name');
  const pageOne = fakePage({ state: ({ entry }) => (entry === corpus[1].id ? { signature: { active: [], frame: moved } } : {}) });
  const first = await runCorpusThroughSinks(pageOne, { registry: one, corpus, reach: reachAll(one, pageOne), app: null });
  assert.equal(first.failures.length, 1);
  assert.match(first.failures[0], new RegExp(`^details-name ${corpus[1].id}: .*frame`));
  // per-value: the first entry sets the baseline, a different frame from then on fails the later entries.
  const each = loadRegistry().filter((s) => s.id === 'review-name');
  const pageEach = fakePage({ state: ({ entry }) => (entry === corpus[0].id ? {} : { signature: { active: [], frame: moved } }) });
  const second = await runCorpusThroughSinks(pageEach, { registry: each, corpus, reach: reachAll(each, pageEach), app: null });
  assert.equal(second.failures.length, 2);
  assert.match(second.failures[0], new RegExp(`^review-name ${corpus[1].id}: .*frame`));
});

test('T-SEC-051: a page that cannot be opened fails every entry of its sink, names the sink, and the other sinks still run', async () => {
  const registry = loadRegistry().filter((s) => ['details-name', 'details-email'].includes(s.id));
  const corpus = loadCorpus(CORPUS).slice(0, 5);
  const page = fakePage();
  const reach = reachAll(registry, page);
  reach['details-name'].open = async () => {
    throw new Error('no session with a free seat');
  };
  const { failures, results, runs, opens } = await runCorpusThroughSinks(page, { registry, corpus, reach, app: null });
  assert.equal(failures.length, 5);
  for (const e of corpus) {
    assert.ok(failures.some((f) => f.startsWith(`details-name ${e.id}: could not open the page: no session with a free seat`)));
    assert.match(results['details-name'][e.id], /^failed: could not open the page/);
    assert.equal(results['details-email'][e.id], 'checked');
  }
  assert.equal(page.calls.filter((c) => c[0] === 'reach' && c[1] === 'details-name').length, 0, 'no value is entered on a page that did not open');
  assert.equal(runs, 10);
  assert.equal(opens, 2);
});

test('T-SEC-051: a value that fails to enter is a failure of that entry and the run goes on', async () => {
  const registry = loadRegistry().filter((s) => s.id === 'details-name');
  const corpus = loadCorpus(CORPUS).slice(0, 3);
  const page = fakePage();
  const reach = reachAll(registry, page, {
    onEnter: (_s, entry) => {
      if (entry.id === corpus[0].id) throw new Error('timeout');
    },
  });
  const { failures, results } = await runCorpusThroughSinks(page, { registry, corpus, reach, app: null });
  assert.deepEqual(failures, [`details-name ${corpus[0].id}: timeout`]);
  assert.equal(results['details-name'][corpus[1].id], 'checked');
});

test('T-SEC-051: pageState reads the flag and the violations once and clears them, and signs the page', () => {
  const el = (localName, attrs = {}) => ({ localName, attributes: Object.entries(attrs).map(([name, value]) => ({ name, value })) });
  const win = {
    __pwned: 1,
    __violations: ['script-src inline'],
    document: {
      querySelectorAll: () => [
        el('header'), el('nav'), el('main'), el('main'), el('footer'), el('h1'),
        el('script', { src: 'theme-init.js' }), el('script'), el('iframe', { src: 'about:blank' }), el('object'), el('embed'), el('base', { href: '/' }),
        el('img', { onerror: 'x()' }), el('div', { srcdoc: '<b>' }), el('a', { href: ' JavaScript:alert(1)' }), el('a', { href: 'data:text/html,x' }),
        el('form', { action: 'javascript:1' }), el('button', { formaction: 'javascript:1' }), el('use', { 'xlink:href': 'javascript:1' }),
        el('a', { href: '/classes' }), el('img', { src: 'data:image/png;base64,AA' }), el('p', { class: 'x' }),
      ],
    },
  };
  const first = pageState(win);
  assert.equal(first.pwned, 1);
  assert.deepEqual(first.violations, ['script-src inline']);
  assert.deepEqual(first.signature.frame, { header: 1, nav: 1, main: 2, footer: 1, h1: 1 });
  assert.deepEqual(first.signature.active, [
    'a[href=data:text/html]', 'a[href=javascript:]', 'button[formaction=javascript:]', 'div[srcdoc]', 'embed', 'form[action=javascript:]',
    'iframe', 'img[onerror]', 'object', 'script', 'use[xlink:href=javascript:]',
  ]);
  assert.equal(win.__pwned, undefined, 'the flag is deleted');
  assert.deepEqual(win.__violations, [], 'the violations are cleared');
  const second = pageState(win);
  assert.equal(second.pwned, undefined);
  assert.deepEqual(second.violations, []);
  assert.deepEqual(pageState({ document: { querySelectorAll: () => [] } }).violations, []);
});

test('T-SEC-051: pageState accepts the app\'s own base element and flags any other', () => {
  const el = (localName, attrs = {}) => ({ localName, attributes: Object.entries(attrs).map(([name, value]) => ({ name, value })) });
  const active = (...els) => pageState({ document: { querySelectorAll: () => els } }).signature.active;
  assert.deepEqual(active(el('base', { href: '/' })), []);
  assert.deepEqual(active(el('base', { href: '/' }), el('base', { href: '/' })), ['base']);
  assert.deepEqual(active(el('base', { href: 'https://evil.example/' })), ['base']);
  assert.deepEqual(active(el('base', { href: '//evil.example/' })), ['base']);
  assert.deepEqual(active(el('base')), ['base']);
  assert.deepEqual(active(el('base', { href: '/' }), el('base', { href: 'https://evil.example/' })), ['base']);
});

test('T-SEC-051: corpusProblems passes on a full record and names what is missing, failed or only checked', () => {
  const corpus = loadCorpus(CORPUS);
  const registry = loadRegistry().filter((s) => ['details-name', 'review-name', 'search-chip', 'confirmation-name'].includes(s.id));
  const full = () =>
    Object.fromEntries(registry.map((s) => [s.id, Object.fromEntries(entriesFor(s, corpus).map((e) => [e.id, s.kind === 'shown' && s.exact !== false ? 'shown as text' : 'checked']))]));
  assert.deepEqual(corpusProblems(full(), { registry, corpus }), []);

  const missing = full();
  const gone = entriesFor(registry[0], corpus)[3].id;
  delete missing['details-name'][gone];
  assert.deepEqual(corpusProblems(missing, { registry, corpus }), [`details-name ${gone}: no result in the record of T-SEC-051`]);

  const noSink = full();
  delete noSink['confirmation-name'];
  const problems = corpusProblems(noSink, { registry, corpus });
  assert.equal(problems.length, entriesFor(registry.find((s) => s.id === 'confirmation-name'), corpus).length);
  assert.ok(problems.every((p) => p.startsWith('confirmation-name ')));

  const failed = full();
  const id = entriesFor(registry[1], corpus)[0].id;
  failed['review-name'][id] = 'failed: window.__pwned was set';
  assert.deepEqual(corpusProblems(failed, { registry, corpus }), [`review-name ${id}: failed: window.__pwned was set`]);

  const weak = full();
  weak['review-name'][id] = 'checked';
  assert.match(corpusProblems(weak, { registry, corpus }).join('\n'), new RegExp(`review-name ${id}: .*shown as text`));
  const chip = full();
  chip['search-chip'][corpus[0].id] = 'checked';
  assert.deepEqual(corpusProblems(chip, { registry, corpus }), [], 'a sink with exact false needs no text');

  for (const record of [null, undefined, {}]) {
    const none = corpusProblems(record, { registry, corpus });
    assert.equal(none.length, 1);
    assert.match(none[0], /no record.*T-SEC-051 has to run first/);
  }
});

test('T-SEC-051: a sink without a reach action, an open for a page "one" sink or an enter stops the run, so a new sink cannot be skipped', async () => {
  const registry = loadRegistry();
  const page = fakePage();
  const reach = reachAll(registry, page);
  delete reach[registry[0].id];
  await assert.rejects(runCorpusThroughSinks(page, { registry, corpus: loadCorpus(CORPUS), reach, app: APP }), new RegExp(`no reach action for: .*${registry[0].id}`));

  const noOpen = reachAll(registry, page);
  delete noOpen['details-name'].open;
  await assert.rejects(runCorpusThroughSinks(page, { registry, corpus: loadCorpus(CORPUS), reach: noOpen, app: null }), /no reach action for: .*details-name/);

  const noEnter = reachAll(registry, page);
  noEnter['review-name'] = async () => {};
  await assert.rejects(runCorpusThroughSinks(page, { registry, corpus: loadCorpus(CORPUS), reach: noEnter, app: null }), /no reach action for: .*review-name/);
  assert.equal(page.calls.filter((c) => c[0] !== 'init').length, 0, 'nothing ran before the check');
});

test('T-SEC-051: a page flag, a CSP violation or text that is not shown as typed is a failure', async () => {
  const registry = loadRegistry().filter((s) => s.id === 'review-name');
  const corpus = loadCorpus(CORPUS).slice(0, 1);
  for (const [options, word] of [[{ state: () => ({ pwned: 1 }) }, '__pwned'], [{ state: () => ({ violations: ['script-src inline'] }) }, 'violation'], [{ shows: () => ['something else'] }, 'not shown']]) {
    const page = fakePage(options);
    const { failures } = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: null });
    assert.equal(failures.length, 1, word);
    assert.match(failures[0], new RegExp(word));
  }
});
