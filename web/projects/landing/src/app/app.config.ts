import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Zoneless: zone.js yoxdur, dəyişiklik aşkarlanması signals üzərindədir.
    provideZonelessChangeDetection(),
    provideRouter(routes),
  ],
};
