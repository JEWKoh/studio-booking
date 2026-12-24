import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { readExample } from '../../../testing/contract';
import { Quote } from '../../core/api/generated';
import { QuoteTable } from './quote-table';

// F-UX-08: the estimate line is written by the page from the quote's own numbers. It never prints the label of the exchange
// rates answer, and it says the same thing whether or not the rate is a sample (the flag no longer changes the words).
const ok = readExample('quotes.ok').response.body as Quote;
const display = (is_sample: boolean): NonNullable<Quote['display']> => ({ currency: 'USD', rate: '0.7400', rate_as_of: '2027-01-01', converted_total: '125.80', is_sample }) as NonNullable<Quote['display']>;

@Component({ selector: 'app-host', imports: [QuoteTable], template: '<app-quote-table [quote]="quote" />' })
class Host {
  quote: Quote = ok;
}

function render(quote: Quote): string {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.quote = quote;
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).querySelector('.price-estimate')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

describe('F-UX-08 estimate wording', () => {
  it.each([true, false])('T-UX-012: the estimate line says rates are set by the studio, for guidance only, and the studio charges SGD (is_sample %s)', (flag: boolean) => {
    const line = render({ ...ok, display: display(flag) });
    expect(line).toContain('Estimate: ');
    expect(line).toContain('Rates are set by the studio and are for guidance only. The studio charges SGD.');
    expect(line).not.toMatch(/SAMPLE RATES|not real|demo/i);
  });

  it('T-UX-012: with no display currency there is no estimate line', () => {
    expect(render({ ...ok, display: null })).toBe('');
  });
});
