import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { readContract } from '../../testing/contract';
import { StaticPage } from './pages';
import { App } from '../app';

// NF-SEC-02 R2: visitor text is shown as text. The hostile corpus is shown through the framework default (T-SEC-008).
interface Entry { id: string; value?: string; generate?: { repeat: string; times: number } }
const entries = (readContract('hostile-inputs.json') as { entries: Entry[] }).entries;
const valueOf = (e: Entry) => e.value ?? e.generate!.repeat.repeat(Math.min(e.generate!.times, 2000));

describe('NF-SEC-02 components render text', () => {
  it.each(entries.map((e) => [e.id, valueOf(e)]))('T-SEC-008: corpus %s is shown as characters and creates no element', async (_id, value) => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'x', component: StaticPage, data: { heading: value, body: value } }])],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/x');
    await fixture.whenStable();
    const main = (fixture.nativeElement as HTMLElement).querySelector('app-static-page') as HTMLElement;
    expect(main.querySelector('h1')?.textContent).toBe(value);
    expect(main.querySelector('p')?.textContent).toBe(value);
    expect(main.children.length).toBe(2);
    expect(main.querySelector('script, img, svg, iframe, b, a')).toBeNull();
    expect((window as unknown as Record<string, unknown>)['__pwned']).toBeUndefined();
  });
});
