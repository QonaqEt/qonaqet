import { InjectionToken, Provider } from '@angular/core';

/**
 * API-nin kök ünvanı (origin), məsələn `https://api.qonaqet.az`. Generasiya olunan yollar artıq
 * `/api/v1/...` ilə başlayır. Boş sətir — eyni origin (dev proxy).
 */
export const API_BASE_URL = new InjectionToken<string>('QN_API_BASE_URL');

export function provideApiBaseUrl(baseUrl: string): Provider {
  return { provide: API_BASE_URL, useValue: baseUrl.replace(/\/+$/, '') };
}
