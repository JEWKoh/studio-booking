import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PICTURES } from '../../core/validation/validators';

export type PictureName = (typeof PICTURES)[number];

/** What each drawing shows, for the details page (F-CLS-01 R4). Cards hide the picture from assistive technology. */
export const PICTURE_ALT: Record<PictureName, string> = {
  wheel: 'Line drawing of a clay pot taking shape on a potter\u2019s wheel.',
  bowl: 'Line drawing of a hand-built bowl with a coil rim.',
  glaze: 'Line drawing of a brush glazing a small pot, with a drop of glaze.',
  kids: 'Line drawing of two small hands pressing a lump of clay.',
  mug: 'Line drawing of a mug with a handle and steam rising.',
  vase: 'Line drawing of a tall vase with a narrow neck.',
};

/**
 * An original drawing. Colours are only currentColor and the theme tokens, so it is readable in both themes (NF-DM-07).
 * With `label` it is an image with that text; without it the drawing is decoration.
 */
@Component({
  selector: 'app-class-picture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg class="class-picture" viewBox="0 0 120 90" focusable="false"
    [attr.role]="label() ? 'img' : null" [attr.aria-label]="label() || null" [attr.aria-hidden]="label() ? null : 'true'">
    <rect x="0" y="0" width="120" height="90" rx="8" fill="var(--c-surface-2)" stroke="none" />
    <line x1="14" y1="76" x2="106" y2="76" stroke="currentColor" stroke-width="3" />
    @switch (picture()) {
      @case ('wheel') {
        <ellipse cx="60" cy="70" rx="40" ry="6" fill="var(--c-surface)" stroke="currentColor" stroke-width="3" />
        <path d="M44 66 C40 50 46 40 50 30 L70 30 C74 40 80 50 76 66 Z" fill="var(--c-accent)" stroke="currentColor" stroke-width="3" />
      }
      @case ('bowl') {
        <path d="M24 42 C26 68 94 68 96 42 Z" fill="var(--c-accent)" stroke="currentColor" stroke-width="3" />
        <path d="M24 42 L96 42 M30 52 L90 52" fill="none" stroke="currentColor" stroke-width="3" />
      }
      @case ('glaze') {
        <path d="M40 74 C36 56 42 46 46 40 L74 40 C78 46 84 56 80 74 Z" fill="var(--c-surface)" stroke="currentColor" stroke-width="3" />
        <path d="M84 16 L62 42" fill="none" stroke="currentColor" stroke-width="4" />
        <path d="M92 24 C88 30 88 34 92 34 C96 34 96 30 92 24 Z" fill="var(--c-accent)" stroke="currentColor" stroke-width="2" />
      }
      @case ('kids') {
        <ellipse cx="60" cy="58" rx="22" ry="12" fill="var(--c-accent)" stroke="currentColor" stroke-width="3" />
        <path d="M24 30 L24 50 M30 26 L30 50 M36 28 L36 50 M24 50 C24 58 36 58 36 50" fill="none" stroke="currentColor" stroke-width="3" />
        <path d="M96 30 L96 50 M90 26 L90 50 M84 28 L84 50 M96 50 C96 58 84 58 84 50" fill="none" stroke="currentColor" stroke-width="3" />
      }
      @case ('mug') {
        <path d="M34 36 L34 68 C34 74 78 74 78 68 L78 36 Z" fill="var(--c-accent)" stroke="currentColor" stroke-width="3" />
        <path d="M78 44 C96 44 96 62 78 62" fill="none" stroke="currentColor" stroke-width="3" />
        <path d="M48 28 C44 22 52 20 48 14 M62 28 C58 22 66 20 62 14" fill="none" stroke="currentColor" stroke-width="2" />
      }
      @default {
        <path d="M54 12 L66 12 L66 30 C84 40 86 60 78 74 L42 74 C34 60 36 40 54 30 Z" fill="var(--c-accent)" stroke="currentColor" stroke-width="3" />
      }
    }
  </svg>`,
})
export class ClassPicture {
  readonly picture = input.required<string>();
  readonly label = input('');
}
