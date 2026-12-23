import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { BookingApi } from '../../core/api/booking-api';
import { isSlug } from '../../core/api/class-query';
import { ClassDetail } from '../../core/api/generated';
import { PageMeta } from '../../core/seo';

/** What the resolver hands to the page and to the title and SEO code (route data `meta`). */
export interface ClassPageMeta extends PageMeta {
  state: 'found' | 'missing' | 'failed';
  cls?: ClassDetail;
}

export const MISSING: ClassPageMeta = { state: 'missing', title: '404 Page not found', noindex: true };
const FAILED: ClassPageMeta = { state: 'failed', title: 'Class unavailable', noindex: true };

/**
 * Loads the class before the page is shown, so the title, description and prerendered file are right. The slug is checked
 * against its pattern first; a slug that fails is never sent to the API (NF-SEC-12 R1).
 */
export const classPageResolver: ResolveFn<ClassPageMeta> = async (route) => {
  const api = inject(BookingApi);
  const slug = route.paramMap.get('slug') ?? '';
  if (!isSlug(slug)) return MISSING;
  try {
    const cls = await firstValueFrom(api.getClass(slug));
    return { state: 'found', cls, title: cls.title, description: cls.summary };
  } catch (error) {
    return error instanceof ApiError && error.code === 'E_NOT_FOUND' ? MISSING : FAILED;
  }
};
