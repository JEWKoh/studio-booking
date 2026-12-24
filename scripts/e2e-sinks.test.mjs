// NF-SEC-18 (features/security.feature): the registry of text sinks and the corpus helper of the Playwright suite
// (frontend/e2e/sinks.mjs). The helper itself runs in a browser only in GitHub Actions; these tests run its logic in Node
// against the real templates, the real registry and the real corpus, with a stand-in page object.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import {
  checkRegistry, checkReveals, corpusProblems, entriesFor, loadCorpus, loadRegistry, modeOf, pageState, isHiddenAt, runCorpusThroughSinks, samplingProblems, sampleFor, scanTemplates, serverSample, shownAsTyped, valuesFor,
} from '../frontend/e2e/sinks.mjs';
import { LIMITED_SCOPES, formatJobTable, formatPlanTable, jobPlan, minutesOf, proofPlan, sinkPlan } from '../frontend/e2e/sink-plan.mjs';
import { parseSpecRates } from './check-no-bypass.mjs';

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
  assert.equal(page.calls.filter((c) => c[0] === 'reach').length, result.runs - members.reduce((n, s) => n + entriesFor(s, corpus, registry).length, 0));
  assert.equal(result.runs, registry.reduce((n, s) => n + entriesFor(s, corpus, registry).length, 0));
  for (const s of registry) {
    for (const e of entriesFor(s, corpus, registry)) assert.match(result.results[s.id]?.[e.id] ?? 'missing', /^(shown as text|checked)$/, `${s.id} ${e.id}`);
    assert.equal(Object.keys(result.results[s.id]).length, entriesFor(s, corpus, registry).length, s.id);
  }
  assert.equal(result.results['details-name'][corpus[0].id], 'checked');
  const review = registry.find((s) => s.id === 'review-name');
  assert.equal(result.results['review-name'][entriesFor(review, corpus, registry)[0].id], 'shown as text');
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

test('T-SEC-051: entriesFor is everything a sink takes unless a scope with a limit of 30 per minute or less is behind it, then the first entry of each category', () => {
  const corpus = loadCorpus(CORPUS);
  const registry = loadRegistry();
  const by = (id) => registry.find((s) => s.id === id);
  for (const id of ['details-name', 'details-email', 'class-search', 'manage-reference']) assert.deepEqual(entriesFor(by(id), corpus, registry), valuesFor(by(id), corpus), id);
  for (const id of ['price-code', 'review-name', 'review-email', 'confirmation-name', 'manage-name', 'ics-content', 'admin-booking-list']) {
    assert.deepEqual(entriesFor(by(id), corpus, registry), serverSample(valuesFor(by(id), corpus)), id);
  }
  assert.equal(entriesFor(by('price-code'), corpus, registry).length, 16);
  assert.equal(modeOf(by('price-code'), corpus, registry), 'sampled (16 of 75)');
  assert.equal(modeOf(by('details-name'), corpus, registry), 'full');
  assert.equal(modeOf(by('review-name'), corpus, registry), 'sampled (13 of 54)');
  assert.throws(() => entriesFor(by('admin-booking-list'), corpus), /reuses the bookings of manage-name/);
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
  const corpus = sampleFor(loadCorpus(CORPUS)).slice(0, 2); // review-name is a limited sink: it runs the first entry of each category
  const page = fakePage({ state: ({ entry }) => (entry === corpus[0].id ? { signature: { active: ['img[onerror]', 'script'], frame: FRAME } } : {}) });
  const { failures, results } = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: null });
  assert.equal(failures.length, 1);
  assert.match(failures[0], new RegExp(`^review-name ${corpus[0].id}: .*img\\[onerror\\], script`));
  assert.match(results['review-name'][corpus[0].id], /^failed/);
  assert.equal(results['review-name'][corpus[1].id], 'shown as text');
});

test('T-SEC-051: a changed page frame (header, nav, main, footer, h1) fails the entry, against the baseline after open or the first entry', async () => {
  const corpus = sampleFor(loadCorpus(CORPUS)).slice(0, 3); // distinct categories, so the limited sink review-name runs all three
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
    Object.fromEntries(registry.map((s) => [s.id, Object.fromEntries(entriesFor(s, corpus, registry).map((e) => [e.id, s.kind === 'shown' && s.exact !== false ? 'shown as text' : 'checked']))]));
  assert.deepEqual(corpusProblems(full(), { registry, corpus }), []);

  const missing = full();
  const gone = entriesFor(registry[0], corpus, registry)[3].id;
  delete missing['details-name'][gone];
  assert.deepEqual(corpusProblems(missing, { registry, corpus }), [`details-name ${gone}: no result in the record of T-SEC-051`]);

  const noSink = full();
  delete noSink['confirmation-name'];
  const problems = corpusProblems(noSink, { registry, corpus });
  assert.equal(problems.length, entriesFor(registry.find((s) => s.id === 'confirmation-name'), corpus, registry).length);
  assert.ok(problems.every((p) => p.startsWith('confirmation-name ')));

  const failed = full();
  const id = entriesFor(registry[1], corpus, registry)[0].id;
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

// ---------------------------------------------------------------------------------------------------------------------
// K-8.8.3: the time table of T-SEC-051 from every throttle scope, the sampling of the limited sinks and the log lines.

const limitsOfSpec = () =>
  Object.fromEntries(Object.entries(parseSpecRates(readFileSync(join(ROOT, 'SPEC.md'), 'utf8'))).map(([scope, rate]) => [scope, Number(String(rate).split('/')[0])]));
const pageReadsOfCode = () => Number(/^export const PAGE_READS = (\d+);$/m.exec(readFileSync(join(ROOT, 'frontend/e2e/sink-reach.ts'), 'utf8'))[1]);
const planOf = () => sinkPlan(loadRegistry(), loadCorpus(CORPUS), limitsOfSpec(), { pageReads: pageReadsOfCode() });
const proofOf = () => proofPlan(loadCorpus(CORPUS), limitsOfSpec(), { pageReads: pageReadsOfCode() });
const SECURITY = () => readFileSync(join(ROOT, 'docs/SECURITY.md'), 'utf8');

test('T-SEC-051: the limited scopes are exactly the scopes of SPEC.md 5.4 with a limit of 30 per minute or less', () => {
  const limits = limitsOfSpec();
  assert.deepEqual([...LIMITED_SCOPES].sort(), Object.keys(limits).filter((scope) => limits[scope] <= 30).sort());
  assert.ok(!LIMITED_SCOPES.has('catalog_read'));
});

test('T-SEC-051: the time of a sink is the slowest scope of all its calls, not catalog_read alone', () => {
  const limits = limitsOfSpec();
  assert.deepEqual(minutesOf({ catalog_read: 4, discount_apply: 20 }, limits), { minutes: 2, worst: 'discount_apply' });
  assert.deepEqual(minutesOf({ catalog_read: 120, booking_create: 3 }, limits), { minutes: 2, worst: 'catalog_read' });
  assert.throws(() => minutesOf({ nothing: 1 }, limits), /no limit/);
  // The registry: price-code is slow because of discount_apply (16 calls at 10 per minute), while its catalog_read calls would take seconds.
  const row = planOf().rows.find((r) => r.id === 'price-code');
  assert.equal(row.worst, 'discount_apply');
  assert.ok(row.minutes > row.calls.catalog_read / limits.catalog_read * 10, 'catalog_read alone would give a tenth of the time');
  for (const r of planOf().rows) {
    const slowest = Math.max(...Object.entries(r.calls).map(([scope, n]) => n / limits[scope]), 0);
    assert.equal(r.minutes, slowest, r.id);
  }
  const manage = planOf().rows.find((r) => r.id === 'manage-name');
  assert.deepEqual(Object.keys(manage.calls).sort(), ['booking_create', 'booking_lookup', 'catalog_read', 'quote']);
});

test('T-SEC-051: the plan counts the calls of the registry: setup once per pass, perEntry for every entry run, a shared pass is one row', () => {
  const plan = planOf();
  const row = (id) => plan.rows.find((r) => r.id === id);
  assert.equal(plan.rows.length, 16, 'the 19 sinks are 16 passes');
  assert.deepEqual(row('class-search').members, ['search-chip', 'search-chip-label', 'search-empty']);
  assert.deepEqual(row('class-search').calls, { catalog_read: 3 + 75 * 2 });
  assert.deepEqual(row('details-name').calls, { catalog_read: 4 });
  assert.deepEqual(row('price-code').calls, { catalog_read: 4, quote: 1, discount_apply: 16 });
  assert.deepEqual(row('review-name').calls, { catalog_read: 1 + 13 * 2, quote: 13 });
  assert.deepEqual(row('confirmation-name').calls, { catalog_read: 13 * 4, booking_create: 13, quote: 13 }, 'book() sends one quote at the review page');
  assert.deepEqual(row('manage-name').calls, { catalog_read: 13 * 7, booking_create: 13, booking_lookup: 13, quote: 13 });
  assert.deepEqual(row('admin-booking-list').calls, {}, 'it reads the bookings of manage-name');
  assert.equal(row('admin-booking-list').entries, row('manage-name').entries);
  assert.equal(row('price-code').mode, 'sampled (16 of 75)');
  assert.equal(row('details-name').mode, 'full');
  // With a different PAGE_READS the catalog reads of the page loads change, and nothing else.
  const more = sinkPlan(loadRegistry(), loadCorpus(CORPUS), limitsOfSpec(), { pageReads: 4 });
  assert.equal(more.rows.find((r) => r.id === 'details-name').calls.catalog_read, 5);
  assert.equal(more.rows.find((r) => r.id === 'price-code').calls.discount_apply, 16);
});

test('T-SEC-051: the whole of T-SEC-051 takes at most 15 minutes by the table of every scope', () => {
  const plan = planOf();
  assert.ok(plan.total <= 15, `the table totals ${plan.total.toFixed(2)} minutes`);
  // An estimate from catalog_read alone, which is what D-76 did, is far below the table.
  const limits = limitsOfSpec();
  const catalogOnly = plan.rows.reduce((sum, r) => sum + (r.calls.catalog_read ?? 0) / limits.catalog_read, 0);
  assert.ok(catalogOnly < plan.total - 1, `catalog_read alone gives ${catalogOnly.toFixed(2)} minutes`);
  // The sampling is what makes it fit: price-code with all 75 entries is 7.5 minutes at 10 discount_apply calls per minute.
  assert.equal(75 / limits.discount_apply, 7.5);
  assert.ok(plan.rows.find((r) => r.id === 'price-code').minutes < 75 / limits.discount_apply);
});

test('T-SEC-051: the whole e2e job (set-up 10 minutes, T-SEC-051, proof.e2e.ts) takes at most 40 minutes by the table', () => {
  const proof = proofOf();
  const job = jobPlan(planOf(), proof, 10);
  assert.ok(job.total <= 40, `the e2e job totals ${job.total.toFixed(2)} minutes`);
  assert.equal(job.total, 10 + planOf().total + job.idle + proof.minutes);
  assert.equal(job.idle, 61 / 60, 'the one wait of idle(): at most 61 seconds');
  assert.ok(proof.calls.catalog_read > 0 && proof.calls.booking_create > 0 && proof.calls.booking_lookup > 0 && proof.calls.booking_change > 0);
  assert.equal(proof.worst, 'catalog_read');
  assert.ok(proof.parts.every((p) => p.what.length > 10 && Object.keys(p.calls).length > 0));
});

test('T-SEC-051: the counts of proof.e2e.ts in the plan are the reserve() calls of the file', () => {
  const e2e = readFileSync(join(ROOT, 'frontend/e2e/proof.e2e.ts'), 'utf8');
  const reach = readFileSync(join(ROOT, 'frontend/e2e/sink-reach.ts'), 'utf8');
  for (const call of ["reserve('catalog_read', 24)", "reserve('booking_create', 1)", "reserve('booking_lookup', 1)", "reserve('booking_change', 2)"]) assert.ok(e2e.includes(call), call);
  assert.equal([...e2e.matchAll(/reserve\('catalog_read', PAGE_READS\)/g)].length, 3, 'visit, lookUp, firstFrame');
  assert.match(reach, /await reserve\('catalog_read', PAGE_READS\);\n  await reserve\('quote'\);\n  await reserve\('booking_create'\);\n  await waitForRetryAfter\(page, async \(\) => \{\n    await waitShown\(page, '[^']*', async \(\) => \{\n      await page\.goto\(`\/book\/details/, 'book() reserves one page load, the quote of the review page, and the write last');
  assert.match(reach, /await reserve\('catalog_read', PAGE_READS\);\n  await reserve\('booking_lookup'\);/, 'lookUp() reserves the page reads first, the look-up last');
  const rows = proofOf().parts;
  assert.equal(rows.find((p) => p.what.startsWith('T-PROOF-001')).calls.catalog_read, 72);
  assert.equal(rows.find((p) => p.what.startsWith('openSession of each walkByKeyboard')).calls.catalog_read, 3, 'one seat read for each of the 3 walks (K-8.11.1)');
  assert.equal(rows.find((p) => p.what.startsWith('T-PROOF-003')).times, 6);
});

test('T-SEC-051: docs/SECURITY.md section 10 holds the time table that the plan renders, and the job table', () => {
  const doc = SECURITY();
  const proof = proofOf();
  assert.ok(doc.includes(formatPlanTable(planOf())), 'the table of T-SEC-051 in the document is not the one the registry gives');
  assert.ok(doc.includes(formatJobTable(jobPlan(planOf(), proof, 10), proof)), 'the table of the e2e job in the document is not the one the plan gives');
  const section = doc.slice(doc.indexOf('## 10.'), doc.indexOf('## 11.'));
  assert.ok(section.includes('| Sink | Entries run |'));
});

test('T-SEC-051: the registry checks the calls of a sink and a sink that reuses the bookings of an earlier one', () => {
  const registry = loadRegistry();
  const check = (patch, id = 'details-name') => checkRegistry(registry.map((s) => (s.id === id ? { ...s, ...patch } : s)), scanTemplates(APP)).problems.join('\n');
  assert.equal(check({}), '');
  assert.match(check({ setup: undefined }), /details-name needs setup/);
  assert.match(check({ perEntry: 'none' }), /details-name needs perEntry/);
  assert.match(check({ perEntry: { telepathy: 1 } }), /unknown scope telepathy/);
  assert.match(check({ perEntry: { quote: 0 } }), /quote is not a positive whole number/);
  assert.match(check({ perEntry: { quote: 1.5 } }), /quote is not a positive whole number/);
  assert.match(check({ reusesBookingsOf: 'nothing' }), /not an earlier sink/);
  assert.match(check({ reusesBookingsOf: 'manage-name' }), /not an earlier sink/, 'the lead comes first in the registry');
  assert.match(check({ reusesBookingsOf: 'details-name' }, 'admin-booking-list'), /cannot reuse the bookings of details-name/, 'a different page mode');
  assert.match(check({ reusesBookingsOf: 'review-email' }, 'admin-booking-list'), /cannot reuse the bookings of review-email/, 'a different value');
  assert.match(check({ reusesBookingsOf: 'manage-name', perEntry: { booking_create: 1 } }, 'admin-booking-list'), /no calls of its own/);
  assert.match(check({ perEntry: {} }, 'confirmation-name'), /stored but no scope of its calls is limited/);
  assert.match(check({ perEntry: { catalog_read: 1 } }, 'search-chip'), /shares the pass of class-search, so it has no calls of its own/);
});

test('T-SEC-051: a limited sink runs the first entry of every category present in its values, and samplingProblems accepts the record the run writes', async () => {
  const registry = loadRegistry();
  const corpus = loadCorpus(CORPUS);
  const page = fakePage();
  const run = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: APP });
  assert.deepEqual(samplingProblems(run.modes, run.results, { registry, corpus }), []);
  assert.equal(Object.keys(run.modes).length, 19);
  assert.equal(run.modes['price-code'], 'sampled (16 of 75)');
  assert.equal(run.modes['details-email'], 'full');
  const categories = new Set(corpus.map((e) => e.category));
  assert.equal(categories.size, 16);
  for (const sink of registry) {
    const wanted = new Set(valuesFor(sink, corpus).map((e) => e.category));
    const ran = new Set(Object.keys(run.results[sink.id]).map((id) => corpus.find((e) => e.id === id).category));
    assert.deepEqual([...ran].sort(), [...wanted].sort(), `${sink.id} ran every category of its values`);
    if (run.modes[sink.id] !== 'full') {
      for (const category of wanted) assert.equal(Object.keys(run.results[sink.id]).filter((id) => corpus.find((e) => e.id === id).category === category).length, 1, `${sink.id} ${category}`);
      const first = sampleFor(valuesFor(sink, corpus)).map((e) => e.id);
      assert.deepEqual(Object.keys(run.results[sink.id]).sort(), first.sort(), `${sink.id} runs the first entry of each category`);
    }
  }
  assert.deepEqual(
    Object.keys(run.modes).filter((id) => run.modes[id] !== 'full'),
    ['price-code', 'review-name', 'review-email', 'confirmation-name', 'confirmation-email', 'manage-name', 'manage-email-shown', 'ics-content', 'admin-booking-list'],
  );
});

test('T-PROOF-009: samplingProblems names a missing category, a missing mode, a sink sampled that is not limited and a wrong count', async () => {
  const registry = loadRegistry();
  const corpus = loadCorpus(CORPUS);
  const page = fakePage();
  const { modes, results } = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: null });
  const copy = (value) => JSON.parse(JSON.stringify(value));
  const problems = (m, r) => samplingProblems(m, r, { registry, corpus }).join('\n');
  assert.equal(problems(modes, results), '');
  for (const none of [null, undefined, {}]) assert.match(problems(none, results), /no record of the sampling/);

  const noMode = copy(modes);
  delete noMode['review-name'];
  assert.match(problems(noMode, results), /review-name: no mode recorded/);

  const fullButLimited = { ...modes, 'price-code': 'full' };
  assert.match(problems(fullButLimited, results), /price-code: a limited sink is recorded as "full", expected "sampled \(16 of 75\)"/);

  const sampledButFree = { ...modes, 'details-name': 'sampled (16 of 75)' };
  assert.match(problems(sampledButFree, results), /details-name: recorded as "sampled \(16 of 75\)" but it is not on the list of limited sinks/);

  const wrongCount = { ...modes, 'price-code': 'sampled (15 of 75)' };
  assert.match(problems(wrongCount, results), /price-code: a limited sink is recorded as "sampled \(15 of 75\)"/);

  const lostCategory = copy(results);
  const dropped = corpus.find((e) => e.id in lostCategory['price-code']);
  const sameCategory = Object.keys(lostCategory['price-code']).filter((id) => corpus.find((e) => e.id === id).category === dropped.category);
  for (const id of sameCategory) delete lostCategory['price-code'][id];
  assert.match(problems({ ...modes, 'price-code': `sampled (15 of 75)` }, lostCategory), new RegExp(`price-code: no entry of the category ${dropped.category} was run`));

  const shortFull = copy(results);
  delete shortFull['details-name'][corpus[0].id];
  assert.match(problems(modes, shortFull), /details-name: full, but 74 of 75 values ran/);
  const lostFullCategory = copy(results);
  for (const e of corpus.filter((x) => x.category === corpus[0].category)) delete lostFullCategory['details-email'][e.id];
  assert.match(problems(modes, lostFullCategory), new RegExp(`details-email: no entry of the category ${corpus[0].category} was run`));
});

test('T-SEC-051: the run logs one line when a sink starts and one when it ends, with the sink, the entries and the seconds, also when it cannot open', async () => {
  const registry = loadRegistry().filter((s) => ['details-name', 'details-email', ...SHARING].includes(s.id));
  const corpus = loadCorpus(CORPUS).slice(0, 4);
  const page = fakePage();
  const reach = reachAll(registry, page);
  reach['details-email'].open = async () => {
    throw new Error('no session with a free seat');
  };
  let clock = 1_000;
  const lines = [];
  await runCorpusThroughSinks(page, {
    registry, corpus, reach, app: null,
    now: () => (clock += 1500),
    log: (line) => lines.push(line),
  });
  assert.deepEqual(lines, [
    'sink details-name start: 4 entries',
    'sink details-name done: 4 entries, 1.5 s',
    'sink details-email start: 4 entries',
    'sink details-email done: 4 entries, 1.5 s',
    'sink class-search (shared with search-chip, search-chip-label, search-empty) start: 4 entries',
    'sink class-search (shared with search-chip, search-chip-label, search-empty) done: 4 entries, 1.5 s',
  ]);
  const plain = await runCorpusThroughSinks(page, { registry: registry.slice(0, 1), corpus, reach, app: null });
  assert.equal(plain.opens, 1, 'log is optional');
});

test('T-SEC-051: text-sinks.e2e.ts logs through console.log and hands the modes to recordCorpus', () => {
  const file = readFileSync(join(ROOT, 'frontend/e2e/text-sinks.e2e.ts'), 'utf8');
  assert.match(file, /log: \(line\) => console\.log\(`T-SEC-051 \$\{line\}`\)/);
  assert.match(file, /recordCorpus\(PROOF_DIR, run\.results, run\.modes\)/);
  assert.match(file, /test\.setTimeout\(40 \* 60 \* 1000\)/, 'the test timeout stays');
});

// ---------------------------------------------------------------------------------------------------------------------
// K-8.9.1: a place that the page does not show as it opens needs an open step (text-sinks.json `reveal`); the shown-text check ignores
// the Unicode form of the same word.

const REACH_SOURCE = () => readFileSync(join(ROOT, 'frontend/e2e/sink-reach.ts'), 'utf8');
const HIDDEN = ['price-code', 'review-name', 'review-email', 'confirmation-name', 'confirmation-email', 'manage-name', 'manage-email-shown', 'search-chip', 'search-chip-label', 'search-empty'];
const withoutReveal = (registry, ids) => registry.map((s) => (ids.includes(s.id) ? { ...s, reveal: undefined } : s));

test('T-SEC-051: the sinks of the registry whose place is not there as the page opens all have a reveal record', () => {
  const registry = loadRegistry();
  assert.deepEqual(checkReveals(registry, APP), []);
  assert.deepEqual(registry.filter((s) => s.reveal !== undefined).map((s) => s.id), HIDDEN, 'exactly the sinks inside @if, @case or @default; the always-there fields have none');
});

test('T-SEC-051: a sink inside an @if or @default of its template with no reveal record is a problem, and a field that is always there needs none', () => {
  const registry = loadRegistry();
  const problems = checkReveals(withoutReveal(registry, HIDDEN), APP);
  for (const id of HIDDEN) assert.ok(problems.some((p) => p.startsWith(`${id}: `)), `${id} has to be found out`);
  assert.equal(problems.length, HIDDEN.length, 'no other sink is reported');
  assert.match(problems.join('\n'), /price-code: #price-code sits inside an @if/);
  for (const id of registry.map((s) => s.id).filter((id) => !HIDDEN.includes(id))) assert.ok(!problems.some((p) => p.startsWith(`${id}: `)), `${id} is there when the page opens`);
});

test('T-SEC-051: isHiddenAt reads @if, @else, @case, @default and a closed details as hidden, @for and an open details as there', () => {
  const at = (template) => isHiddenAt(template, template.indexOf('TARGET'));
  assert.equal(at('<input id="a"> <p>TARGET</p>'), false);
  assert.equal(at('@if (x()) { <p>a</p> } <p>TARGET</p>'), false, 'after the block');
  assert.equal(at('@if (x()) { <p>TARGET</p> }'), true);
  assert.equal(at('@if (x(); as y) { <p>a</p> } @else { <p>TARGET</p> }'), true);
  assert.equal(at('@if (x()) { } @else if (y()) { <p>TARGET</p> }'), true);
  assert.equal(at('@switch (v()) { @case (1) { <p>a</p> } @default { <p>TARGET</p> } }'), true);
  assert.equal(at('@for (i of list; track i) { <p>TARGET</p> }'), false);
  assert.equal(at('<details><summary>More</summary><p>TARGET</p></details>'), true);
  assert.equal(at('<details open><summary>More</summary><p>TARGET</p></details>'), false);
  assert.equal(at('<details><p>a</p></details><p>TARGET</p>'), false);
  assert.equal(at('<a [x]="{ a: 1 }">{{ y }}</a> @if (v) { <i>{{ z }}</i> } <p>TARGET</p>'), false, 'braces of tags and {{ }} are no blocks');
});

test('T-SEC-051: a reveal needs a known kind, a step, and for a click the role and the exact name of a control of the template', () => {
  const registry = loadRegistry();
  const change = (reveal) => checkReveals(registry.map((s) => (s.id === 'price-code' ? { ...s, reveal } : s)), APP).join('\n');
  const good = registry.find((s) => s.id === 'price-code').reveal;
  assert.equal(good.by, 'click');
  assert.equal(change(good), '');
  assert.match(change({ ...good, by: 'hover' }), /reveal\.by must be one of/);
  assert.match(change({ ...good, step: '' }), /needs a step/);
  assert.match(change({ ...good, role: undefined }), /needs a role/);
  assert.match(change({ ...good, name: 'Show code' }), /no button named "Show code"/);
  assert.match(change({ ...good, role: 'checkbox' }), /needs a role/);
  const dir = tinyApp('@if (open()) { <input id="code" type="text"> }');
  const own = { id: 'x', file: 'features/page.ts', selector: '#code' };
  assert.match(checkReveals([own], dir).join(), /x: #code sits inside an @if/);
  assert.deepEqual(checkReveals([{ ...own, reveal: { by: 'load', step: 'shown after the load' } }], dir), []);
});

test('T-SEC-051: the reach action of every click reveal opens the place with the recorded control, and price-code presses Apply for every value', () => {
  const source = REACH_SOURCE();
  for (const sink of loadRegistry().filter((s) => s.reveal?.by === 'click')) {
    assert.match(source, new RegExp(`'${sink.id}': \\w+\\('${sink.id}', `), `${sink.id} is built with its own id`);
    assert.match(source, /clickToOpen\(id\)/);
    const template = /template:\s*`([\s\S]*?)`/.exec(readFileSync(join(APP, sink.file), 'utf8'))[1];
    assert.ok(template.includes(`>${sink.reveal.name}</button>`), 'the control of the template');
    assert.ok(template.indexOf(`>${sink.reveal.name}</button>`) < template.indexOf(`id="${sink.selector.slice(1)}"`), 'the control comes before the field');
  }
  const code = /const codeField = [\s\S]*?\n\}\);\n/.exec(source)[0];
  assert.match(code, /open: async \(page\) => openRoute\([^\n]*clickToOpen\(id\)\)\(page\)/, 'open step: the control is clicked once, when the page is opened');
  assert.match(code, /await reserve\('discount_apply'\);/, 'one discount_apply per press');
  assert.match(code, /page\.fill\(selector, value\)/);
  assert.match(code, /getByRole\('button', \{ name: 'Apply', exact: true \}\)\.click\(\)/);
  assert.match(code, /'\/api\/v1\/discounts\/apply\/'/, 'it waits for the answer');
  assert.match(code, /#price-code-error/, 'and for the error text');
  assert.match(readFileSync(join(APP, 'features/booking/price-area.ts'), 'utf8'), /<button type="button" \(click\)="apply\(\)">Apply<\/button>/);
  assert.match(source, /'price-code': codeField\('price-code', '#price-code'\)/);
  assert.match(source, /if \(reveal\) await reveal\(page\);\n\s+await page\.locator\(ready\)\.waitFor\(\);/, 'the open step runs before the wait for the field');
});

test('T-SEC-051: the time of the price-code sink with the Apply step stays the 16 discount_apply calls of the table, and the totals are within 15 and 40 minutes', () => {
  const plan = planOf();
  const row = plan.rows.find((r) => r.id === 'price-code');
  assert.deepEqual(row.calls, { catalog_read: 4, quote: 1, discount_apply: 16 });
  assert.equal(row.minutes, 1.6);
  assert.ok(plan.total <= 15, `T-SEC-051 totals ${plan.total.toFixed(2)} minutes`);
  assert.ok(jobPlan(plan, proofOf(), 10).total <= 40);
});

// The corpus entries of the shown-text check: H-069 is "Ame" + U+0301 + "lie" (NFC changes it), H-001 is a script tag.
const H069 = 'Ame\u0301lie';
async function shownCheck(id, shows) {
  const registry = loadRegistry().filter((s) => s.id === 'review-name');
  const corpus = loadCorpus(CORPUS).filter((e) => e.id === id);
  assert.equal(corpus.length, 1);
  const page = fakePage({ shows });
  const { failures, results } = await runCorpusThroughSinks(page, { registry, corpus, reach: reachAll(registry, page), app: null });
  return { failures, result: results['review-name'][id] };
}

test('T-SEC-051: the shown-text check passes the decomposed and the composed form of the same word, and fails another word', async () => {
  assert.equal(loadCorpus(CORPUS).find((e) => e.id === 'H-069').value, H069);
  for (const form of [H069, H069.normalize('NFC'), `Name ${H069}`]) {
    const { failures, result } = await shownCheck('H-069', () => [form]);
    assert.deepEqual(failures, [], JSON.stringify(form));
    assert.equal(result, 'shown as text');
  }
  for (const other of ['Amelie', 'Am\u00e9li', 'Ame\u0301', 'Am\u00e8lie', 'Ame\u0300lie', '']) {
    const { failures, result } = await shownCheck('H-069', () => [other]);
    assert.deepEqual(failures, ['review-name H-069: the value is not shown as typed'], JSON.stringify(other));
    assert.match(result, /^failed: the value is not shown as typed/);
  }
});

test('T-SEC-051: markup that is shown as text passes, escaped or changed markup and a missing value fail', async () => {
  const script = loadCorpus(CORPUS).find((e) => e.id === 'H-001').value;
  assert.equal((await shownCheck('H-001', () => [script])).result, 'shown as text');
  for (const shown of [['&lt;script&gt;window.__pwned=1&lt;/script&gt;'], ['window.__pwned=1'], ['<script>window.__pwned=1</scr'], [], ['', ' ']]) {
    const { failures } = await shownCheck('H-001', () => shown);
    assert.deepEqual(failures, ['review-name H-001: the value is not shown as typed'], JSON.stringify(shown));
  }
});

test('T-SEC-051: shownAsTyped normalises the page text to NFC and nothing else', () => {
  assert.equal(shownAsTyped([H069], 'Am\u00e9lie'), true);
  assert.equal(shownAsTyped(['x', `Hi ${H069}!`], 'Am\u00e9lie'), true);
  assert.equal(shownAsTyped(['Amelie'], 'Am\u00e9lie'), false);
  assert.equal(shownAsTyped(['AME\u0301LIE'], 'Am\u00e9lie'), false, 'case is not folded');
  assert.equal(shownAsTyped([], 'a'), false);
});
