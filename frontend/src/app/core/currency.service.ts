import { Injectable, signal } from '@angular/core';
import { CURRENCIES, Currency, DEFAULT_CURRENCY, STORAGE_KEYS, isCurrency, readStoredCurrency } from './storage';

export { CURRENCIES };
export type { Currency };

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

/** The display currency (F-PRICE-08): kept in kc.currency, checked on read, SGD when the stored value is not one of the five codes. */
@Injectable({ providedIn: 'root' })
export class CurrencyService {
  readonly choice = signal<Currency>(readStoredCurrency(storage()));

  /** A value that is not one of the five codes is ignored. */
  set(value: string): void {
    if (!isCurrency(value)) return;
    try {
      storage()?.setItem(STORAGE_KEYS.currency, value);
    } catch {
      /* storage blocked: the choice still applies to this page */
    }
    this.choice.set(value);
  }

  /** Back to SGD without writing a value (used after the visitor clears the stored data). */
  reset(): void {
    try {
      storage()?.removeItem(STORAGE_KEYS.currency);
    } catch {
      /* nothing stored that can be removed */
    }
    this.choice.set(DEFAULT_CURRENCY);
  }
}
