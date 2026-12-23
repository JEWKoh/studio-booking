import { computed } from '@angular/core';
import { getState, patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { WHOLE, isSlug } from '../../core/api/class-query';
import { Booking, Quote } from '../../core/api/generated';
import type { Draft } from '../../core/validation/booking-validators';
import { readDraft, removeDraft, writeDraft } from './draft-storage';

/** The draft notice: a stored draft was put back, or it failed its schema and was removed (F-BOOK-07). */
export type DraftNotice = 'none' | 'restored' | 'discarded';

export interface BookingState {
  classSlug: string;
  session: number | null;
  participants: number;
  name: string;
  email: string;
  idempotencyKey: string;
  quote: Quote | null;
  notice: DraftNotice;
  /** The result of a successful create. Held in memory for the confirmation page, never stored. */
  booking: Booking | null;
}

const HEX = '0123456789abcdef';

/** A version 4 UUID in lower case from the browser's random source (SPEC.md 5.5, Idempotency-Key). */
function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => HEX[b >> 4] + HEX[b & 15]).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const initial = (): BookingState => ({ classSlug: '', session: null, participants: 1, name: '', email: '', idempotencyKey: newKey(), quote: null, notice: 'none', booking: null });

const looksLikeEmail = (text: string): boolean => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text.trim());

/** What the draft holds, when it holds anything worth keeping. */
function draftOf(state: BookingState): Draft | null {
  const empty = state.classSlug === '' && state.session === null && state.name === '' && state.email === '' && state.quote === null;
  if (empty) return null;
  return { version: 1, class: state.classSlug, session: state.session, participants: state.participants, name: state.name, email: state.email, key: state.idempotencyKey, quote: state.quote };
}

/**
 * The booking draft (SPEC.md 6): the one owner of the details, the quote and the idempotency key. State is read-only signals; every
 * change is a named method, and each one writes kc.draft.v1 after it. The store never reads the router: the URL reaches it only
 * through `syncFromUrl` (NF-ST-01). The draft is read once, when the store is created.
 */
export const BookingStore = signalStore(
  { providedIn: 'root' },
  withState<BookingState>(initial()),
  withComputed(({ classSlug, session, name, email }) => {
    const hasSelection = computed(() => classSlug() !== '' && session() !== null);
    const detailsComplete = computed(() => name().trim() !== '' && looksLikeEmail(email()));
    return {
      hasSelection,
      detailsComplete,
      /** The step a visitor who skipped ahead is sent to: the first one whose requirement is not met yet. */
      firstOpenStep: computed<'time' | 'details' | 'review'>(() => (!hasSelection() ? 'time' : !detailsComplete() ? 'details' : 'review')),
    };
  }),
  withMethods((store) => {
    const save = () => {
      const draft = draftOf(getState(store));
      if (draft) writeDraft(draft);
      else removeDraft();
    };
    return {
      /**
       * Reads the class, session and participants of a step URL (SPEC.md 5.11). A value that breaks its rule becomes its default. A URL
       * that holds none of the three changes nothing. A different choice drops the old quote and the finished booking and gets a new key.
       */
      syncFromUrl(params: { get(name: string): string | null }): void {
        const raw = { classSlug: params.get('class'), session: params.get('session'), participants: params.get('participants') };
        if (raw.classSlug === null && raw.session === null && raw.participants === null) return;
        const next = {
          classSlug: raw.classSlug !== null && isSlug(raw.classSlug) ? raw.classSlug : '',
          session: raw.session !== null && WHOLE.test(raw.session) && Number(raw.session) >= 1 ? Number(raw.session) : null,
          participants: raw.participants !== null && /^[1-4]$/.test(raw.participants) ? Number(raw.participants) : 1,
        };
        const same = next.classSlug === store.classSlug() && next.session === store.session() && next.participants === store.participants();
        if (same) return;
        patchState(store, { ...next, quote: null, booking: null, idempotencyKey: newKey() });
        save();
      },
      setDetails(details: { name: string; email: string }): void {
        patchState(store, { name: details.name, email: details.email });
        save();
      },
      setQuote(quote: Quote | null): void {
        patchState(store, { quote });
        save();
      },
      /** A booking was made: the draft is removed, the details are dropped and the result is held for the confirmation page. */
      complete(booking: Booking): void {
        patchState(store, { ...initial(), booking });
        removeDraft();
      },
      /** Removes the draft and empties the form (F-BOOK-07). */
      startOver(): void {
        patchState(store, initial());
        removeDraft();
      },
      dismissNotice(): void {
        patchState(store, { notice: 'none' });
      },
    };
  }),
  withHooks({
    onInit(store) {
      const read = readDraft();
      if (read.kind === 'discarded') patchState(store, { notice: 'discarded' });
      else if (read.kind === 'ok') {
        const { draft } = read;
        patchState(store, { classSlug: draft.class, session: draft.session, participants: draft.participants, name: draft.name, email: draft.email, idempotencyKey: draft.key, quote: draft.quote, notice: 'restored' });
      }
    },
  }),
);
