import { InjectionToken, Provider } from '@angular/core';

/** API-nin əsas ünvanı, məsələn `https://api.qonaqet.az/api/v1`. */
export const API_BASE_URL = new InjectionToken<string>('QN_API_BASE_URL');

export function provideApiBaseUrl(baseUrl: string): Provider {
  return { provide: API_BASE_URL, useValue: baseUrl.replace(/\/+$/, '') };
}
