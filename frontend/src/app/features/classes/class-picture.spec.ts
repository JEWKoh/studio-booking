import { TestBed } from '@angular/core/testing';
import { allCss, readSrc } from '../../../testing/files';
import { PICTURES } from '../../core/validation/validators';
import { ClassPicture, PICTURE_ALT } from './class-picture';

const source = readSrc('app/features/classes/class-picture.ts');
// Colour values: hex, functions and the named colours a drawing might use. Only currentColor and var(--c-*) are allowed.
const COLOUR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|lab|color)\(|\b(?:black|white|red|green|blue|brown|orange|gray|grey|yellow|tan|beige)\b/i;
const paints = (text: string) => Array.from(text.matchAll(/\b(?:fill|stroke)="([^"]*)"/g), (m) => m[1]);

describe('NF-DM-07 pictures and icons', () => {
  it('T-DM-015: the pictures hold no colour value, only currentColor and token variables', () => {
    expect(source).not.toMatch(COLOUR);
    const all = paints(source);
    expect(all.length).toBeGreaterThan(0);
    // Part 9b: --tint-deep is the glaze variable of the class; the rules [data-tint] map it to the --c-deep-* tokens (T-VIS-032).
    for (const value of all) expect(value).toMatch(/^(none|currentColor|var\(--c-[a-z0-9-]+\)|var\(--tint-deep\))$/);
  });

  it.each(PICTURES)('T-DM-015: the drawing %s has only token paints when rendered', (name: string) => {
    const fixture = TestBed.createComponent(ClassPicture);
    fixture.componentRef.setInput('picture', name);
    fixture.detectChanges();
    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg')!;
    expect(svg).not.toBeNull();
    const painted = Array.from(svg.querySelectorAll('[fill], [stroke]'));
    expect(painted.length).toBeGreaterThan(0);
    for (const shape of painted) {
      for (const value of [shape.getAttribute('fill'), shape.getAttribute('stroke')]) {
        if (value !== null) expect(value).toMatch(/^(none|currentColor|var\(--c-[a-z0-9-]+\)|var\(--tint-deep\))$/);
      }
    }
    expect(svg.querySelector('[style]')).toBeNull();
  });

  it('T-DM-016: every token the pictures use exists in the light and in the dark theme', () => {
    const css = allCss();
    const used = new Set(Array.from(source.matchAll(/var\((--c-[a-z0-9-]+)\)/g), (m) => m[1]));
    expect(used.size).toBeGreaterThan(0);
    const dark = /\[data-theme="dark"\]\s*\{([^}]*)\}/.exec(css)![1];
    for (const token of used) {
      expect(css).toContain(`${token}:`);
      expect(dark).toContain(`${token}:`);
    }
  });

  it('T-DM-016: a picture with a label is an image with that text, one without is hidden from assistive technology', () => {
    const labelled = TestBed.createComponent(ClassPicture);
    labelled.componentRef.setInput('picture', 'wheel');
    labelled.componentRef.setInput('label', PICTURE_ALT['wheel']);
    labelled.detectChanges();
    const svg = (labelled.nativeElement as HTMLElement).querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe(PICTURE_ALT['wheel']);
    TestBed.resetTestingModule();
    const plain = TestBed.createComponent(ClassPicture);
    plain.componentRef.setInput('picture', 'mug');
    plain.detectChanges();
    expect((plain.nativeElement as HTMLElement).querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('T-DM-015: every picture name of the contract has alternative text', () => {
    for (const name of PICTURES) expect(PICTURE_ALT[name].length).toBeGreaterThan(10);
  });
});
