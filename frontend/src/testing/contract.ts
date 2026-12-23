import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Tests run with the frontend folder as the working directory, so the contracts are one level up.
const contracts = (name: string): string => resolve(process.cwd(), '..', 'contracts', name);

export interface ContractRequest {
  description?: string;
  method: string;
  path: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: unknown;
}

export interface ContractResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

export const readContract = (name: string): unknown => JSON.parse(readFileSync(contracts(name), 'utf8'));
export const readExample = (name: string): { request: ContractRequest; response: ContractResponse } => ({
  request: readContract(`${name}.request.json`) as ContractRequest,
  response: readContract(`${name}.response.json`) as ContractResponse,
});

/** The examples of Part 2 (classes, health). Examples of later Parts are read by the tests of those Parts. */
export const CLASS_EXAMPLES = [
  'classes.list', 'classes.list-empty', 'classes.list-ordered', 'classes.list-truncated', 'classes.list-invalid',
  'classes.detail', 'classes.detail-not-found',
];
/** The examples of the sessions list (Part 3, F-SESS-01). */
export const SESSION_EXAMPLES = ['sessions.list', 'sessions.list-invalid', 'sessions.list-invalid-year'];
export const ERROR_EXAMPLES = [
  'errors.method-not-allowed', 'errors.unsupported-media-type', 'errors.malformed-json', 'errors.payload-too-large',
  'errors.internal', 'errors.busy',
];
/** The examples of Part 4 (F-PRICE-02, 05, 06, 07): the test of each group carries its own T-ID. */
export const QUOTE_EXAMPLES = ['quotes.ok', 'quotes.discount', 'quotes.invalid'];
export const APPLY_EXAMPLES = ['discounts.apply-ok', 'discounts.apply-invalid'];
export const RATES_EXAMPLES = ['exchange-rates.list'];
export const PRICE_CHANGED_EXAMPLES = ['quotes.price-changed'];
export const FIXED_NOW = new Date('2027-01-04T02:00:00Z');

/** Session facts depend on the day the data was made and a booking's reference and times on the moment it was made: compared by type only. */
const VOLATILE = new Set(['id', 'starts_at', 'seats_left', 'capacity', 'sold_out', 'quoted_at', 'reference', 'created_at', 'updated_at']);

/** Same keys and JSON types everywhere, the same values except the volatile session facts. Returns the differences. */
export function shapeDifferences(expected: unknown, actual: unknown, path = '$'): string[] {
  if (expected === null) return actual === null || typeof actual === 'object' ? [] : [`${path}: expected null or an object`];
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) return [`${path}: expected an array`];
    if (expected.length > 0 && actual.length === 0) return [`${path}: expected items`];
    return expected.length > 0 ? shapeDifferences(expected[0], actual[0], `${path}[0]`) : [];
  }
  if (typeof expected === 'object') {
    if (typeof actual !== 'object' || actual === null || Array.isArray(actual)) return [`${path}: expected an object`];
    const want = Object.keys(expected as object).sort();
    const got = Object.keys(actual as object).sort();
    if (want.join() !== got.join()) return [`${path}: keys ${want.join()} != ${got.join()}`];
    return want.flatMap((key) => {
      const e = (expected as Record<string, unknown>)[key];
      const a = (actual as Record<string, unknown>)[key];
      if (VOLATILE.has(key)) return typeof e === typeof a ? [] : [`${path}.${key}: type`];
      return shapeDifferences(e, a, `${path}.${key}`);
    });
  }
  return expected === actual ? [] : [`${path}: ${JSON.stringify(expected)} != ${JSON.stringify(actual)}`];
}

/** The property names of an interface in the generated client types: { name: required }. */
export function interfaceProps(generated: string, name: string): Record<string, boolean> {
  const block = new RegExp(`export interface ${name} \\{([\\s\\S]*?)\\n\\}`).exec(generated);
  if (!block) throw new Error(`interface ${name} is not in generated.ts`);
  const props: Record<string, boolean> = {};
  for (const line of block[1].split('\n')) {
    const m = /^ {2}(\w+)(\?)?:/.exec(line);
    if (m) props[m[1]] = m[2] !== '?';
  }
  return props;
}

/** Differences between an example object and the generated interface: unknown keys and missing required keys. */
export function driftFromInterface(generated: string, name: string, value: Record<string, unknown>): string[] {
  const props = interfaceProps(generated, name);
  const extra = Object.keys(value).filter((k) => !(k in props)).map((k) => `${name}: ${k} is not in the type`);
  const missing = Object.entries(props).filter(([k, required]) => required && !(k in value)).map(([k]) => `${name}: ${k} is missing`);
  return [...extra, ...missing];
}
