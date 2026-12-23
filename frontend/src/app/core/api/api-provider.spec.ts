import { TestBed } from '@angular/core/testing';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { BookingApi } from './booking-api';
import { DemoBookingApi } from './demo-booking-api';
import { HttpBookingApi } from './http-booking-api';
import { provideBookingApi as provideReal } from './api.provider';
import { provideBookingApi as provideDemo } from './api.provider.demo';

// F-API-02 R1: the build configuration picks the implementation (D-23).
const read = (...parts: string[]) => readFileSync(resolve(process.cwd(), ...parts), 'utf8');
const angularJson = () => JSON.parse(read('angular.json')) as {
  projects: { studio: { architect: { build: { configurations: Record<string, { fileReplacements?: { replace: string; with: string }[] }> } } } };
};

describe('F-API-02 the build picks the implementation', () => {
  it('T-API-010: the real configuration provides HttpBookingApi', () => {
    TestBed.configureTestingModule({ providers: [provideReal(), provideHttpClientTesting()] });
    expect(TestBed.inject(BookingApi)).toBeInstanceOf(HttpBookingApi);
  });

  it('T-API-010: the demo provider provides DemoBookingApi', () => {
    TestBed.configureTestingModule({ providers: [provideDemo()] });
    expect(TestBed.inject(BookingApi)).toBeInstanceOf(DemoBookingApi);
  });

  it('T-API-010: the demo build configuration replaces the provider file and the real ones do not', () => {
    const configurations = angularJson().projects.studio.architect.build.configurations;
    expect(configurations['demo'].fileReplacements).toEqual([
      { replace: 'src/app/core/api/api.provider.ts', with: 'src/app/core/api/api.provider.demo.ts' },
    ]);
    for (const name of ['production', 'development']) expect(configurations[name].fileReplacements).toBeUndefined();
  });

  it('T-API-010: the application configuration gets its provider from the replaceable file', () => {
    expect(read('src/app/app.config.ts')).toMatch(/from '\.\/core\/api\/api\.provider'/);
    expect(read('src/app/core/api/api.provider.ts')).toContain('HttpBookingApi');
    expect(read('src/app/core/api/api.provider.ts')).not.toContain('DemoBookingApi');
    expect(read('src/app/core/api/api.provider.demo.ts')).toContain('DemoBookingApi');
    expect(read('src/app/core/api/api.provider.demo.ts')).not.toContain('HttpBookingApi');
  });
});
