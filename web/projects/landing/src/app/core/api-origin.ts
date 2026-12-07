import { DOCUMENT } from '@angular/common';
import { type HttpInterceptorFn } from '@angular/common/http';
import { InjectionToken, REQUEST, inject } from '@angular/core';

/**
 * Saytın public origin-i: serverdə gələn sorğudan, brauzerdə `location`-dan.
 * API ünvanları bununla qurulur ki, SSR-də edilən GET sorğularının transfer keşi açarı brauzerdəki ilə eyni olsun.
 */
export function publicOrigin(): string {
  const request = inject(REQUEST, { optional: true });
  if (request) return new URL(request.url).origin;
  return inject(DOCUMENT).location.origin;
}

/** Yalnız serverdə: backend-in daxili ünvanı (`API_BASE_URL`, məsələn `http://api:8080`). */
export const INTERNAL_API_URL = new InjectionToken<string | null>('QN_INTERNAL_API_URL');

/** Serverdə public origin-ə gedən `/api/` sorğuları birbaşa backend-ə yönəldilir (öz proxy-mizdən keçmədən). */
export const internalApiInterceptor: HttpInterceptorFn = (req, next) => {
  const internal = inject(INTERNAL_API_URL, { optional: true });
  if (!internal) return next(req);
  const origin = publicOrigin();
  return req.url.startsWith(`${origin}/api/`) ? next(req.clone({ url: internal + req.url.slice(origin.length) })) : next(req);
};
