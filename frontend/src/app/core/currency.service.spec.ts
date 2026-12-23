import { TestBed } from '@angular/core/testing';
import { CurrencyService } from './currency.service';
import { STORAGE_KEYS } from './storage';

// F-PRICE-08 R3: kc.currency is validated on read (SPEC.md 5.10).
describe('F-PRICE-08 CurrencyService', () => {
  beforeEach(() => localStorage.clear());

  it('T-PRICE-037: every stored value that is not one of the five codes falls back to SGD', () => {
    for (const bad of ['XXX', 'usd', 'USD ', '', '<script>', 'SGD,USD', '1']) {
      localStorage.setItem(STORAGE_KEYS.currency, bad);
      TestBed.resetTestingModule();
      expect(TestBed.inject(CurrencyService).choice()).toBe('SGD');
    }
  });

  it('T-PRICE-036: each of the five codes is kept and read back', () => {
    for (const code of ['SGD', 'USD', 'EUR', 'GBP', 'JPY'] as const) {
      TestBed.resetTestingModule();
      TestBed.inject(CurrencyService).set(code);
      TestBed.resetTestingModule();
      expect(TestBed.inject(CurrencyService).choice()).toBe(code);
    }
  });

  it('T-PRICE-036: storage that refuses a write does not stop the choice from applying to the page', () => {
    const service = TestBed.inject(CurrencyService);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    service.set('EUR');
    expect(service.choice()).toBe('EUR');
    vi.restoreAllMocks();
  });
});
