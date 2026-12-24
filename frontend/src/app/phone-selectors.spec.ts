import { readSrc } from '../testing/files';

// Part 9c, batch 9c.6 (NF-VIS-09): the selectors and names that the Playwright specs in frontend/e2e use are still in the templates. The e2e
// files are read by hand (no browser here) and are not edited in Part 9c.
const read = (file: string): string => readSrc('app', file);

describe('NF-VIS-09 e2e selectors stay', () => {
  it('T-VIS-063: the header, card, stepper and time page keep the names, classes and ids that the e2e specs select', () => {
    const app = read('app.ts');
    expect(app).toMatch(/class="brand"[^>]*aria-label="Kiln and Clay Studio"/);
    expect(app).toMatch(/class="menu-button"[^>]*aria-label="Menu"/);
    expect(app).toMatch(/class="btn btn-primary nav-cta"[^>]*aria-label="Book a class"/);
    const card = read('features/classes/class-card.ts');
    expect(card).toMatch(/aria-label\]="'Book ' \+ item\(\)\.title/);
    expect(card).toMatch(/aria-label\]="'View and book ' \+ item\(\)\.title/);
    expect(card).toMatch(/queryParams\]="\{ class: item\(\)\.slug \}"/);
    const stepper = read('ui/stepper.ts');
    expect(stepper).toContain('class="stepper-summary"');
    expect(stepper).toContain('<ol class="stepper">');
    expect(stepper).toMatch(/\[attr\.aria-current\]="i \+ 1 === current\(\) \? 'step' : null"/);
    const time = read('features/booking/time-page.ts');
    expect(time).toContain('name="session"');
    expect(time).toContain("[id]=\"'session-' + s.id\"");
    expect(time).toContain('session-skeleton');
    expect(read('ui/class-card-skeleton.ts')).toContain('skeleton-card');
    expect(read('features/booking/price-area.ts')).toContain('quote-skeleton');
  });
});
