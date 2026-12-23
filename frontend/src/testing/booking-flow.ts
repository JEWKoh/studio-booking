import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { BookingApi } from '../app/core/api/booking-api';
import { SessionListItem } from '../app/core/api/generated';
import { readContract } from './contract';

/** One entry of contracts/hostile-inputs.json: a value and what the rules of SPEC.md 5.5 say about it. */
export interface HostileEntry {
  id: string;
  value: string;
  expect: { name: string; email: string; stored_name?: string };
}

/** The hostile corpus (NF-SEC-15) with the generated entries built the way the other component tests build them (capped at 2000 units). */
export function corpus(): HostileEntry[] {
  const raw = (readContract('hostile-inputs.json') as { entries: { id: string; value?: string; generate?: { repeat: string; times: number }; expect: HostileEntry['expect'] }[] }).entries;
  return raw.map((e) => ({ id: e.id, value: e.value ?? e.generate!.repeat.repeat(Math.min(e.generate!.times, 2000)), expect: e.expect }));
}

/** The first session of a class with room for the group, read from the demo API of the test bed. */
export async function openSession(slug = 'wheel-throwing-basics', seats = 2): Promise<SessionListItem> {
  const list = await firstValueFrom(TestBed.inject(BookingApi).listSessions({ class: slug, page_size: '100' }));
  const found = list.results.find((s) => s.seats_left >= seats && !s.sold_out);
  if (!found) throw new Error('no open session');
  return found;
}

export const stepUrl = (step: string, session: number, participants = 2, slug = 'wheel-throwing-basics'): string =>
  `/book/${step}?class=${slug}&session=${session}&participants=${participants}`;

/** Sets the value of a field the way typing or pasting does: the property, then an input event. */
export function typeInto(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

export const leave = (input: HTMLElement): void => void input.dispatchEvent(new Event('blur'));

export const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** The button or link with this visible text. */
export function byText<T extends HTMLElement>(root: ParentNode, selector: string, text: string): T {
  const found = Array.from(root.querySelectorAll<T>(selector)).find((e) => (e.textContent ?? '').trim() === text);
  if (!found) throw new Error(`no ${selector} with the text "${text}"`);
  return found;
}
