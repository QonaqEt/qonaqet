import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideApiBaseUrl } from '@qonaqet/api-client';
import { authInterceptor, provideAuth } from '@qonaqet/auth';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Zoneless: zone.js yoxdur, dəyişiklik aşkarlanması signals üzərindədir.
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    // Eyni origin: dev-də `ng serve` /api-ni backend-ə ötürür (proxy.conf.json), prod-da reverse proxy.
    provideApiBaseUrl(''),
    provideAuth({ storageKey: 'qn.business-portal.session' }),
  ],
};
