import { type ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { INTERNAL_API_URL } from './core/api-origin';

const serverOnly: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: INTERNAL_API_URL, useFactory: () => (process.env['API_BASE_URL'] ?? 'http://localhost:5080').replace(/\/+$/, '') },
  ],
};

export const serverConfig = mergeApplicationConfig(appConfig, serverOnly);
