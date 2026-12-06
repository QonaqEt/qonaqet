import { InjectionToken, Provider } from '@angular/core';

export interface AuthConfig {
  /** localStorage açarı; hər app öz sessiyasını saxlayır (məs. `qn.business-portal.session`). */
  storageKey: string;
  /** Giriş səhifəsinin yolu. */
  loginPath: string;
  /** Rol uyğun gəlməyəndə yönləndirilən yol. */
  forbiddenPath: string;
  /** Access token bitməzdən bu qədər əvvəl (ms) yenilənir. */
  refreshSkewMs: number;
}

export const AUTH_CONFIG = new InjectionToken<AuthConfig>('QN_AUTH_CONFIG');

export function provideAuth(config: Partial<AuthConfig> & Pick<AuthConfig, 'storageKey'>): Provider {
  return {
    provide: AUTH_CONFIG,
    useValue: { loginPath: '/login', forbiddenPath: '/forbidden', refreshSkewMs: 30_000, ...config } satisfies AuthConfig,
  };
}
