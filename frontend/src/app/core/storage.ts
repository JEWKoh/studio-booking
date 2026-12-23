/** Browser storage (SPEC.md 5.10): the only keys the app writes, and validators for what is read back (NF-SEC-04). */
export const STORAGE_KEYS = {
  theme: 'kc.theme',
  currency: 'kc.currency',
  draft: 'kc.draft.v1',
  demo: 'kc.demo.v1',
} as const;

export const CURRENCIES = ['SGD', 'USD', 'EUR', 'GBP', 'JPY'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const DEFAULT_CURRENCY: Currency = 'SGD';

export const isCurrency = (value: unknown): value is Currency => typeof value === 'string' && (CURRENCIES as readonly string[]).includes(value);

/** The stored display currency, or the default when nothing valid is stored (the bad value is ignored, not trusted). */
export function readStoredCurrency(storage: Pick<Storage, 'getItem'> | null): Currency {
  try {
    const value = storage?.getItem(STORAGE_KEYS.currency);
    return isCurrency(value) ? value : DEFAULT_CURRENCY;
  } catch {
    return DEFAULT_CURRENCY;
  }
}
