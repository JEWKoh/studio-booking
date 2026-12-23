import { STORAGE_KEYS } from '../../core/storage';
import { Draft, validateDraft } from '../../core/validation/booking-validators';

/** What kc.draft.v1 held when it was read: nothing, a valid draft, or something that failed its schema and was removed (E_DRAFT_INVALID). */
export type DraftRead = { kind: 'none' } | { kind: 'ok'; draft: Draft } | { kind: 'discarded' };

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

/** The only code that touches kc.draft.v1 (SPEC.md 5.10, 6). BookingStore calls it; nothing else does. */
export function readDraft(): DraftRead {
  const store = storage();
  try {
    const raw = store?.getItem(STORAGE_KEYS.draft);
    if (raw == null) return { kind: 'none' };
    try {
      return { kind: 'ok', draft: validateDraft(JSON.parse(raw)) };
    } catch {
      removeDraft();
      return { kind: 'discarded' };
    }
  } catch {
    return { kind: 'none' }; // storage is blocked: the booking works for this page only
  }
}

export function writeDraft(draft: Draft): void {
  try {
    storage()?.setItem(STORAGE_KEYS.draft, JSON.stringify(draft));
  } catch {
    /* storage is full or blocked: the draft stays in the store for this page */
  }
}

export function removeDraft(): void {
  try {
    storage()?.removeItem(STORAGE_KEYS.draft);
  } catch {
    /* storage is blocked; nothing to remove */
  }
}
