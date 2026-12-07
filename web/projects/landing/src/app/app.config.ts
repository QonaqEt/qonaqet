import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideClientHydration, withEventReplay, withI18nSupport, withIncrementalHydration } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { API_BASE_URL } from '@qonaqet/api-client';
import { routes } from './app.routes';
import { internalApiInterceptor, publicOrigin } from './core/api-origin';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Zoneless: zone.js yoxdur, dəyişiklik aşkarlanması signals üzərindədir.
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' })),
    // SSR + hydration: serverdə edilən GET-lər səhifəyə yazılır (transfer cache), brauzer təkrar sorğu etmir.
    // Incremental hydration: ekrandan aşağıdakı bölmələr serverdə tam render olunur, JS-i isə görünəndə yüklənir (`@defer (hydrate on viewport)`).
    provideClientHydration(withEventReplay(), withI18nSupport(), withIncrementalHydration()),
    provideHttpClient(withFetch(), withInterceptors([internalApiInterceptor])),
    { provide: API_BASE_URL, useFactory: publicOrigin },
  ],
};
