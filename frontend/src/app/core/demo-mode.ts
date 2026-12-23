import { InjectionToken } from '@angular/core';

/** Replaced at build time: true in the demo configuration (angular.json), false in the real build. */
declare const __DEMO_BUILD__: boolean;

/** True when this is the demo build (GitHub Pages), which shows the demo mode strip (F-DEMO-01 R2). */
export const DEMO_MODE = new InjectionToken<boolean>('DEMO_MODE', { providedIn: 'root', factory: () => __DEMO_BUILD__ });
