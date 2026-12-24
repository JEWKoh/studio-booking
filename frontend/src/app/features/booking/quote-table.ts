import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Quote } from '../../core/api/generated';
import { formatAmount, formatDateOnly, priceText } from '../../core/format';

/** The server's price breakdown as a table, with the converted estimate under it when the quote has one (F-PRICE-09, UIUX.md 4.7). */
@Component({
  selector: 'app-quote-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (quote(); as q) {
    <table class="price-table" role="table">
      <caption>Price breakdown</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">Price per person (SGD)</th>
          <th scope="col" role="columnheader">People</th>
          <th scope="col" role="columnheader">Subtotal (SGD)</th>
          <th scope="col" role="columnheader">Discount (SGD)</th>
          <th scope="col" role="columnheader">Total (SGD)</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        <tr role="row">
          <td role="cell" data-label="Price per person (SGD)">{{ amount(q.unit_price) }}</td>
          <td role="cell" data-label="People">{{ q.participants }}</td>
          <td role="cell" data-label="Subtotal (SGD)">{{ amount(q.subtotal) }}</td>
          <td role="cell" data-label="Discount (SGD)">{{ discount(q) }}</td>
          <td role="cell" data-label="Total (SGD)">{{ amount(q.total) }}</td>
        </tr>
      </tbody>
    </table>
    @if (q.display; as d) {
      <p class="price-estimate">
        Estimate: {{ money(d.converted_total, d.currency) }} at {{ d.rate }} {{ d.currency }} for 1 SGD on {{ day(d.rate_as_of) }}.
        Rates are set by the studio and are for guidance only. The studio charges SGD.
      </p>
    }
  }`,
})
export class QuoteTable {
  readonly quote = input.required<Quote | null>();

  protected amount = (value: string): string => formatAmount(value, 'SGD');
  protected money = (value: string, currency: string): string => priceText(currency, value);
  protected day = formatDateOnly;
  protected discount = (q: Quote): string => (q.discount_amount === '0.00' ? this.amount(q.discount_amount) : `-${this.amount(q.discount_amount)}`);
}
