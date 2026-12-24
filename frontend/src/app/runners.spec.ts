import { TestBed } from '@angular/core/testing';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { provideRouter } from '@angular/router';
import { App } from './app';

// NF-TST-01: the frontend runner is Vitest through the Angular test builder (DECISIONS.md D-19).
describe('NF-TST-01 runner', () => {
  it('T-TST-001: Vitest runs a component test through the Angular builder', async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('header')?.textContent).toContain('Kiln and Clay Studio');
  });

  // NF-TST-01 R2: every example in contracts/ is read by a frontend contract test.
  const contracts = resolve(process.cwd(), '..', 'contracts');
  const requests = readdirSync(contracts).filter((f) => f.endsWith('.request.json'));

  it('T-TST-001: the contracts folder holds paired request and response examples', () => {
    const responses = readdirSync(contracts).filter((f) => f.endsWith('.response.json'));
    expect(requests.length).toBeGreaterThan(0);
    expect(responses.length).toBe(requests.length);
  });

  it.each(requests)('T-TST-001: %s is valid JSON with a paired response', (name: string) => {
    const request = JSON.parse(readFileSync(resolve(contracts, name), 'utf8'));
    const response = JSON.parse(readFileSync(resolve(contracts, name.replace('.request.', '.response.')), 'utf8'));
    expect(['GET', 'POST', 'PATCH', 'DELETE']).toContain(request.method);
    expect(request.path.startsWith('/')).toBe(true);
    expect(typeof response.status).toBe('number');
  });
});
