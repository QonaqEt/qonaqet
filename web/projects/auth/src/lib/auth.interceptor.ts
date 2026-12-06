import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_BASE_URL } from '@qonaqet/api-client';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/** Token tələb etməyən (və refresh-ə səbəb olmamalı) auth endpoint-ləri. */
const AUTH_PATHS = ['/api/v1/auth/otp/', '/api/v1/auth/refresh', '/api/v1/auth/logout'];

function withToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}

/**
 * API sorğularına `Authorization: Bearer` əlavə edir. Access token bitmək üzrədirsə əvvəlcə yeniləyir;
 * 401 gələrsə bir dəfə yeniləyib təkrarlayır. Refresh uğursuzdursa AuthService login-ə qaytarır.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const baseUrl = inject(API_BASE_URL);
  const path = req.url.startsWith(baseUrl) ? req.url.slice(baseUrl.length) : null;
  if (path === null || !path.startsWith('/api/') || AUTH_PATHS.some((p) => path.startsWith(p)) || !auth.isAuthenticated()) {
    return next(req);
  }

  const send = () => next(withToken(req, auth.accessToken));
  const first = auth.accessTokenExpiring() ? auth.refresh().pipe(switchMap(() => send())) : send();

  return first.pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && auth.isAuthenticated()) {
        return auth.refresh().pipe(switchMap(() => send()));
      }
      return throwError(() => error);
    }),
  );
};
