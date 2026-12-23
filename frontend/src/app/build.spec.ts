import { join } from 'node:path';
import { exists, readSrc } from '../testing/files';
import { routes } from './app.routes';

// NF-SEC-10 and NF-FE-09 (features/security.feature, features/quality.feature).

/** The directives a <meta> policy honours (MDN, DECISIONS.md D-24): frame-ancestors, report-uri and sandbox are ignored there. */
const IGNORED_IN_META = ['frame-ancestors', 'report-uri', 'sandbox'];
const META_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none'";

function metaPolicy(html: string): string | undefined {
  const tag = /<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*>/i.exec(html)?.[0];
  return tag ? /content="([^"]*)"/i.exec(tag)?.[1] : undefined;
}

describe('NF-SEC-10 the Pages build meta policy', () => {
  it('T-SEC-032: the demo index.html has a meta policy with only the directives a meta tag supports', () => {
    const policy = metaPolicy(readSrc('index.demo.html'));
    expect(policy).toBeDefined();
    const names = policy!.split(';').map((d) => d.trim().split(/\s+/)[0]);
    for (const ignored of IGNORED_IN_META) expect(names, ignored).not.toContain(ignored);
    expect(policy).toBe(META_POLICY);
  });

  it('T-SEC-032: the demo policy allows no script from anywhere but this origin', () => {
    const script = metaPolicy(readSrc('index.demo.html'))!.split(';').find((d) => d.trim().startsWith('script-src'))!;
    expect(script.trim()).toBe("script-src 'self'");
  });

  it('T-SEC-032: the real build index.html has no meta policy (Django sends the header with the nonce)', () => {
    expect(metaPolicy(readSrc('index.html'))).toBeUndefined();
  });

  it('T-SEC-032: the demo index.html differs from the real one only by the meta policy', () => {
    const demo = readSrc('index.demo.html').replace(/\s*<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*>/i, '');
    expect(demo).toBe(readSrc('index.html'));
  });

  it('T-SEC-033: the README says the Pages site is less protected than the real build', () => {
    expect(readSrc('../../README.md')).toMatch(/Pages site[^\n]*less protected than the real build/);
  });
});

describe('NF-FE-09 lazy routes', () => {
  it('T-FE-016: every page route is loaded with loadComponent or redirects', () => {
    for (const route of routes) {
      const name = route.path ?? '(empty)';
      expect(route.component, `${name} must not use component`).toBeUndefined();
      expect(route.loadComponent !== undefined || route.redirectTo !== undefined, `${name} needs loadComponent or redirectTo`).toBe(true);
    }
    expect(routes.length).toBeGreaterThan(10);
  });

  /** Files a module imports with a static `import ... from './x'` (a dynamic import() does not count). */
  function staticImports(file: string): string[] {
    const found: string[] = [];
    for (const m of readSrc(file).matchAll(/^\s*(?:import|export)\s[^;]*?from\s+'(\.[^']*)'/gm)) {
      const target = join(file.slice(0, file.lastIndexOf('/') + 1), m[1]);
      found.push(exists(`${target}.ts`) ? `${target}.ts` : join(target, 'index.ts'));
    }
    return found;
  }

  function initialModules(entry: string): string[] {
    const seen = new Set<string>();
    const queue = [entry];
    while (queue.length > 0) {
      const file = queue.pop()!;
      if (seen.has(file) || !exists(file)) continue;
      seen.add(file);
      queue.push(...staticImports(file));
    }
    return [...seen];
  }

  it('T-FE-017: no page component is reachable from main.ts by static imports, so none is in the first bundle', () => {
    // The error screen of the shell (error-page.ts) is not a routed page: App shows it in place of the router outlet.
    const pages = initialModules('main.ts').filter((f) => /(^|\/)(pages|features)\//.test(f) || /-page\.ts$/.test(f));
    expect(pages.filter((f) => f !== 'app/error-page.ts')).toEqual([]);
  });

  it('T-FE-017: the walk does find the shell files, so an empty result means something', () => {
    const modules = initialModules('main.ts');
    expect(modules).toContain('app/app.ts');
    expect(modules).toContain('app/app.routes.ts');
    expect(modules).toContain('app/core/seo.ts');
  });
});
