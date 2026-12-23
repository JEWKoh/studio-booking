import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface Part {
  text: string;
  match: boolean;
}

/** Splits `text` at the places where `query` occurs, ignoring case. The parts joined are always equal to `text`. */
export function splitMatches(text: string, query: string): Part[] {
  const needle = query.toLowerCase();
  const haystack = text.toLowerCase();
  // Some characters change length when lower-cased; then the positions would not fit, so nothing is highlighted.
  if (needle === '' || haystack.length !== text.length) return [{ text, match: false }];
  const parts: Part[] = [];
  let from = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, from)) {
    if (at > from) parts.push({ text: text.slice(from, at), match: false });
    parts.push({ text: text.slice(at, at + needle.length), match: true });
    from = at + needle.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: false });
  return parts.length > 0 ? parts : [{ text, match: false }];
}

/** Text with the match in a span. Built from text nodes and spans, never from HTML (F-SRCH-05, NF-SEC-02). */
@Component({
  selector: 'app-highlight',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (part of parts(); track $index) {@if (part.match) {<span class="match">{{ part.text }}</span>} @else {<ng-container>{{ part.text }}</ng-container>}}`,
})
export class Highlight {
  readonly text = input.required<string>();
  readonly query = input('');
  protected readonly parts = computed(() => splitMatches(this.text(), this.query()));
}
