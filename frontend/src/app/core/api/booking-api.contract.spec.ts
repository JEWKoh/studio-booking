import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { CLASS_EXAMPLES, ERROR_EXAMPLES, FIXED_NOW, SESSION_EXAMPLES, readExample, shapeDifferences } from '../../../testing/contract';
import { ApiError } from './api-error';
import { BookingApi } from './booking-api';
import { DEMO_OPTIONS, DemoBookingApi } from './demo-booking-api';
import { HttpBookingApi } from './http-booking-api';

// F-API-02: both implementations of BookingApi answer the same examples of contracts/ (T-API-009).
type Call = (api: BookingApi) => Promise<unknown>;

function callFor(request: { path: string; query?: Record<string, string> }): Call {
  const detail = /^\/api\/v1\/classes\/([^/]+)\/$/.exec(request.path);
  if (request.path === '/api/v1/classes/') return (api) => firstValueFrom(api.listClasses(request.query ?? {}));
  if (detail) return (api) => firstValueFrom(api.getClass(detail[1]));
  if (request.path === '/api/v1/sessions/') return (api) => firstValueFrom(api.listSessions(request.query ?? {}));
  if (request.path === '/api/v1/health/') return (api) => firstValueFrom(api.health());
  throw new Error(`no BookingApi method for ${request.path}`);
}

async function failureOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error('the call did not fail');
}

function demoApi(): BookingApi {
  TestBed.configureTestingModule({ providers: [{ provide: DEMO_OPTIONS, useValue: { now: () => FIXED_NOW } }, DemoBookingApi] });
  return TestBed.inject(DemoBookingApi);
}

function httpApi() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), HttpBookingApi] });
  return { api: TestBed.inject(HttpBookingApi) as BookingApi, http: TestBed.inject(HttpTestingController) };
}

const answers = (name: string) => {
  const { request, response } = readExample(name);
  return { request, response, call: callFor(request) };
};

describe('F-API-02 shared contract', () => {
  beforeEach(() => localStorage.clear());
  const names = [...CLASS_EXAMPLES, 'health.ok', ...SESSION_EXAMPLES];

  describe.each(names)('%s', (name) => {
    it('T-CAT-010: HttpBookingApi answers the example', async () => {
      const { request, response, call } = answers(name);
      const { api, http } = httpApi();
      const result = call(api);
      const sent = http.expectOne((r) => r.url === request.path);
      expect(sent.request.method).toBe('GET');
      expect(Object.fromEntries(sent.request.params.keys().map((k) => [k, sent.request.params.get(k)]))).toEqual(request.query ?? {});
      sent.flush(response.body as never, { status: response.status, statusText: 'x', headers: response.headers });
      if (response.status < 300) {
        expect(await result).toEqual(response.body);
      } else {
        const error = await failureOf(result);
        expect(error.code).toBe((response.body as { code: string }).code);
        expect(error.status).toBe(response.status);
      }
      http.verify();
    });

    it('T-CAT-015: DemoBookingApi answers the example', async () => {
      const { response, call } = answers(name);
      const api = demoApi();
      if (response.status < 300) {
        expect(shapeDifferences(response.body, await call(api))).toEqual([]);
      } else {
        const error = await failureOf(call(api));
        expect(error.code).toBe((response.body as { code: string }).code);
        expect(error.status).toBe(response.status);
        expect(error.errors.map((e) => e.field)).toEqual(((response.body as { errors?: { field: string }[] }).errors ?? []).map((e) => e.field));
      }
    });
  });

  it('T-API-009: both implementations are run over the same list of examples', () => {
    expect(names.length).toBe(CLASS_EXAMPLES.length + 1 + SESSION_EXAMPLES.length);
    for (const name of names) expect(() => callFor(readExample(name).request)).not.toThrow();
  });

  it.each(ERROR_EXAMPLES)('T-API-008: HttpBookingApi turns %s into the ApiError of its code', async (name) => {
    const { response } = readExample(name);
    const { api, http } = httpApi();
    const result = failureOf(firstValueFrom(api.health()));
    http.expectOne('/api/v1/health/').flush(response.body as never, { status: response.status, statusText: 'x', headers: response.headers });
    const error = await result;
    expect(error.code).toBe((response.body as { code: string }).code);
    expect(error.status).toBe(response.status);
    expect(error.message).toBe((response.body as { detail: string }).detail);
  });

  it('T-API-001: the health example is the same for both implementations', async () => {
    const { response } = readExample('health.ok');
    expect(await firstValueFrom(demoApi().health())).toEqual(response.body);
  });

  it('T-API-002: an unknown route is an E_NOT_FOUND problem for HttpBookingApi', async () => {
    const { api, http } = httpApi();
    const result = failureOf(firstValueFrom(api.listClasses({})));
    http.expectOne('/api/v1/classes/').flush(
      { type: '/problems/not-found', title: 'Not found', status: 404, detail: 'We could not find that.', code: 'E_NOT_FOUND' },
      { status: 404, statusText: 'x', headers: { 'Content-Type': 'application/problem+json' } },
    );
    expect((await result).code).toBe('E_NOT_FOUND');
  });
});

describe('F-API-02 wrong shapes and transport failures', () => {
  const list = () => readExample('classes.list').response.body as { results: Record<string, unknown>[] };

  it('T-API-011: a response with a missing field is E_BAD_RESPONSE', async () => {
    const body = structuredClone(list());
    delete body.results[0]['price_per_person'];
    const { api, http } = httpApi();
    const result = failureOf(firstValueFrom(api.listClasses({})));
    http.expectOne('/api/v1/classes/').flush(body);
    expect((await result).code).toBe('E_BAD_RESPONSE');
  });

  it.each([null, 'text', 42, [], {}])('T-API-011: the body %j is E_BAD_RESPONSE', async (body) => {
    const { api, http } = httpApi();
    const result = failureOf(firstValueFrom(api.health()));
    http.expectOne('/api/v1/health/').flush(body as never);
    expect((await result).code).toBe('E_BAD_RESPONSE');
  });

  it('T-API-011: an error status without a problem body is E_BAD_RESPONSE', async () => {
    const { api, http } = httpApi();
    const result = failureOf(firstValueFrom(api.health()));
    http.expectOne('/api/v1/health/').flush('<html>Bad gateway</html>', { status: 502, statusText: 'Bad Gateway' });
    const error = await result;
    expect(error.code).toBe('E_BAD_RESPONSE');
    expect(error.status).toBe(502);
  });

  it('T-API-011: a problem body with an unknown code is E_BAD_RESPONSE', async () => {
    const { api, http } = httpApi();
    const result = failureOf(firstValueFrom(api.health()));
    http.expectOne('/api/v1/health/').flush(
      { type: '/problems/x', title: 'x', status: 400, detail: 'x', code: 'E_MADE_UP' },
      { status: 400, statusText: 'x' },
    );
    expect((await result).code).toBe('E_BAD_RESPONSE');
  });

  it('T-API-011: no answer at all is E_NETWORK, and E_OFFLINE when the browser is offline', async () => {
    const { api, http } = httpApi();
    const first = failureOf(firstValueFrom(api.health()));
    http.expectOne('/api/v1/health/').error(new ProgressEvent('error'));
    expect((await first).code).toBe('E_NETWORK');
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const second = failureOf(firstValueFrom(api.health()));
    http.expectOne('/api/v1/health/').error(new ProgressEvent('error'));
    expect((await second).code).toBe('E_OFFLINE');
    vi.restoreAllMocks();
  });

  it('T-API-011: DemoBookingApi refuses a seed with a wrong shape', async () => {
    const seed = structuredClone(JSON.parse(JSON.stringify(readExample('classes.list').response.body)));
    TestBed.configureTestingModule({ providers: [{ provide: DEMO_OPTIONS, useValue: { now: () => FIXED_NOW, seed } }, DemoBookingApi] });
    expect((await failureOf(firstValueFrom(TestBed.inject(DemoBookingApi).listClasses({})))).code).toBe('E_BAD_RESPONSE');
  });

  it('T-SEC-013: a classes response where price_per_person is a number is E_BAD_RESPONSE', async () => {
    const body = structuredClone(list());
    body.results[0]['price_per_person'] = 85;
    const { api, http } = httpApi();
    const result = failureOf(firstValueFrom(api.listClasses({ q: 'wheel' })));
    http.expectOne((r) => r.url === '/api/v1/classes/').flush(body);
    expect((await result).code).toBe('E_BAD_RESPONSE');
  });

  it.each(['A B', 'A%20B', 'UPPER', 'a--b', '../admin', '<script>', 'x'.repeat(61), ''])(
    'T-CAT-014: HttpBookingApi answers E_NOT_FOUND without a request for the bad slug %j',
    async (slug) => {
      const { api, http } = httpApi();
      expect((await failureOf(firstValueFrom(api.getClass(slug)))).code).toBe('E_NOT_FOUND');
      http.verify();
    },
  );
});
