import { readContract, readExample } from '../../../testing/contract';
import { ApiError } from '../api/api-error';
import { readStoredCurrency } from '../storage';
import { validateClassDetail, validateClassList, validateHealth, validateProblem } from './validators';

// NF-SEC-04: hand-written validators for API responses and storage (D-14).
type Body = Record<string, unknown>;
type ListBody = Body & { results: Body[] };
type DetailBody = Body & { sessions: Body[] };
const listBody = () => structuredClone(readExample('classes.list').response.body) as ListBody;
const detailBody = () => structuredClone(readExample('classes.detail').response.body) as DetailBody;
const codeOf = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    return (error as ApiError).code;
  }
  return 'passed';
};

describe('response validators', () => {
  it.each(['classes.list', 'classes.list-empty', 'classes.list-ordered', 'classes.list-truncated'])('T-SEC-015: %s passes', (name) => {
    expect(validateClassList(readExample(name).response.body)).toEqual(readExample(name).response.body);
  });

  it('T-SEC-015: the class detail and health examples pass', () => {
    expect(validateClassDetail(readExample('classes.detail').response.body)).toEqual(readExample('classes.detail').response.body);
    expect(validateHealth(readExample('health.ok').response.body)).toEqual({ status: 'ok', database: 'ok' });
  });

  it('T-SEC-015: every error example of contracts/ passes the problem validator', () => {
    const names = [
      'classes.detail-not-found', 'classes.list-invalid', 'errors.method-not-allowed', 'errors.unsupported-media-type', 'errors.malformed-json',
      'errors.payload-too-large', 'errors.internal', 'errors.busy', 'errors.rate-limit',
    ];
    for (const name of names) expect(codeOf(() => validateProblem(readExample(name).response.body))).toBe('passed');
  });

  it('T-SEC-013: a number where the price string belongs is E_BAD_RESPONSE', () => {
    const body = listBody();
    body.results[0]['price_per_person'] = 85;
    expect(codeOf(() => validateClassList(body))).toBe('E_BAD_RESPONSE');
  });

  it.each([
    ['a missing slug', (b: ListBody) => delete b.results[0]['slug']],
    ['a level that does not exist', (b: ListBody) => (b.results[0]['level'] = 'expert')],
    ['a price with one digit', (b: ListBody) => (b.results[0]['price_per_person'] = '85.0')],
    ['tags that are not text', (b: ListBody) => (b.results[0]['tags'] = [1])],
    ['an instant without Z', (b: ListBody) => ((b.results[0]['next_session'] as Body)['starts_at'] = '2027-01-05T10:00:00+08:00')],
    ['a count as text', (b: ListBody) => (b['count'] = '1')],
    ['results that are not a list', (b: ListBody) => (b['results'] = {} as never)],
    ['a next link that is a number', (b: ListBody) => (b['next'] = 3)],
    ['no applied block', (b: ListBody) => delete b['applied']],
  ])('T-SEC-013: %s is E_BAD_RESPONSE', (_name, mutate) => {
    const body = listBody();
    mutate(body);
    expect(codeOf(() => validateClassList(body))).toBe('E_BAD_RESPONSE');
  });

  it.each([
    ['a session without seats_left', (b: DetailBody) => delete b.sessions[0]['seats_left']],
    ['sold_out as text', (b: DetailBody) => (b.sessions[0]['sold_out'] = 'no')],
    ['min_age as text', (b: DetailBody) => (b['min_age'] = '16')],
    ['no sessions list', (b: DetailBody) => delete (b as Body)['sessions']],
  ])('T-SEC-013: a class detail with %s is E_BAD_RESPONSE', (_name, mutate) => {
    const body = detailBody();
    mutate(body);
    expect(codeOf(() => validateClassDetail(body))).toBe('E_BAD_RESPONSE');
  });

  it.each([null, undefined, 'x', 1, [], { status: 'ok' }, { status: 'ok', database: 3 }])('T-SEC-013: %j is not a health answer', (value) => {
    expect(codeOf(() => validateHealth(value))).toBe('E_BAD_RESPONSE');
  });

  it('T-SEC-013: a problem needs type, title, status, detail and a known code', () => {
    const good = readExample('errors.malformed-json').response.body as Body;
    for (const key of ['type', 'title', 'status', 'detail', 'code']) {
      const copy = { ...good };
      delete copy[key];
      expect(codeOf(() => validateProblem(copy))).toBe('E_BAD_RESPONSE');
    }
    expect(codeOf(() => validateProblem({ ...good, code: 'E_NETWORK' }))).toBe('E_BAD_RESPONSE');
  });

  it('T-SEC-006: text is returned as typed, never escaped or stripped', () => {
    const hostile = '<script>window.__pwned=1</script> & "quotes"';
    const body = listBody();
    body.results[0]['title'] = hostile;
    expect(validateClassList(body).results[0].title).toBe(hostile);
  });

  it('T-SEC-006: the validators keep every value of the hostile corpus as text', () => {
    const corpus = readContract('hostile-inputs.json') as { entries: { value?: string }[] };
    for (const entry of corpus.entries.filter((e) => e.value !== undefined)) {
      const body = listBody();
      body.results[0]['summary'] = entry.value;
      expect(validateClassList(body).results[0].summary).toBe(entry.value);
    }
  });
});

describe('storage validators', () => {
  beforeEach(() => localStorage.clear());

  it('T-SEC-014: kc.currency holding BTC is ignored and the default is used', () => {
    localStorage.setItem('kc.currency', 'BTC');
    expect(readStoredCurrency(localStorage)).toBe('SGD');
  });

  it.each(['', 'sgd', 'USD ', '{"a":1}', '<script>', 'SGDX'])('T-SEC-014: kc.currency holding %j is ignored', (value) => {
    localStorage.setItem('kc.currency', value);
    expect(readStoredCurrency(localStorage)).toBe('SGD');
  });

  it.each(['SGD', 'USD', 'EUR', 'GBP', 'JPY'])('T-SEC-015: kc.currency holding %s is used', (code) => {
    localStorage.setItem('kc.currency', code);
    expect(readStoredCurrency(localStorage)).toBe(code);
  });

  it('T-SEC-014: no value means the default', () => {
    expect(readStoredCurrency(localStorage)).toBe('SGD');
    expect(readStoredCurrency(null)).toBe('SGD');
  });
});
