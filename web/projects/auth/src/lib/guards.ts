import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router, UrlTree } from '@angular/router';
import { AuthService } from './auth.service';
import { AUTH_CONFIG } from './config';
import type { Role } from './roles';

async function check(roles: readonly Role[], url: string): Promise<boolean | UrlTree> {
  const auth = inject(AuthService);
  const router = inject(Router);
  const config = inject(AUTH_CONFIG);
  const toLogin = () => router.createUrlTree([config.loginPath], { queryParams: url && url !== '/' ? { returnUrl: url } : {} });

  if (!auth.isAuthenticated()) return toLogin();
  const user = await auth.loadUser();
  if (!user) return toLogin();
  return auth.hasAnyRole(roles) ? true : router.createUrlTree([config.forbiddenPath]);
}

/** Sessiya və (verilibsə) rollardan ən azı biri tələb olunur. */
export function roleGuard(...roles: Role[]): CanActivateFn {
  return (_route, state) => check(roles, state.url);
}

/** Lazy route-lar üçün eyni yoxlama (`canMatch`): icazəsiz istifadəçiyə chunk yüklənmir. */
export function roleMatch(...roles: Role[]): CanMatchFn {
  return (_route, segments) => check(roles, '/' + segments.map((s) => s.path).join('/'));
}

/** Login səhifəsi: artıq daxil olubsa ana səhifəyə. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? inject(Router).createUrlTree(['/']) : true;
};
