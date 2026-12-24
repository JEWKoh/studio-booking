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
 * An original drawing (NF-DM-07, D-96): ink lines in `currentColor`, the glaze in `--tint-deep` and the paper in `--c-surface`, on the
 * tint of the class, which the parent paints. One light from the upper left (a pale stroke on the left of every form), a flat contact
 * shadow under every object, three weights of speckle. With `label` it is an image with that text; without it the drawing is decoration.
 */
@Component({
  selector: 'app-class-picture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg class="class-picture" viewBox="0 0 120 90" focusable="false" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
    [attr.role]="label() ? 'img' : null" [attr.aria-label]="label() || null" [attr.aria-hidden]="label() ? null : 'true'">
    <ellipse cx="60" cy="80" rx="38" ry="4" fill="currentColor" fill-opacity="0.14" stroke="none" />
    @switch (picture()) {
      @case ('wheel') {
        <path d="M50 80L54 68H66L70 80" fill="var(--c-surface)" />
        <ellipse cx="60" cy="66" rx="36" ry="7" fill="var(--c-surface)" />
        <path d="M46 63C41 52 45 42 51 33H69C75 42 79 52 74 63C68 66 52 66 46 63Z" fill="var(--tint-deep)" />
        <ellipse cx="60" cy="33" rx="9" ry="3" fill="var(--c-surface)" fill-opacity="0.7" />
        <path d="M51 58C49 51 51 44 54 38" stroke="var(--c-surface)" stroke-opacity="0.7" stroke-width="2" />
        <circle cx="66" cy="50" r="1" fill="currentColor" stroke="none" /><circle cx="57" cy="55" r="1" fill="currentColor" stroke="none" /><circle cx="68" cy="42" r="1" fill="currentColor" stroke="none" />
      }
      @case ('bowl') {
        <path d="M20 42C22 70 98 70 100 42Z" fill="var(--tint-deep)" />
        <ellipse cx="60" cy="42" rx="40" ry="6" fill="var(--c-surface)" fill-opacity="0.7" />
        <path d="M26 51C48 58 72 58 94 51M32 60C50 65 70 65 88 60" />
        <path d="M27 48C28 53 31 57 35 60" stroke="var(--c-surface)" stroke-opacity="0.7" stroke-width="2" />
        <circle cx="76" cy="62" r="1" fill="currentColor" stroke="none" /><circle cx="60" cy="54" r="1" fill="currentColor" stroke="none" /><circle cx="84" cy="54" r="1" fill="currentColor" stroke="none" />
      }
      @case ('glaze') {
        <path d="M42 76C37 60 43 50 48 44H72C77 50 83 60 78 76C70 79 50 79 42 76Z" fill="var(--c-surface)" />
        <path d="M43 56C47 52 51 58 55 54C59 60 63 52 67 57C71 52 75 58 78 55C76 50 74 46 72 44H48C46 48 44 52 43 56Z" fill="var(--tint-deep)" />
        <path d="M86 12L66 40" stroke-width="4" />
        <path d="M66 40L62 47L70 45Z" fill="var(--tint-deep)" />
        <path d="M93 52C89 58 89 63 93 63C97 63 97 58 93 52Z" fill="var(--tint-deep)" />
      }
      @case ('kids') {
        <ellipse cx="60" cy="62" rx="24" ry="12" fill="var(--tint-deep)" />
        <rect x="16" y="24" width="24" height="32" rx="10" fill="var(--c-surface)" /><path d="M24 24V36M32 24V36" />
        <rect x="80" y="24" width="24" height="32" rx="10" fill="var(--c-surface)" /><path d="M88 24V36M96 24V36" />
        <path d="M50 58C54 54 60 54 66 56" stroke="var(--c-surface)" stroke-opacity="0.7" stroke-width="2" />
      }
      @case ('mug') {
        <path d="M34 36H78V62C78 74 34 74 34 62Z" fill="var(--tint-deep)" />
        <ellipse cx="56" cy="36" rx="22" ry="4" fill="var(--c-surface)" fill-opacity="0.7" />
        <path d="M78 44C96 44 96 62 78 62" />
        <path d="M42 46V62" stroke="var(--c-surface)" stroke-opacity="0.7" stroke-width="2" />
        <path d="M46 28C42 22 50 20 46 14M58 28C54 22 62 20 58 14M70 28C66 22 74 20 70 14" stroke-width="2" />
      }
      @default {
        <path d="M54 10H66V26C86 36 88 62 80 76C70 80 50 80 40 76C32 62 34 36 54 26Z" fill="var(--tint-deep)" />
        <ellipse cx="60" cy="10" rx="6" ry="2" fill="var(--c-surface)" fill-opacity="0.7" />
        <path d="M37 56C53 62 67 62 83 56" />
        <path d="M44 44C42 52 43 62 46 70" stroke="var(--c-surface)" stroke-opacity="0.7" stroke-width="2" />
        <circle cx="72" cy="46" r="1" fill="currentColor" stroke="none" /><circle cx="66" cy="68" r="1" fill="currentColor" stroke="none" />
      }
    }
  </svg>`,
})
export class ClassPicture {
  readonly picture = input.required<string>();
  readonly label = input('');
}
