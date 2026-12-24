import { readSrc } from '../../testing/files';
import { focusIsFree } from './focus';

describe('F-SHELL-06 the focus is not moved from a control the visitor has reached', () => {
  it('T-SHELL-021: focusIsFree is true for nothing, the body, the same element and an element that left the document, false for another one', () => {
    const before = document.createElement('a');
    const other = document.createElement('input');
    document.body.append(before, other);
    before.href = '#x';
    before.focus();
    expect(focusIsFree(document, before)).toBe(true); // still on the remembered element
    other.focus();
    expect(focusIsFree(document, before)).toBe(false); // the visitor moved on
    other.blur();
    expect(focusIsFree(document, before)).toBe(true); // body
    expect(focusIsFree(document, null)).toBe(true);
    const fake = (activeElement: Element | null) => ({ activeElement, body: document.body, documentElement: document.documentElement }) as Document;
    expect(focusIsFree(fake(document.createElement('input')), before)).toBe(true); // an element that is not in the document
    expect(focusIsFree(fake(null), before)).toBe(true);
    before.remove();
    other.remove();
  });

  it('T-SHELL-022: the announcer, the manage page and the error page ask focusIsFree before they move the focus after an answer', () => {
    expect(readSrc('app/core/route-announcer.ts')).toMatch(/focusIsFree\(doc, before\)\) focusHeading\(doc\)/);
    expect(readSrc('app/features/manage/manage-page.ts').match(/focusIsFree\(/g)?.length).toBeGreaterThanOrEqual(2);
    expect(readSrc('app/error-page.ts')).toMatch(/focusIsFree\(/);
  });
});
