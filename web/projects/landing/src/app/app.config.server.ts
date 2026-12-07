import { HTTP_TRANSFER_CACHE_ORIGIN_MAP } from '@angular/common/http';
import { type ApplicationConfig, inject, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { INTERNAL_API_URL, publicOrigin } from './core/api-origin';

const serverOnly: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: INTERNAL_API_URL, useFactory: () => (process.env['API_BASE_URL'] ?? 'http://localhost:5080').replace(/\/+$/, '') },
    // `internalApiInterceptor` URL-i backend-in daxili ünvanına çevirir, transfer cache isə açarı ondan sonra hesablayır:
    // açar brauzerdəki ilə eyni olsun deyə daxili origin public origin-ə xəritələnir (yoxsa brauzer hər sorğunu təkrarlayır).
    {
      provide: HTTP_TRANSFER_CACHE_ORIGIN_MAP,
      useFactory: () => ({ [new URL(inject(INTERNAL_API_URL) ?? 'http://localhost:5080').origin]: publicOrigin() }),
    },
  ],
};

export const serverConfig = mergeApplicationConfig(appConfig, serverOnly);
