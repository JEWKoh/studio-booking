import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { byText, corpus, leave, openSession, stepUrl, typeInto } from '../../../testing/booking-flow';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { BookingStore } from './booking-store';

// F-BOOK-08 (step 2), NF-A11Y-08 (form accessibility), NF-FE-05 (input types, no truncation, paste) and NF-SEC-17 (corpus in the form).
async function openDetails() {
  const app = await openApp('/classes');
  const session = await openSession();
  await app.router.navigateByUrl(stepUrl('details', session.id));
  await app.fixture.whenStable();
  const el = app.el;
  const name = el.querySelector<HTMLInputElement>('#details-name')!;
  const email = el.querySelector<HTMLInputElement>('#details-email')!;
  const settle = () => app.fixture.whenStable();
  return { ...app, session, name, email, settle, store: TestBed.inject(BookingStore) };
}
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('F-BOOK-08 step 2 details form', () => {
  beforeEach(() => resetBrowserState());

  it('T-BOOK-039: an empty name shows "Enter your name" after the field is left, linked by aria-describedby', async () => {
    const { name, el, settle } = await openDetails();
    leave(name);
    await settle();
    const error = el.querySelector('#details-name-error');
    expect(text(error)).toContain('Enter your name');
    expect(name.getAttribute('aria-describedby')!.split(' ')).toContain('details-name-error');
    expect(name.getAttribute('aria-invalid')).toBe('true');
  });

  it('T-BOOK-040: no error shows while the visitor types the first time, then it shows after the field is left', async () => {
    const { email, el, settle } = await openDetails();
    typeInto(email, 'a');
    await settle();
    expect(el.querySelector('#details-email-error')).toBeNull();
    expect(email.getAttribute('aria-invalid')).not.toBe('true');
    leave(email);
    await settle();
    expect(text(el.querySelector('#details-email-error'))).toContain('Enter an e-mail like name@example.com');
    typeInto(email, 'a@example.com');
    await settle();
    expect(el.querySelector('#details-email-error')).toBeNull();
  });

  it('T-BOOK-041: submitting an invalid form puts focus on the error summary, whose items link to the fields', async () => {
    const { el, settle, router } = await openDetails();
    byText<HTMLButtonElement>(el, 'button', 'Review booking').click();
    await settle();
    const summary = el.querySelector<HTMLElement>('#details-summary')!;
    expect(summary).not.toBeNull();
    expect(document.activeElement).toBe(summary);
    const links = Array.from(summary.querySelectorAll('a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#details-name', '#details-email']);
    expect(text(summary)).toContain('Enter your name');
    expect(router.url).toContain('/book/details');
    links[0].click();
    await settle();
    expect(document.activeElement).toBe(el.querySelector('#details-name'));
    expect(router.url).toContain('/book/details');
  });

  it('T-BOOK-042: every field has a visible label, and the name and e-mail fields have the right tokens', async () => {
    const { el, name, email } = await openDetails();
    for (const input of [name, email]) {
      const label = el.querySelector(`label[for="${input.id}"]`);
      expect(text(label)).not.toBe('');
    }
    expect(text(el.querySelector('label[for="details-name"]'))).toBe('Full name');
    expect(text(el.querySelector('label[for="details-email"]'))).toBe('E-mail address');
    expect([name.type, name.getAttribute('autocomplete')]).toEqual(['text', 'name']);
    expect([email.type, email.getAttribute('autocomplete'), email.getAttribute('inputmode')]).toEqual(['email', 'email', 'email']);
  });

  it('T-BOOK-043: valid details continue to step 3 with the choice kept in the URL and the details in the store', async () => {
    const { el, name, email, settle, router, store, session } = await openDetails();
    typeInto(name, '  Mei Tan ');
    typeInto(email, 'mei.tan@example.com');
    byText<HTMLButtonElement>(el, 'button', 'Review booking').click();
    await settle();
    expect(router.url.split('?')[0]).toBe('/book/review');
    expect(router.url).toContain(`session=${session.id}`);
    expect([store.name(), store.email()]).toEqual(['Mei Tan', 'mei.tan@example.com']);
  });

  it('T-BOOK-043: the typed details come back when the visitor returns to step 2', async () => {
    const { name, email, router, session, fixture } = await openDetails();
    typeInto(name, 'Mei Tan');
    typeInto(email, 'mei.tan@example.com');
    await router.navigateByUrl(stepUrl('time', session.id));
    await router.navigateByUrl(stepUrl('details', session.id));
    await fixture.whenStable();
    const again = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#details-name')!;
    expect(again.value).toBe('Mei Tan');
  });
});

describe('NF-A11Y-08 step 2 accessibility', () => {
  beforeEach(() => resetBrowserState());

  it('T-A11Y-013: the instructions come before the first field and the fields point to their hints', async () => {
    const { el, name, email } = await openDetails();
    const instructions = el.querySelector('#details-instructions')!;
    expect(text(instructions)).not.toBe('');
    expect(instructions.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(el.querySelector('form')!.contains(instructions)).toBe(false);
    for (const input of [name, email]) for (const id of input.getAttribute('aria-describedby')!.split(' ')) expect(el.querySelector(`#${id}`)).not.toBeNull();
  });

  it('T-A11Y-014: an invalid field has aria-invalid and aria-describedby pointing to the text of its error', async () => {
    const { el, email, settle } = await openDetails();
    typeInto(email, 'not an e-mail');
    leave(email);
    await settle();
    expect(email.getAttribute('aria-invalid')).toBe('true');
    const ids = email.getAttribute('aria-describedby')!.split(' ');
    const error = ids.map((id) => el.querySelector(`#${id}`)).find((e) => (e?.textContent ?? '').includes('e-mail like'));
    expect(error).toBeTruthy();
  });
});

describe('NF-FE-05 step 2 input rules', () => {
  beforeEach(() => resetBrowserState());

  it('T-FE-009: the fields have the expected type, autocomplete, inputmode and no maxlength', async () => {
    const { name, email } = await openDetails();
    expect([name.type, name.getAttribute('autocomplete'), name.getAttribute('inputmode')]).toEqual(['text', 'name', 'text']);
    expect([email.type, email.getAttribute('autocomplete'), email.getAttribute('inputmode'), email.getAttribute('spellcheck')]).toEqual(['email', 'email', 'email', 'false']);
    expect(name.hasAttribute('maxlength')).toBe(false);
    expect(email.hasAttribute('maxlength')).toBe(false);
  });

  it('T-FE-010: paste is not blocked and the pasted text is accepted', async () => {
    const { email, name, el, settle } = await openDetails();
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    email.dispatchEvent(paste);
    expect(paste.defaultPrevented).toBe(false);
    expect(email.getAttribute('onpaste')).toBeNull();
    typeInto(email, 'pasted.person@example.org');
    typeInto(name, 'Pasted Person');
    leave(email);
    await settle();
    expect(email.value).toBe('pasted.person@example.org');
    expect(el.querySelector('#details-email-error')).toBeNull();
  });

  it('T-FE-011: a name of 100 characters is kept whole and an error names the limit of 80', async () => {
    const { name, el, settle } = await openDetails();
    const long = 'N'.repeat(100);
    typeInto(name, long);
    leave(name);
    await settle();
    expect(name.value).toBe(long);
    expect(text(el.querySelector('#details-name-error'))).toContain('80');
    expect(name.getAttribute('aria-invalid')).toBe('true');
  });

  it('T-FE-011: a name of exactly 80 characters is accepted', async () => {
    const { name, el, settle } = await openDetails();
    typeInto(name, 'N'.repeat(80));
    leave(name);
    await settle();
    expect(el.querySelector('#details-name-error')).toBeNull();
  });
});

describe('NF-SEC-17 the corpus in the details form', () => {
  beforeEach(() => resetBrowserState());

  it.each(corpus().map((e) => [e.id, e]))('T-SEC-048: corpus %s in the name field is shown as text and decided by the rules of SPEC.md 5.5', async (_id, entry) => {
    const { name, email, el, settle, router, store } = await openDetails();
    typeInto(name, entry.value);
    typeInto(email, 'mei.tan@example.com');
    const typed = name.value;
    byText<HTMLButtonElement>(el, 'button', 'Review booking').click();
    await settle();
    expect(el.querySelector('script, img, iframe, object, embed, svg:not(.status-icon)')).toBeNull();
    expect((window as unknown as Record<string, unknown>)['__pwned']).toBeUndefined();
    if (typed === entry.value && entry.expect.name === 'E_VALIDATION') {
      expect(router.url).toContain('/book/details');
      expect(el.querySelector('#details-name-error')).not.toBeNull();
      expect(name.value).toBe(entry.value);
    } else if (typed === entry.value) {
      expect(router.url).toContain('/book/review');
      expect(store.name()).toBe(entry.expect.stored_name);
    }
  });

  it.each(corpus().map((e) => [e.id, e]))('T-SEC-048: corpus %s in the e-mail field is decided by the rules of SPEC.md 5.5', async (_id, entry) => {
    const { name, email, el, settle, router } = await openDetails();
    typeInto(name, 'Mei Tan');
    typeInto(email, entry.value);
    const typed = email.value;
    byText<HTMLButtonElement>(el, 'button', 'Review booking').click();
    await settle();
    expect(el.querySelector('script, img, iframe, object, embed, svg:not(.status-icon)')).toBeNull();
    if (typed === entry.value) expect(router.url.includes('/book/review')).toBe(entry.expect.email !== 'E_VALIDATION');
  });
});

describe('F-BOOK-08 the page needs a choice first', () => {
  beforeEach(() => resetBrowserState());

  it('T-BOOK-043: without a choice the guard sends the visitor to step 1', async () => {
    const { router, fixture } = await openApp('/book/details');
    await fixture.whenStable();
    expect(TestBed.inject(Router).url.split('?')[0]).toBe('/book/time');
    expect(router.url).not.toContain('details');
  });
});
