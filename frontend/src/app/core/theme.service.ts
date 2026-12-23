import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

export type ThemeChoice = 'system' | 'light' | 'dark';
export const THEME_KEY = 'kc.theme';
const CHOICES: readonly ThemeChoice[] = ['system', 'light', 'dark'];

/** Three-way theme choice (NF-DM-01, NF-DM-02). System means no data-theme attribute. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = inject(DOCUMENT).documentElement;
  readonly choice = signal<ThemeChoice>('system');

  constructor() {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
      if (saved !== null && !CHOICES.includes(saved as ThemeChoice)) {
        localStorage.removeItem(THEME_KEY);
        saved = null;
      }
    } catch {
      saved = null;
    }
    this.apply((saved as ThemeChoice | null) ?? 'system');
  }

  set(choice: ThemeChoice): void {
    try {
      localStorage.setItem(THEME_KEY, choice);
    } catch {
      /* storage blocked: the choice still applies to this page */
    }
    this.apply(choice);
  }

  /** Back to the system theme without writing a value (used after the visitor clears the stored data). */
  reset(): void {
    this.apply('system');
  }

  private apply(choice: ThemeChoice): void {
    this.choice.set(choice);
    if (choice === 'system') {
      this.root.removeAttribute('data-theme');
      this.root.style.removeProperty('color-scheme');
    } else {
      this.root.setAttribute('data-theme', choice);
      this.root.style.colorScheme = choice;
    }
  }
}
